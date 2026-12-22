import { LogOut } from "lucide-react";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { DecisionSupportBanner } from "@/components/clinical/decision-support-banner";
import { MobileNav } from "@/components/shell/mobile-nav";
import { Nav } from "@/components/shell/nav";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { logoutAction } from "../(auth)/actions";

// Session-dependent parts stream in behind Suspense (Cache Components); the frame renders at once.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1">
      <a href="#main" className="sr-only z-50 rounded-md bg-background px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-gradient-to-b from-[#0b2545] to-[#081a33] p-4 text-sidebar-foreground lg:flex">
        <Brand inverted className="mb-8 px-2 pt-1" />
        <Suspense fallback={<Skeleton className="h-24 w-full bg-sidebar-accent" />}>
          <SidebarNav />
        </Suspense>
        <div className="mt-auto rounded-xl bg-white/5 p-3 text-xs text-sidebar-foreground/80 ring-1 ring-white/10">
          <p className="font-semibold text-white">Decision support only</p>
          <p className="mt-1">Every report is finalised by a registered pharmacist.</p>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur-md sm:px-6">
          <Suspense fallback={null}>
            <MobileNavForUser />
          </Suspense>
          <span className="lg:hidden"><Brand /></span>
          <div className="ml-auto">
            <Suspense fallback={<Skeleton className="h-8 w-40" />}>
              <UserMenu />
            </Suspense>
          </div>
        </header>
        <DecisionSupportBanner />
        <main id="main" className="flex-1 p-4 sm:p-6 lg:p-8"><div className="mx-auto w-full max-w-7xl">{children}</div></main>
      </div>
    </div>
  );
}

async function SidebarNav() {
  const u = await requireVerified();
  return <Nav isAdmin={u.role === "ADMIN"} />;
}

async function MobileNavForUser() {
  const u = await requireVerified();
  return <MobileNav isAdmin={u.role === "ADMIN"} />;
}

async function UserMenu() {
  const u = await requireVerified();
  return (
    <div className="flex items-center gap-3">
      <span className="hidden size-9 place-items-center rounded-full bg-gradient-to-br from-brand-teal to-[#0b2545] text-sm font-semibold text-white sm:grid" aria-hidden>
        {u.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
      </span>
      <div className="hidden text-sm leading-tight sm:block">
        <div className="font-medium">{u.name}</div>
        <div className="text-xs text-muted-foreground">{u.regNo}{u.role === "ADMIN" ? " · Admin" : ""}</div>
      </div>
      <form action={logoutAction}>
        <Button type="submit" variant="outline" size="sm">
          <LogOut aria-hidden /> Sign out
        </Button>
      </form>
    </div>
  );
}
