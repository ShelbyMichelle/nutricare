"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import AthleteProfileFields from "@/components/patients/AthleteProfileFields";
import { useWorkspace } from "@/hooks/useWorkspace";
import {
  emptyAthleteProfile,
  type AthleteProfile,
} from "@/lib/athlete-profile";
import { CLINICAL_MODULES } from "@/lib/clinical-modules";
import { api } from "@/lib/entities";
import { ageFromDob, todayISO } from "@/lib/format";
import type { Patient } from "@/lib/patient-types";
import { cn } from "@/lib/utils";

type RegisterPatientDialogProps = {
  onCreated?: (patient: Patient) => void;
};

export default function RegisterPatientDialog({
  onCreated,
}: RegisterPatientDialogProps) {
  const { profile, user } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    full_name: "",
    sex: "female",
    dob: "",
    gestational_age_weeks: "",
    phone: "",
    guardian: "",
    district: profile?.district ?? "",
    clinic_id: profile?.clinic_id ?? "",
    clinic_name: profile?.clinic_name ?? "NutriCare Clinic",
    patient_user_email: "",
    baseline_weight_kg: "",
    baseline_height_cm: "",
    notes: "",
  });
  const [conditions, setConditions] = useState<string[]>([]);
  const [athleteProfile, setAthleteProfile] = useState<AthleteProfile>(
    emptyAthleteProfile(),
  );
  const [consent, setConsent] = useState(false);
  const showAthleteFields = conditions.includes("sports");

  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const toggleCondition = (key: string) =>
    setConditions((list) =>
      list.includes(key) ? list.filter((c) => c !== key) : [...list, key],
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!consent) {
      setError("Record the patient's consent before saving the record.");
      return;
    }
    if (!form.full_name.trim() || form.full_name.trim().length < 2) {
      setError("Enter the patient's full name.");
      return;
    }
    if (form.dob && form.dob > todayISO()) {
      setError("The date of birth cannot be in the future.");
      return;
    }
    if (
      form.patient_user_email &&
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.patient_user_email)
    ) {
      setError("Enter a valid portal email address, or leave it empty.");
      return;
    }
    const weight =
      form.baseline_weight_kg === "" ? null : Number(form.baseline_weight_kg);
    const height =
      form.baseline_height_cm === "" ? null : Number(form.baseline_height_cm);
    const ga =
      form.gestational_age_weeks === ""
        ? null
        : Number(form.gestational_age_weeks);
    if (weight != null && (weight < 0.5 || weight > 400)) {
      setError("Baseline weight should be between 0.5 and 400 kg.");
      return;
    }
    if (height != null && (height < 20 || height > 250)) {
      setError("Baseline height should be between 20 and 250 cm.");
      return;
    }
    if (ga != null && (!Number.isFinite(ga) || ga < 22 || ga > 45)) {
      setError("Gestational age at birth should be between 22 and 45 weeks.");
      return;
    }
    setBusy(true);
    try {
      const year = new Date().getFullYear();
      const mrn = `NC-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
      const created = (await api.entities.Patient.create({
        ...form,
        clinic_id: form.clinic_id || profile?.clinic_id || null,
        mrn,
        age_years: ageFromDob(form.dob) ?? undefined,
        gestational_age_weeks: ga,
        baseline_weight_kg: weight ?? undefined,
        baseline_height_cm: height ?? undefined,
        conditions,
        athlete_profile: showAthleteFields ? athleteProfile : {},
        status: "active",
        consent_shared: true,
        consent_date: todayISO(),
        dietitian_name: profile?.full_name ?? user?.full_name ?? "",
        dietitian_email: user?.email ?? "",
      })) as Patient;
      toast.success("Patient registered");
      setOpen(false);
      setForm({
        ...form,
        full_name: "",
        dob: "",
        gestational_age_weeks: "",
        phone: "",
        guardian: "",
        notes: "",
        patient_user_email: "",
        baseline_weight_kg: "",
        baseline_height_cm: "",
      });
      setConditions([]);
      setAthleteProfile(emptyAthleteProfile());
      setConsent(false);
      onCreated?.(created);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save the patient record.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 rounded-xl">
          <UserPlus className="h-4 w-4" /> Register patient
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto scrollbar-slim">
        <DialogHeader>
          <DialogTitle>Register a patient</DialogTitle>
          <DialogDescription>
            Only the clinician who registers a patient can read the record.
            Capture consent before saving.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="field-grid">
            <div className="space-y-2">
              <Label htmlFor="p-name">Full name</Label>
              <Input
                id="p-name"
                className="soft-input"
                value={form.full_name}
                onChange={set("full_name")}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Sex</Label>
              <Select
                value={form.sex}
                onValueChange={(v) => setForm((f) => ({ ...f, sex: v }))}
              >
                <SelectTrigger className="soft-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="other">Other / not stated</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-dob">Date of birth</Label>
              <Input
                id="p-dob"
                type="date"
                className="soft-input"
                value={form.dob}
                onChange={set("dob")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-ga">Gestational age at birth (weeks)</Label>
              <Input
                id="p-ga"
                type="number"
                min={22}
                max={45}
                step={0.1}
                className="soft-input"
                value={form.gestational_age_weeks}
                onChange={set("gestational_age_weeks")}
                placeholder="Optional — for preterm / corrected age"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-phone">Phone</Label>
              <Input
                id="p-phone"
                className="soft-input"
                value={form.phone}
                onChange={set("phone")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-guardian">Guardian (if a child)</Label>
              <Input
                id="p-guardian"
                className="soft-input"
                value={form.guardian}
                onChange={set("guardian")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-district">District</Label>
              <Input
                id="p-district"
                className="soft-input"
                value={form.district}
                onChange={set("district")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-clinic">Clinic / hospital</Label>
              <Input
                id="p-clinic"
                className="soft-input"
                value={form.clinic_name}
                readOnly
                required
              />
              <p className="text-[11px] text-muted-foreground">
                Taken from your workspace clinic membership.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-portal">Portal email (optional)</Label>
              <Input
                id="p-portal"
                type="email"
                className="soft-input"
                value={form.patient_user_email}
                onChange={set("patient_user_email")}
                placeholder="Share plans with the patient's own account"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-weight">Baseline weight (kg)</Label>
              <Input
                id="p-weight"
                type="number"
                step="0.1"
                className="soft-input"
                value={form.baseline_weight_kg}
                onChange={set("baseline_weight_kg")}
                placeholder="Prefills the first assessment"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-height">Baseline height (cm)</Label>
              <Input
                id="p-height"
                type="number"
                step="0.1"
                className="soft-input"
                value={form.baseline_height_cm}
                onChange={set("baseline_height_cm")}
                placeholder="Prefills the first assessment"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Relevant conditions</Label>
            <div className="flex flex-wrap gap-1.5">
              {CLINICAL_MODULES.map((m) => {
                const active = conditions.includes(m.key);
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => toggleCondition(m.key)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition",
                      active
                        ? "border-primary bg-accent text-primary"
                        : "border-border text-muted-foreground hover:bg-muted",
                    )}
                  >
                    {m.name}
                  </button>
                );
              })}
            </div>
          </div>

          {showAthleteFields ? (
            <AthleteProfileFields
              value={athleteProfile}
              onChange={setAthleteProfile}
            />
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="p-notes">Notes</Label>
            <Textarea
              id="p-notes"
              className="min-h-[70px]"
              value={form.notes}
              onChange={set("notes")}
              placeholder="Referral reason, background, or who accompanied the patient"
            />
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-3">
            <Checkbox
              checked={consent}
              onCheckedChange={(v) => setConsent(!!v)}
              className="mt-0.5"
            />
            <span className="text-[12px] leading-relaxed">
              The patient (or guardian) has agreed to nutrition assessment,
              record keeping and the care plan being saved in NutriCare.
            </span>
          </label>

          {error ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-[12px] text-rose-800">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save patient"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
