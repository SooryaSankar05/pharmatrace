"use client";

import { ClipboardList, FolderSearch, LayoutDashboard, ScrollText, ShieldCheck, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon; admin?: boolean };

export const NAV: Item[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/patients", label: "Patients", icon: Users },
  { href: "/investigations", label: "Investigations", icon: FolderSearch },
  { href: "/admin/pharmacists", label: "Pharmacists", icon: ShieldCheck, admin: true },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText, admin: true },
];

export function Nav({ isAdmin, onNavigate }: { isAdmin: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const items = NAV.filter((i) => !i.admin || isAdmin);
  const main = items.filter((i) => !i.admin);
  const admin = items.filter((i) => i.admin);
  const link = (i: Item) => {
    const active = pathname === i.href || pathname.startsWith(`${i.href}/`);
    return (
      <li key={i.href}>
        <Link
          href={i.href}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className={cn(
            "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/85 transition-colors hover:bg-white/5 hover:text-white",
            active && "bg-white/10 text-white before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-sidebar-primary",
          )}
        >
          <i.icon className={cn("size-4", active && "text-teal-300")} aria-hidden />
          {i.label}
        </Link>
      </li>
    );
  };
  return (
    <nav aria-label="Main" className="space-y-6">
      <ul className="space-y-1">{main.map(link)}</ul>
      {admin.length > 0 && (
        <div>
          <p className="mb-2 flex items-center gap-2 px-3 text-xs font-semibold tracking-wide text-sidebar-foreground/60 uppercase">
            <ClipboardList className="size-3" aria-hidden /> Administration
          </p>
          <ul className="space-y-1">{admin.map(link)}</ul>
        </div>
      )}
    </nav>
  );
}
