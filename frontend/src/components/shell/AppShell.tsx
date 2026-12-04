"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  ChevronDown,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import NavLinks, { BrandMark } from "@/components/shell/NavLinks";
import TrialBadge from "@/components/shell/TrialBadge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useWorkspace } from "@/hooks/useWorkspace";
import { bottomNavFor } from "@/lib/nav";
import { cn } from "@/lib/utils";

function initials(name: string) {
  return (name || "N C")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const { logout } = useAuth();
  const {
    role,
    roleMeta,
    profile,
    subscription,
    user,
    isAdmin,
    needsOnboarding,
    loading,
  } = useWorkspace();
  const router = useRouter();
  const pathname = usePathname();
  const mobileItems = bottomNavFor(role, isAdmin);
  const displayName = profile?.full_name || user?.full_name || "Colleague";

  useEffect(() => {
    setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  useEffect(() => {
    if (!loading && needsOnboarding && pathname !== "/onboarding") {
      router.replace("/onboarding");
    }
  }, [loading, needsOnboarding, pathname, router]);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-border/70 bg-white/70 backdrop-blur print:hidden lg:flex">
        <div className="px-6 pb-4 pt-6">
          <BrandMark />
        </div>
        <div className="flex-1 overflow-y-auto scrollbar-slim pb-6">
          <NavLinks role={role} isAdmin={isAdmin} />
        </div>
        <div className="space-y-3 border-t border-border/70 p-4">
          {!isAdmin && subscription && <TrialBadge subscription={subscription} />}
          <p className="px-1 text-[10.5px] leading-relaxed text-muted-foreground">
            Clinical decision support only. Not a substitute for professional
            judgement.
          </p>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border/70 bg-background/85 px-3 py-3 backdrop-blur print:hidden lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-border bg-white text-primary"
          aria-label="Open menu"
        >
          <Menu className="h-[18px] w-[18px]" />
        </button>
        <BrandMark compact />
        <span className="truncate font-display text-[15px] font-semibold text-primary">
          NutriCare
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={cn(
              "grid h-8 w-8 place-items-center rounded-full",
              online ? "bg-accent text-primary" : "bg-muted text-muted-foreground",
            )}
            title={online ? "Online" : "Offline"}
          >
            {online ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
          </span>
          <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
            {initials(displayName)}
          </span>
        </div>
      </header>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          className="w-[280px] border-r border-border bg-background p-0"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="border-b border-border/70 px-6 py-5">
            <BrandMark />
          </div>
          <div className="max-h-[calc(100vh-200px)] overflow-y-auto py-5 scrollbar-slim">
            <NavLinks
              role={role}
              isAdmin={isAdmin}
              onNavigate={() => setOpen(false)}
            />
          </div>
          <div className="border-t border-border/70 p-4">
            {!isAdmin && subscription ? (
              <TrialBadge subscription={subscription} />
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Administrator account
              </p>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <div className="lg:pl-[264px]">
        <div className="hidden items-center justify-between gap-4 border-b border-border/60 bg-white/50 px-8 py-3.5 backdrop-blur print:hidden lg:flex">
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                online ? "bg-emerald-500" : "bg-amber-500",
              )}
            />
            {online
              ? "Online · records save as you go"
              : "Offline · showing saved data, new entries wait"}
          </p>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
                Administrator
              </span>
            )}
            <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-primary">
              {roleMeta.label}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 rounded-full border border-border bg-white py-1 pl-1 pr-2.5 text-sm transition hover:bg-muted/60">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                  {initials(displayName)}
                </span>
                <span className="max-w-[150px] truncate text-[13px] font-medium">
                  {displayName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="font-normal">
                  <span className="block truncate text-sm font-semibold">
                    {displayName}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {user?.email}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push("/subscription")}>
                  <Sparkles className="mr-2 h-4 w-4" /> Plans & trial
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push("/settings")}>
                  <Settings className="mr-2 h-4 w-4" /> Settings & privacy
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void logout()}>
                  <LogOut className="mr-2 h-4 w-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-14 lg:pt-8">
          {children}
        </main>

        <footer className="mx-auto w-full max-w-6xl px-4 pb-24 pt-2 text-center text-[11px] text-muted-foreground print:hidden sm:px-6 lg:pb-10">
          <p>
            NutriCare · Nutrition care platform for Malawi ·{" "}
            <Link
              href="/about"
              className="font-medium text-primary underline-offset-2 hover:underline"
            >
              About & privacy
            </Link>
          </p>
          <p className="mt-1">Developed by Apatsa Kabondo</p>
        </footer>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden lg:hidden"
        aria-label="Quick navigation"
      >
        <ul className="flex items-stretch justify-around">
          {mobileItems.map((item) => {
            const active =
              item.to === "/"
                ? pathname === "/"
                : pathname === item.to || pathname.startsWith(`${item.to}/`);
            const Icon = item.icon;
            return (
              <li key={item.to} className="flex-1">
                <Link
                  href={item.to}
                  className={cn(
                    "flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted-foreground",
                    active && "text-primary",
                  )}
                >
                  <Icon
                    className="h-5 w-5"
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                  {item.label.split(" ")[0]}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
