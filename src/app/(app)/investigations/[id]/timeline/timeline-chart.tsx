"use client";

import { BarChart3, List, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export type TimelineData = {
  onset: string;
  today: string;
  lanes: { id: string; name: string; detail: string; start: string; stop: string | null; suspect: boolean; interacting: boolean; changes: { date: string; label: string }[] }[];
  labs: { date: string; label: string; abnormal: boolean }[];
};

const DAY = 86_400_000;
const W = 960;
const LABEL_W = 180;
const PLOT_W = W - LABEL_W - 20;
const LANE_H = 34;
const TOP = 34;
const t = (s: string) => new Date(s).getTime();

type Tip = { x: number; y: number; title: string; lines: string[] };

function ticks(d0: number, d1: number) {
  const span = (d1 - d0) / DAY;
  const out: { t: number; label: string }[] = [];
  const d = new Date(d0);
  d.setUTCHours(0, 0, 0, 0);
  if (span <= 70) {
    // weekly
    while (d.getTime() <= d1) {
      out.push({ t: d.getTime(), label: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" }) });
      d.setUTCDate(d.getUTCDate() + 7);
    }
  } else if (span <= 800) {
    d.setUTCDate(1);
    const step = span <= 200 ? 1 : 3;
    while (d.getTime() <= d1) {
      out.push({ t: d.getTime(), label: d.toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }) });
      d.setUTCMonth(d.getUTCMonth() + step);
    }
  } else {
    d.setUTCMonth(0, 1);
    while (d.getTime() <= d1) {
      out.push({ t: d.getTime(), label: String(d.getUTCFullYear()) });
      d.setUTCFullYear(d.getUTCFullYear() + 1);
    }
  }
  return out.filter((x) => x.t >= d0);
}

export function TimelineChart({ data }: { data: TimelineData }) {
  const onset = t(data.onset);
  const end = t(data.today) + 7 * DAY;
  const earliest = Math.min(onset, ...data.lanes.map((l) => t(l.start)), ...data.labs.map((l) => t(l.date))) - 14 * DAY;
  const initial: [number, number] = [Math.max(earliest, onset - 90 * DAY), end];
  const [domain, setDomain] = useState(initial);
  // null = automatic: list on small screens, chart from md up (CSS only, so no hydration mismatch).
  const [view, setView] = useState<"chart" | "list" | null>(null);
  const chartCls = view === null ? "hidden md:block" : view === "chart" ? "block" : "hidden";
  const listCls = view === null ? "md:hidden" : view === "list" ? "block" : "hidden";
  const [tip, setTip] = useState<Tip | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; domain: [number, number] } | null>(null);

  const [d0, d1] = domain;
  const x = (ms: number) => LABEL_W + ((ms - d0) / (d1 - d0)) * PLOT_W;
  const clampX = (ms: number) => Math.min(Math.max(x(ms), LABEL_W), LABEL_W + PLOT_W);
  const H = TOP + (data.lanes.length + 1) * LANE_H + 10;

  const zoom = (f: number) => {
    const mid = (d0 + d1) / 2;
    const half = Math.max(((d1 - d0) / 2) * f, 7 * DAY);
    setDomain([mid - half, mid + half]);
  };
  const pan = (frac: number) => setDomain(([a, b]) => [a + (b - a) * frac, b + (b - a) * frac]);
  const onKey = (e: KeyboardEvent) => {
    const k: Record<string, () => void> = { ArrowLeft: () => pan(-0.1), ArrowRight: () => pan(0.1), "+": () => zoom(0.7), "=": () => zoom(0.7), "-": () => zoom(1 / 0.7), "0": () => setDomain(initial) };
    if (k[e.key]) { e.preventDefault(); k[e.key](); }
  };
  const onDown = (e: PointerEvent) => {
    drag.current = { x: e.clientX, domain };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!drag.current || !svgRef.current) return;
    const scale = W / svgRef.current.getBoundingClientRect().width;
    const dms = ((e.clientX - drag.current.x) * scale * (drag.current.domain[1] - drag.current.domain[0])) / PLOT_W;
    setDomain([drag.current.domain[0] - dms, drag.current.domain[1] - dms]);
  };
  const show = (e: { currentTarget: Element }, title: string, lines: string[]) => {
    const box = e.currentTarget.getBoundingClientRect();
    const host = svgRef.current!.parentElement!.getBoundingClientRect();
    setTip({ x: box.left - host.left + box.width / 2, y: box.top - host.top, title, lines });
  };

  const events = useMemo(
    () =>
      [
        { date: data.onset, text: "ADR onset", kind: "onset" },
        ...data.lanes.flatMap((l) => [
          { date: l.start, text: `${l.name} started (${l.detail})`, kind: "start" },
          ...l.changes.map((c) => ({ date: c.date, text: `${l.name}: ${c.label}`, kind: "change" })),
          ...(l.stop ? [{ date: l.stop, text: `${l.name} stopped`, kind: "stop" }] : []),
        ]),
        ...data.labs.map((l) => ({ date: l.date, text: l.label.replaceAll(" ⚠", " (outside range)"), kind: "lab" })),
      ].sort((a, b) => a.date.localeCompare(b.date) || (a.kind === "onset" ? 1 : -1)),
    [data],
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Timeline view" className="inline-flex overflow-hidden rounded-lg border">
          {(["chart", "list"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 text-sm", view === v ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
              {v === "chart" ? <BarChart3 className="size-4" aria-hidden /> : <List className="size-4" aria-hidden />} {v === "chart" ? "Chart" : "List"}
            </button>
          ))}
        </div>
        {view !== "list" && (
          <div className={cn("flex gap-1", view === null && "hidden md:flex")}>
            <Button type="button" size="sm" variant="outline" onClick={() => zoom(0.7)}><ZoomIn aria-hidden /> Zoom in</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => zoom(1 / 0.7)}><ZoomOut aria-hidden /> Zoom out</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setDomain([earliest, end])}><Maximize2 aria-hidden /> Show all</Button>
          </div>
        )}
      </div>

      <div className={cn("space-y-3", chartCls)}>
          <div className="relative overflow-x-auto rounded-xl border bg-card">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              className="block min-w-[640px] cursor-grab touch-none select-none active:cursor-grabbing outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              role="group"
              aria-label="Medication timeline. Arrow keys pan, plus and minus zoom, 0 resets. A list view is available."
              tabIndex={0}
              onKeyDown={onKey}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={() => (drag.current = null)}
              onPointerLeave={() => { drag.current = null; setTip(null); }}
            >
              <defs>
                <clipPath id="plot"><rect x={LABEL_W} y={0} width={PLOT_W} height={H} /></clipPath>
              </defs>
              {ticks(d0, d1).map((k) => (
                <g key={k.t}>
                  <line x1={x(k.t)} x2={x(k.t)} y1={TOP - 6} y2={H} stroke="var(--border)" />
                  <text x={x(k.t) + 3} y={TOP - 12} fontSize="11" fill="var(--muted-foreground)">{k.label}</text>
                </g>
              ))}
              {data.lanes.map((l, i) => {
                const y = TOP + i * LANE_H;
                const s = t(l.start);
                const e = l.stop ? t(l.stop) : t(data.today);
                const fill = l.suspect ? "var(--brand-navy)" : "#94a3b8";
                return (
                  <g key={l.id}>
                    {i % 2 === 0 && <rect x={0} y={y} width={W} height={LANE_H} fill="var(--muted)" opacity={0.45} />}
                    <text x={8} y={y + LANE_H / 2 + 4} fontSize="12" fontWeight={600} fill="var(--foreground)">{l.name.length > 22 ? `${l.name.slice(0, 21)}…` : l.name}</text>
                    <g clipPath="url(#plot)">
                      <rect
                        x={clampX(s)} y={y + 9} width={Math.max(clampX(e) - clampX(s), 2)} height={LANE_H - 18} rx={4}
                        fill={fill} stroke={l.interacting ? "var(--risk-high)" : "none"} strokeWidth={2} strokeDasharray={l.interacting ? "5 3" : undefined}
                        tabIndex={0} aria-label={`${l.name}: ${fmtDate(l.start)} to ${l.stop ? fmtDate(l.stop) : "ongoing"}`}
                        onMouseEnter={(ev) => show(ev, l.name, [l.detail, `${fmtDate(l.start)} → ${l.stop ? fmtDate(l.stop) : "ongoing"}`, l.suspect ? "Candidate suspect" : "Started after onset", ...(l.interacting ? ["Part of an interaction relevant to this reaction"] : [])])}
                        onFocus={(ev) => show(ev, l.name, [l.detail, `${fmtDate(l.start)} → ${l.stop ? fmtDate(l.stop) : "ongoing"}`])}
                        onMouseLeave={() => setTip(null)} onBlur={() => setTip(null)}
                      />
                      {!l.stop && <polygon points={`${clampX(e)},${y + 9} ${clampX(e) + 7},${y + LANE_H / 2} ${clampX(e)},${y + LANE_H - 9}`} fill={fill} aria-hidden />}
                      {l.changes.map((c) => (
                        <rect
                          key={c.date + c.label} x={x(t(c.date)) - 5} y={y + LANE_H / 2 - 5} width={10} height={10} transform={`rotate(45 ${x(t(c.date))} ${y + LANE_H / 2})`}
                          fill="var(--brand-teal)" stroke="white" tabIndex={0} aria-label={`${l.name} dose change ${fmtDate(c.date)}: ${c.label}`}
                          onMouseEnter={(ev) => show(ev, "Dose change", [l.name, fmtDate(c.date), c.label])} onFocus={(ev) => show(ev, "Dose change", [l.name, fmtDate(c.date), c.label])}
                          onMouseLeave={() => setTip(null)} onBlur={() => setTip(null)}
                        />
                      ))}
                    </g>
                  </g>
                );
              })}
              {(() => {
                const y = TOP + data.lanes.length * LANE_H;
                return (
                  <g>
                    <text x={8} y={y + LANE_H / 2 + 4} fontSize="12" fontWeight={600} fill="var(--foreground)">Lab results</text>
                    <g clipPath="url(#plot)">
                      {data.labs.map((l, i) => (
                        <circle
                          key={i} cx={x(t(l.date))} cy={y + LANE_H / 2} r={6} fill={l.abnormal ? "var(--risk-high)" : "var(--risk-low)"} stroke="white" strokeWidth={1.5}
                          tabIndex={0} aria-label={`${fmtDate(l.date)}: ${l.label.replaceAll(" ⚠", " (outside reference range)")}`}
                          onMouseEnter={(ev) => show(ev, fmtDate(l.date), [...l.label.split("; "), l.abnormal ? "⚠ = outside reference range" : "All within reference range"])}
                          onFocus={(ev) => show(ev, fmtDate(l.date), l.label.split("; "))} onMouseLeave={() => setTip(null)} onBlur={() => setTip(null)}
                        />
                      ))}
                    </g>
                  </g>
                );
              })()}
              {onset >= d0 && onset <= d1 && (
                <g aria-hidden>
                  <line x1={x(onset)} x2={x(onset)} y1={TOP - 6} y2={H} stroke="var(--risk-high)" strokeWidth={2} strokeDasharray="6 4" />
                  <rect x={x(onset) - 38} y={2} width={76} height={18} rx={4} fill="var(--risk-high)" />
                  <text x={x(onset)} y={15} fontSize="11" fontWeight={700} fill="white" textAnchor="middle">ADR onset</text>
                </g>
              )}
            </svg>
            {tip && (
              <div role="tooltip" className="pointer-events-none absolute z-10 max-w-64 -translate-x-1/2 -translate-y-full rounded-lg border bg-popover px-3 py-2 text-xs shadow-md" style={{ left: tip.x, top: tip.y - 6 }}>
                <p className="font-semibold">{tip.title}</p>
                {tip.lines.map((l) => <p key={l} className="text-muted-foreground">{l}</p>)}
              </div>
            )}
          </div>
          <ul aria-label="Legend" className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <li className="flex items-center gap-1.5"><span className="inline-block h-3 w-6 rounded bg-brand-navy" aria-hidden /> Candidate suspect (taken before onset)</li>
            <li className="flex items-center gap-1.5"><span className="inline-block h-3 w-6 rounded bg-slate-400" aria-hidden /> Started after onset</li>
            <li className="flex items-center gap-1.5"><span className="inline-block h-3 w-6 rounded border-2 border-dashed border-risk-high" aria-hidden /> In an interaction relevant to this reaction</li>
            <li className="flex items-center gap-1.5"><span className="inline-block size-2.5 rotate-45 bg-brand-teal" aria-hidden /> Dose change</li>
            <li className="flex items-center gap-1.5"><span className="inline-block size-3 rounded-full bg-risk-high" aria-hidden /> Lab outside range · <span className="inline-block size-3 rounded-full bg-risk-low" aria-hidden /> within range</li>
            <li className="flex items-center gap-1.5"><span className="inline-block h-3 border-l-2 border-dashed border-risk-high" aria-hidden /> ADR onset</li>
            <li>▶ Ongoing</li>
          </ul>
      </div>
        <ol className={cn("space-y-1 rounded-xl border p-3", listCls)} aria-label="Chronological events">
          {events.map((e, i) => (
            <li key={i} className={cn("flex gap-3 rounded-md px-2 py-1.5 text-sm", e.kind === "onset" && "bg-risk-high-bg font-semibold text-risk-high")}>
              <span className="w-28 shrink-0 tabular-nums text-muted-foreground">{fmtDate(e.date)}</span>
              <span>{e.text}</span>
            </li>
          ))}
        </ol>
    </div>
  );
}
