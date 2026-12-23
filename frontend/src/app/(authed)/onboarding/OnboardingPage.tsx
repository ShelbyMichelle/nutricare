"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  GraduationCap,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth/AuthContext";
import ClinicPicker from "@/components/clinics/ClinicPicker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import {
  ROLE_META,
  type AppRole,
} from "@/lib/nav";
import { cn } from "@/lib/utils";
import { PRIVACY_VERSION } from "@/oc/features/privacy/version";

const OPTIONS: { key: AppRole; icon: LucideIcon; note: string }[] = [
  {
    key: "professional",
    icon: Stethoscope,
    note: "Assessments, formulas, meal plans and food data",
  },
  {
    key: "student",
    icon: GraduationCap,
    note: "Formula tutorials and simulated cases",
  },
  {
    key: "patient",
    icon: HeartPulse,
    note: "Nutrition guides and Malawian food information",
  },
  {
    key: "clinic_admin",
    icon: ShieldCheck,
    note: "Manage your clinic team and review meal plans",
  },
];

type FormState = {
  full_name: string;
  phone: string;
  district: string;
  clinic_id: string;
  clinic_name: string;
  professional_title: string;
  license_number: string;
  supervisor_name: string;
};

export default function OnboardingPage() {
  const { user } = useAuth();
  const { profile, settings, refresh } = useWorkspace();
  const router = useRouter();
  const [role, setRole] = useState<AppRole>(
    (profile?.role_selected as AppRole | undefined) ?? "professional",
  );
  const [form, setForm] = useState<FormState>({
    full_name: profile?.full_name ?? user?.full_name ?? "",
    phone: profile?.phone ?? "",
    district: profile?.district ?? "",
    clinic_id: profile?.clinic_id ?? "",
    clinic_name: profile?.clinic_name ?? "",
    professional_title: profile?.professional_title ?? "",
    license_number: profile?.license_number ?? "",
    supervisor_name: profile?.supervisor_name ?? "",
  });
  const [consent, setConsent] = useState(!!profile?.consent_privacy);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const set =
    (key: keyof FormState) => (e: ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!consent) {
      setError("Please confirm you have read the privacy notice to continue.");
      return;
    }
    if (!user) {
      setError("You must be signed in to finish setup.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        ...form,
        clinic_id: form.clinic_id || null,
        user_id: user.id,
        user_email: user.email,
        role_selected: role,
        consent_privacy: true,
        consent_date: new Date().toISOString(),
        consent_version: PRIVACY_VERSION,
        onboarded: true,
      };
      if (profile) await api.entities.UserProfile.update(profile.id, payload);
      else await api.entities.UserProfile.create(payload);

      await api.subscriptions.startTrial();
      await refresh();
      toast.success("Workspace ready");
      router.push("/");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save your workspace.",
      );
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <p className="label-xs">Welcome to OfficialCare</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight sm:text-[30px]">
          Set up your workspace
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose how you will use OfficialCare. This sets your menus. OfficialCare
          keeps no patient records: details you type into a tool stay on that
          page and are cleared when you reset it or leave.
        </p>
      </header>

      <form onSubmit={submit} className="space-y-5">
        <section className="surface p-5">
          <h2 className="text-[17px] font-semibold">I am joining as</h2>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {OPTIONS.map((opt) => {
              const active = role === opt.key;
              const Icon = opt.icon;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setRole(opt.key)}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3.5 text-left transition",
                    active
                      ? "border-primary bg-accent/60 ring-1 ring-primary/20"
                      : "border-border hover:bg-muted/50",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-primary",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-foreground">
                      {ROLE_META[opt.key].label}
                      {active && <Check className="h-3.5 w-3.5 text-primary" />}
                    </span>
                    <span className="mt-0.5 block text-[11.5px] leading-snug text-muted-foreground">
                      {opt.note}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>


        <section className="surface p-5">
          <h2 className="text-[17px] font-semibold">Your details</h2>
          <div className="mt-4 field-grid">
            <div className="space-y-2">
              <Label htmlFor="full_name">Full name</Label>
              <Input
                id="full_name"
                className="soft-input"
                value={form.full_name}
                onChange={set("full_name")}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                className="soft-input"
                value={form.phone}
                onChange={set("phone")}
                placeholder="e.g. 0883 241 810"
              />
            </div>
            {(role === "professional" || role === "clinic_admin") && (
              <>
                <ClinicPicker
                  id="clinic_name"
                  label="Clinic or hospital"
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
                  <Label htmlFor="district">District</Label>
                  <Input
                    id="district"
                    className="soft-input"
                    value={form.district}
                    onChange={set("district")}
                    placeholder="e.g. Blantyre"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="professional_title">Title</Label>
                  <Input
                    id="professional_title"
                    className="soft-input"
                    value={form.professional_title}
                    onChange={set("professional_title")}
                    placeholder="e.g. Clinical Dietitian"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="license_number">
                    Registration / licence number
                  </Label>
                  <Input
                    id="license_number"
                    className="soft-input"
                    value={form.license_number}
                    onChange={set("license_number")}
                  />
                </div>
              </>
            )}
            {role === "student" && (
              <>
                <ClinicPicker
                  id="clinic_name"
                  label="Institution"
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
                  <Label htmlFor="supervisor_name">
                    Supervising professional
                  </Label>
                  <Input
                    id="supervisor_name"
                    className="soft-input"
                    value={form.supervisor_name}
                    onChange={set("supervisor_name")}
                  />
                </div>
              </>
            )}
            {role === "patient" && (
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="district">District</Label>
                <Input
                  id="district"
                  className="soft-input"
                  value={form.district}
                  onChange={set("district")}
                  placeholder="e.g. Lilongwe"
                />
              </div>
            )}
          </div>
        </section>

        <section className="surface p-5">
          <h2 className="text-[17px] font-semibold">Privacy and consent</h2>
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
            OfficialCare keeps only your account: your name, email, role,
            clinic and the meal plan templates you choose to save. It keeps no
            patient profiles, measurements, diagnoses or assessment results.
            You can download your account data or ask for it to be deleted at
            any time from Settings.
          </p>
          <label className="mt-4 flex items-start gap-3 rounded-xl border border-border p-3.5">
            <Checkbox
              checked={consent}
              onCheckedChange={(v) => setConsent(!!v)}
              className="mt-0.5"
            />
            <span className="text-[12.5px] leading-relaxed text-foreground">
              I have read the{" "}
              <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">privacy policy</a>{" "}
              and I agree to OfficialCare keeping
              my account details.
            </span>
          </label>
        </section>

        {error && (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-800">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 pb-4">
          <p className="text-[11.5px] text-muted-foreground">
            Your {settings?.trial_days ?? 30}-day premium trial starts when your
            account is set up.
          </p>
          <Button type="submit" disabled={busy} className="rounded-xl px-5">
            {busy ? "Saving…" : "Finish setup"}
          </Button>
        </div>
      </form>
    </div>
  );
}
