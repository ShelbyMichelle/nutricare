"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import {
  CloudOff,
  Download,
  LogOut,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate } from "@/lib/format";
import { ROLE_META } from "@/lib/nav";

type FormState = {
  full_name: string;
  phone: string;
  district: string;
  clinic_name: string;
  professional_title: string;
};

export default function SettingsPage() {
  const { profile, user, role, subscription, refresh, isAdmin } =
    useWorkspace();
  const { logout } = useAuth();
  const [form, setForm] = useState<FormState>({
    full_name: profile?.full_name ?? user?.full_name ?? "",
    phone: profile?.phone ?? "",
    district: profile?.district ?? "",
    clinic_name: profile?.clinic_name ?? "",
    professional_title: profile?.professional_title ?? "",
  });
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const set =
    (key: keyof FormState) => (e: ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      toast.error("You must be signed in to save your profile");
      return;
    }
    setBusy("profile");
    try {
      if (profile) await api.entities.UserProfile.update(profile.id, form);
      else
        await api.entities.UserProfile.create({
          ...form,
          user_id: user.id,
          user_email: user.email,
          role_selected: "professional",
          consent_privacy: true,
          onboarded: true,
        });
      await refresh();
      toast.success("Profile updated");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save your profile",
      );
    } finally {
      setBusy("");
    }
  }

  async function download() {
    setBusy("export");
    try {
      const data = await api.account.exportMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `nutricare-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Export downloaded");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not prepare your export",
      );
    } finally {
      setBusy("");
    }
  }

  async function requestDeletion() {
    if (!user) {
      toast.error("You must be signed in to request deletion");
      return;
    }
    setBusy("delete");
    try {
      await api.entities.DataRequest.create({
        user_email: user.email,
        type: "deletion",
        message: reason,
        status: "open",
      });
      setReason("");
      toast.success(
        "Deletion request recorded. An administrator will contact you.",
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not record the request",
      );
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <p className="label-xs">Account</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight sm:text-[30px]">
          Settings & privacy
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your details, consent, data export and account requests.
        </p>
      </header>

      <section className="surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[16px] font-semibold">Profile</h2>
          <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-primary">
            {ROLE_META[role]?.label ?? role}
            {isAdmin ? " · Administrator" : ""}
          </span>
        </div>
        <p className="mt-1 text-[11.5px] text-muted-foreground">
          Signed in as {user?.email}. To change how you use NutriCare, update
          your role in{" "}
          <Link
            href="/onboarding"
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            workspace setup
          </Link>
          .
        </p>
        <form onSubmit={saveProfile} className="mt-4 field-grid">
          <div className="space-y-2">
            <Label htmlFor="s-name">Full name</Label>
            <Input
              id="s-name"
              className="soft-input"
              value={form.full_name}
              onChange={set("full_name")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="s-phone">Phone</Label>
            <Input
              id="s-phone"
              className="soft-input"
              value={form.phone}
              onChange={set("phone")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="s-clinic">Clinic / institution</Label>
            <Input
              id="s-clinic"
              className="soft-input"
              value={form.clinic_name}
              onChange={set("clinic_name")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="s-district">District</Label>
            <Input
              id="s-district"
              className="soft-input"
              value={form.district}
              onChange={set("district")}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="s-title">Title</Label>
            <Input
              id="s-title"
              className="soft-input"
              value={form.professional_title}
              onChange={set("professional_title")}
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button
              type="submit"
              disabled={busy === "profile"}
              className="rounded-xl"
            >
              {busy === "profile" ? "Saving…" : "Save profile"}
            </Button>
          </div>
        </form>
      </section>

      <section className="surface p-5">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold">
          <ShieldCheck className="h-4 w-4 text-primary" /> Privacy and consent
        </h2>
        <div className="mt-3 space-y-2 text-[12.5px] leading-relaxed text-muted-foreground">
          <p>
            NutriCare stores the information you enter in order to run your
            nutrition care workspace. Patient records are readable only by the
            clinician who created them and by platform administrators. Your own
            food, water, weight and appointment records are readable by you.
          </p>
          <p>
            Consent recorded:{" "}
            {profile?.consent_privacy
              ? `yes, on ${fmtDate(profile.consent_date)}`
              : "not recorded"}
            . You can withdraw by requesting account deletion.
          </p>
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-900">
            NutriCare has not been independently certified against any health
            privacy law. Review the requirements that apply to your clinic before
            storing identifiable patient information.
          </p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="gap-2 rounded-xl"
            onClick={download}
            disabled={busy === "export"}
          >
            <Download className="h-4 w-4" />{" "}
            {busy === "export" ? "Preparing…" : "Export my data (JSON)"}
          </Button>
          <Button asChild variant="outline" className="rounded-xl">
            <Link href="/subscription">Subscription status</Link>
          </Button>
        </div>
      </section>

      <section className="surface p-5">
        <h2 className="text-[16px] font-semibold">Account deletion request</h2>
        <p className="mt-1 text-[12px] text-muted-foreground">
          Deletion is never immediate: an administrator reviews the request
          because clinical records may need to be kept under your clinic&apos;s
          retention rules.
        </p>
        <div className="mt-3 space-y-2">
          <Label htmlFor="reason">Reason (optional)</Label>
          <Textarea
            id="reason"
            className="min-h-[64px]"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button
            variant="outline"
            className="gap-2 rounded-xl text-rose-700"
            onClick={requestDeletion}
            disabled={busy === "delete"}
          >
            <Trash2 className="h-4 w-4" />{" "}
            {busy === "delete" ? "Submitting…" : "Request account deletion"}
          </Button>
        </div>
      </section>

      <section className="surface p-5">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold">
          <CloudOff className="h-4 w-4 text-primary" /> Offline readiness
        </h2>
        <div className="mt-2 space-y-2 text-[12.5px] leading-relaxed text-muted-foreground">
          <p className="flex items-center gap-1.5">
            <Wifi className="h-3.5 w-3.5 text-emerald-600" /> Online: records save
            to the NutriCare database as you go.
          </p>
          <p className="flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5 text-amber-600" /> Offline: NutriCare
            shows saved data but does not yet queue or synchronise new entries.
            Offline capture and de-duplication are planned, not implemented.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <p className="text-[11px] text-muted-foreground">
          {subscription
            ? `Plan: ${subscription.plan_key} · ${subscription.status}`
            : "No subscription record yet"}
        </p>
        <Button
          variant="ghost"
          className="gap-2 rounded-xl text-muted-foreground"
          onClick={() => logout()}
        >
          <LogOut className="h-4 w-4" /> Sign out
        </Button>
      </div>
    </div>
  );
}
