import { ClipboardCheck, FileText, GitBranch } from "lucide-react";
import { Brand } from "@/components/brand";

const FEATURES = [
  { icon: GitBranch, title: "Structured evidence", text: "Timeline, interactions, renal and hepatic function and alternative explanations in one place." },
  { icon: ClipboardCheck, title: "Transparent causality", text: "Naranjo and WHO-UMC assessments with a suspect ranking you can see the reasons for." },
  { icon: FileText, title: "Pharmacist sign-off", text: "Versioned PDF reports, finalised only after your own written assessment." },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-[#0b2545] via-[#0f3460] to-[#0b7a72] p-10 text-white lg:flex lg:flex-col">
        <div aria-hidden className="pointer-events-none absolute -top-32 -right-32 size-96 rounded-full bg-brand-teal/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-20 size-96 rounded-full bg-white/10 blur-3xl" />
        <Brand inverted className="relative" />
        <div className="relative my-auto max-w-md space-y-8 py-12">
          <div className="space-y-3">
            <p className="text-sm font-semibold tracking-wider text-teal-200 uppercase">ADR investigation</p>
            <h2 className="text-4xl leading-tight font-bold">Investigate suspected adverse drug reactions with clarity.</h2>
            <p className="text-white/85">Decision support that organises the evidence – the clinical judgement stays yours.</p>
          </div>
          <ul className="space-y-5">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/20" aria-hidden>
                  <f.icon className="size-5 text-teal-200" />
                </span>
                <div>
                  <p className="font-semibold">{f.title}</p>
                  <p className="text-sm text-white/80">{f.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/75">PharmaTrace supports, and never replaces, the judgement of a registered pharmacist.</p>
      </aside>
      <div className="flex flex-col bg-[radial-gradient(ellipse_at_top,_#e6f6f4,_transparent_60%)]">
        <header className="px-6 py-5 lg:hidden">
          <Brand />
        </header>
        <main className="flex flex-1 items-start justify-center px-4 pb-16 sm:items-center lg:py-12">
          <div className="w-full max-w-md">{children}</div>
        </main>
        <footer className="px-6 py-4 text-center text-xs text-muted-foreground lg:hidden">
          PharmaTrace supports, and never replaces, the judgement of a registered pharmacist.
        </footer>
      </div>
    </div>
  );
}
