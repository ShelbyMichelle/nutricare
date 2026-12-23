/**
 * Preview build of this edition of OfficialCare: the real screens, menus and
 * clinical engines from src/, bundled into one page that needs no server.
 * A small stand-in server inside the page answers the app's reads with a
 * preview account and empty lists, and refuses every save with a clear
 * message. It keeps nothing: reloading the page starts again.
 * Build with `npm run preview:build` (after `npm run build`).
 */
import { StrictMode, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AuthProvider } from "@/components/auth/AuthContext";
import AppShell from "@/components/shell/AppShell";
import { Splash } from "@/components/splash";
import { PrintPrep } from "@/components/print-prep";
import { createQueryClient } from "@/lib/query-client";
import LoginPage from "@/app/login/page";
import RegisterPage from "@/app/register/page";
import ForgotPasswordPage from "@/app/forgot-password/page";
import DashboardPage from "@/app/(authed)/DashboardPage";
import FormulasPage from "@/app/(authed)/formulas/FormulasPage";
import MealPlansPage from "@/app/(authed)/meal-plans/MealPlansPage";
import SettingsPage from "@/app/(authed)/settings/SettingsPage";
import { PageHeader } from "@/oc/components/layout/page-header";
import { Card } from "@/oc/components/ui/card";
import { AdultAssessment } from "@/oc/features/assess/adult/adult-assessment";
import { ChildAssessment } from "@/oc/features/assess/child/child-assessment";
import { ChildFormulas } from "@/oc/features/assess/child/child-formulas";
import { GrowthPage } from "@/oc/features/growth/growth-page";
import { FoodsPage } from "@/oc/features/foods/foods-page";
import { MealPlanPage } from "@/oc/features/foods/meal-plan-page";
import { KnowledgeHub } from "@/oc/features/hub/knowledge-hub";
import { LabsPage, type LabsTab } from "@/oc/features/labs/labs-page";
import { EducationPage } from "@/oc/features/education/education-page";
import { LearnGuides } from "@/oc/features/learn/learn-guides";
import { AboutContent } from "@/oc/features/about/about-content";
import { SupportView } from "@/oc/features/support/support-view";
import { DEFAULT_CONFIG } from "@/oc/lib/billing/plans";
import { PrivacyContent } from "@/oc/features/privacy/policy";
import { ImpactView } from "@/oc/features/impact/impact-view";
import { PAGES, type PageId } from "@/oc/lib/navigation";
import type { ImageKey } from "@/oc/lib/images";
import foodTable from "@/oc/lib/data/foods/mfct-2019.json";
import { navigate, useRoute } from "./shims/router";

/* ---------- stand-in server (memory only) ---------- */
const NEEDS_SERVER = "Saving and signing in need the OfficialCare server. This preview has no server, so nothing was sent or kept.";
const PROFILE = { id: "preview", user_id: 1, user_email: "preview@officialcare.mw", role_selected: "professional", full_name: "Preview", onboarded: true, consent_privacy: true, consent_date: "2026-12-22" };
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
const realFetch = window.fetch.bind(window);
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input instanceof Request ? input.url : input), location.href);
  if (!url.pathname.startsWith("/api/")) return realFetch(input, init);
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  if (url.pathname === "/api/usage") return Promise.resolve(new Response(null, { status: 204 }));
  if (method !== "GET") return json({ detail: NEEDS_SERVER, error: NEEDS_SERVER, message: NEEDS_SERVER }, 503);
  if (url.pathname === "/api/foods/table") return json(foodTable);
  if (url.pathname === "/api/profiles") return json({ items: [PROFILE] });
  if (url.pathname === "/api/auth/me") return json({ detail: NEEDS_SERVER }, 401);
  return json({ items: [] });
};

/* ---------- pages ---------- */
const IMG: Partial<Record<PageId, ImageKey>> = { adult: "scale-tape", child: "breastfeeding", growth: "breastfeeding", formulas: "maize", foods: "fruit-market", mealPlan: "healthy-foods", labs: "blood-tubes", hub: "legumes", education: "bananas" };
const GROUP: Partial<Record<PageId, string>> = { adult: "Assess", child: "Assess", growth: "Assess", formulas: "Assess", foods: "Food", mealPlan: "Food", labs: "Knowledge", hub: "Knowledge", education: "Knowledge", learn: "Help", about: "Help" };

function Header({ id }: { id: PageId }) {
  return <PageHeader eyebrow={GROUP[id]} title={PAGES[id].label} description={PAGES[id].description} image={IMG[id]} />;
}

function Tool({ id, children }: { id: PageId; children: ReactNode }) {
  return <div className="oc-tool"><Header id={id} />{children}</div>;
}

function NeedsServer({ title }: { title: string }) {
  return (
    <div className="oc-tool">
      <PageHeader title={title} />
      <Card className="max-w-2xl">
        <h2 className="font-serif text-lg font-semibold">Needs the OfficialCare server</h2>
        <p className="mt-2 text-sm text-ink-2">
          This page reads and saves accounts and team settings in the database, so it only works once the app is hosted.
          This preview has no server.
        </p>
      </Card>
    </div>
  );
}

const LABS_TABS: LabsTab[] = ["interp", "drugs", "tests", "refs"];

function Route({ path, params }: { path: string; params: URLSearchParams }): ReactNode {
  const one = (k: string) => params.get(k) ?? undefined;
  switch (path) {
    case "/": return <DashboardPage />;
    case "/assessment/adult": return <Tool id="adult"><AdultAssessment /></Tool>;
    case "/assessment/child": return <Tool id="child"><ChildAssessment /></Tool>;
    case "/growth": return <Tool id="growth"><GrowthPage /></Tool>;
    case "/child-formulas": return <Tool id="formulas"><ChildFormulas /></Tool>;
    case "/foods": return <Tool id="foods"><FoodsPage /></Tool>;
    case "/meal-plan": return <Tool id="mealPlan"><MealPlanPage /></Tool>;
    case "/knowledge-hub": return <Tool id="hub"><KnowledgeHub /></Tool>;
    case "/labs": {
      const tab = LABS_TABS.find((t) => t === one("tab"));
      return <Tool id="labs"><LabsPage key={params.toString()} initialTab={tab ?? (one("test") ? "interp" : one("drug") ? "drugs" : "interp")} initialTest={one("test")} initialDrug={one("drug")} /></Tool>;
    }
    case "/education": return <Tool id="education"><EducationPage key={params.toString()} openTopics={null} initialTopic={one("topic")} /></Tool>;
    case "/learn": return <Tool id="learn"><LearnGuides /></Tool>;
    case "/about": return <div className="oc-tool"><PageHeader eyebrow="Help" title={PAGES.about.label} /><AboutContent /></div>;
    case "/billing":
    case "/subscription":
    case "/payment":
    case "/support": return <div className="oc-tool"><SupportView accounts={DEFAULT_CONFIG.accounts} /></div>;
    case "/formulas": return <FormulasPage />;
    case "/meal-plans": return <MealPlansPage />;
    case "/settings": return <SettingsPage />;
    case "/clinic": return <NeedsServer title="Clinic team" />;
    case "/admin": return <NeedsServer title="Administration" />;
    case "/food-database": return <NeedsServer title="Food database" />;
    default: return <NeedsServer title="Page not found" />;
  }
}

/** The claude.ai frame blocks printing, so Print buttons explain that here instead of doing nothing. */
function PrintNotice() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("oc-preview-print", show);
    return () => window.removeEventListener("oc-preview-print", show);
  }, []);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="pn-title">
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-e3">
        <h2 id="pn-title" className="font-serif text-lg font-semibold">Printing works in the full app</h2>
        <p className="mt-2 text-sm text-ink-2">
          In OfficialCare this button opens your phone or computer&rsquo;s print screen, where you can print or save a PDF. This preview
          runs inside claude.ai, which does not allow printing. Where a page has a Copy button, that works here.
        </p>
        <div className="mt-4 flex justify-end">
          <button type="button" autoFocus onClick={() => setOpen(false)} className="min-h-10 rounded-md bg-brand-900 px-4 text-sm font-medium text-white">OK</button>
        </div>
      </div>
    </div>
  );
}

function PublicAbout() {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="bg-brand-950 px-4 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <span className="font-serif text-lg font-semibold text-white">OfficialCare</span>
          <button type="button" onClick={() => navigate("/")} className="rounded-md bg-white px-4 py-2 text-sm font-medium text-brand-900">Open OfficialCare</button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8"><AboutContent /></main>
    </div>
  );
}

function PublicPrivacy() {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="bg-brand-950 px-4 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <span className="font-serif text-lg font-semibold text-white">OfficialCare</span>
          <button type="button" onClick={() => navigate("/")} className="rounded-md bg-white px-4 py-2 text-sm font-medium text-brand-900">Open OfficialCare</button>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-5 py-8">
        <h1 className="mb-6 font-serif text-3xl font-semibold text-ink">Privacy policy</h1>
        <PrivacyContent />
      </main>
    </div>
  );
}

const AUTH: Record<string, () => ReactNode> = { "/login": LoginPage, "/register": RegisterPage, "/forgot-password": ForgotPasswordPage };

function PreviewApp() {
  const { path, params } = useRoute();
  if (path === "/about-officialcare") return <PublicAbout />;
  if (path === "/privacy") return <PublicPrivacy />;
  if (path === "/impact") return <ImpactView data={null} />;
  const Screen = AUTH[path];
  if (Screen) {
    return (
      <>
        <div role="note" className="sticky top-0 z-50 bg-brand-950 px-4 py-2.5 text-center text-[13px] text-white">
          Preview of the sign-in screen. Signing in needs the OfficialCare server.{" "}
          <button type="button" onClick={() => navigate("/")} className="font-semibold underline">Open the app preview</button>
        </div>
        <Screen />
      </>
    );
  }
  return (
    <AppShell>
      <Route key={path + "?" + params.toString()} path={path} params={params} />
    </AppShell>
  );
}

function Root() {
  const [client] = useState(() => createQueryClient());
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <Splash />
        <PreviewApp />
        <PrintNotice />
        <PrintPrep />
        <Toaster richColors closeButton position="top-right" />
      </AuthProvider>
    </QueryClientProvider>
  );
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<StrictMode><Root /></StrictMode>);
