"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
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
import ClinicPicker from "@/components/clinics/ClinicPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/hooks/useWorkspace";
import { setPassword } from "@/lib/api";
import { api } from "@/lib/entities";
import { fmtDate } from "@/lib/format";
import {
  HEALTH_FOCUS_OPTIONS,
  ROLE_META,
  WORKSPACE_ROLES,
  type HealthFocus,
} from "@/lib/nav";

type FormState = {
  full_name: string;
  phone: string;
  district: string;
  clinic_id: string;
  clinic_name: string;
  professional_title: string;
};

export default function SettingsPage() {
  const { profile, user, role, subscription, refresh, isAdmin } =
    useWorkspace();
  const { logout, refresh: refreshAuth } = useAuth();
  const [form, setForm] = useState<FormState>({
    full_name: profile?.full_name ?? user?.full_name ?? "",
    phone: profile?.phone ?? "",
    district: profile?.district ?? "",
    clinic_id: profile?.clinic_id ?? "",
    clinic_name: profile?.clinic_name ?? "",
    professional_title: profile?.professional_title ?? "",
  });
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [workspaceRole, setWorkspaceRole] = useState<string | null>(null);
  const [healthFocus, setHealthFocus] = useState<HealthFocus[] | null>(null);
  const [healthFocusOther, setHealthFocusOther] = useState<string | null>(null);
  const [formSyncedFrom, setFormSyncedFrom] = useState<string | null>(null);
  const selectedRole = workspaceRole ?? role;
  const selectedFocus = healthFocus ?? profile?.health_focus ?? [];
  const selectedFocusOther = healthFocusOther ?? profile?.health_focus_other ?? "";
  const set =
    (key: keyof FormState) => (e: ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  // Profile loads after mount; seed the form once when it arrives (or changes id).
  useEffect(() => {
    if (!profile?.id || formSyncedFrom === profile.id) return;
    setForm({
      full_name: profile.full_name ?? user?.full_name ?? "",
      phone: profile.phone ?? "",
      district: profile.district ?? "",
      clinic_id: profile.clinic_id ?? "",
      clinic_name: profile.clinic_name ?? "",
      professional_title: profile.professional_title ?? "",
    });
    setFormSyncedFrom(profile.id);
  }, [profile, formSyncedFrom, user?.full_name]);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      toast.error("You must be signed in to save your profile");
      return;
    }
    setBusy("profile");
    try {
      const workspacePreferences = {
        role_selected: selectedRole,
        health_focus:
          selectedRole === "patient" ? selectedFocus : [],
        health_focus_other:
          selectedRole === "patient" && selectedFocus.includes("other")
            ? selectedFocusOther.trim() || null
            : null,
      };
      const profilePayload = {
        ...form,
        clinic_id: form.clinic_id || null,
        ...workspacePreferences,
      };
      if (profile)
        await api.entities.UserProfile.update(profile.id, profilePayload);
      else
        await api.entities.UserProfile.create({
          ...profilePayload,
          user_id: user.id,
          user_email: user.email,
          consent_privacy: true,
          onboarded: true,
        });
      setWorkspaceRole(selectedRole);
      setHealthFocus(selectedFocus);
      setHealthFocusOther(selectedFocusOther);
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

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setBusy("password");
    try {
      const hasPassword = Boolean(user?.has_password);
      await setPassword({
        new_password: newPassword,
        ...(hasPassword ? { current_password: currentPassword } : {}),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await refreshAuth();
      await refresh();
      toast.success(hasPassword ? "Password updated" : "Password set");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update password",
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
          Signed in as {user?.email}. Choose a workspace and, for patient accounts, a health focus. You can update these preferences at any time.
        </p>
        <form onSubmit={saveProfile} className="mt-4 field-grid">
          {!isAdmin ? (
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="workspace-role">How do you use NutriCare?</Label>
              <select
                id="workspace-role"
                className="soft-input w-full"
                value={selectedRole}
                onChange={(e) => setWorkspaceRole(e.target.value)}
              >
                {WORKSPACE_ROLES.filter(
                  (item) =>
                    item !== "clinic_admin" ||
                    selectedRole === "clinic_admin",
                ).map((item) => (
                  <option key={item} value={item}>{ROLE_META[item].label}</option>
                ))}
              </select>
            </div>
          ) : (
            <p className="sm:col-span-2 rounded-xl bg-muted/50 p-3 text-[12px] text-muted-foreground">
              Platform administrator workspace
            </p>
          )}
          {selectedRole === "patient" && (
            <div className="space-y-2 sm:col-span-2">
              <p className="text-sm font-medium">What would you like help with? (select all that apply)</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {HEALTH_FOCUS_OPTIONS.map((option) => (
                  <label key={option.value} className="flex cursor-pointer items-center gap-2 rounded-lg border border-border p-2.5 text-[12.5px]">
                    <Checkbox
                      checked={selectedFocus.includes(option.value)}
                      onCheckedChange={(checked) =>
                        setHealthFocus((current) => {
                          const values = current ?? profile?.health_focus ?? [];
                          return checked
                            ? [...values, option.value]
                            : values.filter((value) => value !== option.value);
                        })
                      }
                    />
                    {option.label}
                  </label>
                ))}
              </div>
              {selectedFocus.includes("other") && (
                <Input
                  className="soft-input"
                  value={selectedFocusOther}
                  onChange={(e) => setHealthFocusOther(e.target.value)}
                  placeholder="Add your goal or condition"
                  aria-label="Other health goal or condition"
                  maxLength={120}
                />
              )}
            </div>
          )}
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
          <ClinicPicker
            id="s-clinic"
            label="Clinic / institution"
            value={form.clinic_id || null}
            onChange={(clinicId, clinic) =>
              setForm((f) => ({
                ...f,
                clinic_id: clinicId ?? "",
                clinic_name: clinic?.name ?? "",
              }))
            }
          />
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
          <ShieldCheck className="h-4 w-4 text-primary" /> Password
        </h2>
        <p className="mt-1 text-[12px] text-muted-foreground">
          {user?.has_password
            ? "Change the password used for email sign-in."
            : "This account signed in with Google or an invite. Set a password to also use email sign-in."}
        </p>
        <form onSubmit={savePassword} className="mt-4 grid gap-3 sm:grid-cols-2">
          {user?.has_password ? (
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="current-password">Current password</Label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                className="soft-input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              className="soft-input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">Confirm password</Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              className="soft-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button
              type="submit"
              disabled={busy === "password"}
              className="rounded-xl"
            >
              {busy === "password"
                ? "Saving…"
                : user?.has_password
                  ? "Update password"
                  : "Set password"}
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
            <WifiOff className="h-3.5 w-3.5 text-amber-600" /> Offline: recently
            opened patients and ADIME records stay available from this device.
            New assessments, monitoring, diagnoses, interventions and
            evaluations are queued locally and sync with idempotency keys when
            you reconnect.
          </p>
          <p>
            Open the patient record while online before fieldwork so it is
            cached. Auth, payments, invites and admin actions still need a
            network connection.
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
