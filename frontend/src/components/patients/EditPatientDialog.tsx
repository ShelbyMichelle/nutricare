"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import AthleteProfileFields from "@/components/patients/AthleteProfileFields";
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
import {
  emptyAthleteProfile,
  type AthleteProfile,
} from "@/lib/athlete-profile";
import { CLINICAL_MODULES } from "@/lib/clinical-modules";
import { api } from "@/lib/entities";
import { ageFromDob, todayISO } from "@/lib/format";
import type { Patient } from "@/lib/patient-types";
import { cn } from "@/lib/utils";

type EditPatientDialogProps = {
  patient: Patient;
};

function formFromPatient(patient: Patient) {
  return {
    full_name: patient.full_name ?? "",
    sex: patient.sex || "female",
    dob: patient.dob ?? "",
    gestational_age_weeks:
      patient.gestational_age_weeks != null
        ? String(patient.gestational_age_weeks)
        : "",
    phone: patient.phone ?? "",
    guardian: patient.guardian ?? "",
    district: patient.district ?? "",
    clinic_name: patient.clinic_name ?? "",
    patient_user_email: patient.patient_user_email ?? "",
    baseline_weight_kg:
      patient.baseline_weight_kg != null
        ? String(patient.baseline_weight_kg)
        : "",
    baseline_height_cm:
      patient.baseline_height_cm != null
        ? String(patient.baseline_height_cm)
        : "",
    notes: patient.notes ?? "",
    status: patient.status || "active",
  };
}

export default function EditPatientDialog({ patient }: EditPatientDialogProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(() => formFromPatient(patient));
  const [conditions, setConditions] = useState<string[]>(
    () => patient.conditions ?? [],
  );
  const [athleteProfile, setAthleteProfile] = useState<AthleteProfile>(() => ({
    ...emptyAthleteProfile(),
    ...(patient.athlete_profile ?? {}),
  }));
  const [consent, setConsent] = useState(!!patient.consent_shared);
  const showAthleteFields = conditions.includes("sports");

  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const toggleCondition = (key: string) =>
    setConditions((list) =>
      list.includes(key) ? list.filter((c) => c !== key) : [...list, key],
    );

  function resetFromPatient() {
    setForm(formFromPatient(patient));
    setConditions(patient.conditions ?? []);
    setAthleteProfile({
      ...emptyAthleteProfile(),
      ...(patient.athlete_profile ?? {}),
    });
    setConsent(!!patient.consent_shared);
    setError("");
  }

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
      await api.entities.Patient.update(patient.id, {
        full_name: form.full_name.trim(),
        sex: form.sex,
        dob: form.dob || null,
        age_years: ageFromDob(form.dob) ?? null,
        gestational_age_weeks: ga,
        phone: form.phone || null,
        guardian: form.guardian || null,
        district: form.district || null,
        clinic_name: form.clinic_name || null,
        patient_user_email: form.patient_user_email || null,
        baseline_weight_kg: weight,
        baseline_height_cm: height,
        conditions,
        athlete_profile: showAthleteFields ? athleteProfile : {},
        notes: form.notes || null,
        status: form.status,
        consent_shared: true,
        consent_date: patient.consent_date || todayISO(),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["patient", patient.id] }),
        queryClient.invalidateQueries({ queryKey: ["patients"] }),
      ]);
      toast.success("Patient record updated");
      setOpen(false);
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
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) resetFromPatient();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2 rounded-xl bg-white">
          <Pencil className="h-4 w-4" /> Edit patient
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto scrollbar-slim">
        <DialogHeader>
          <DialogTitle>Edit patient record</DialogTitle>
          <DialogDescription>
            Update demographics, conditions and notes. Changes are saved to the
            same record so you can reopen it later without losing information.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="field-grid">
            <div className="space-y-2">
              <Label htmlFor="ep-name">Full name</Label>
              <Input
                id="ep-name"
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
              <Label htmlFor="ep-dob">Date of birth</Label>
              <Input
                id="ep-dob"
                type="date"
                className="soft-input"
                value={form.dob}
                onChange={set("dob")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ep-ga">Gestational age at birth (weeks)</Label>
              <Input
                id="ep-ga"
                type="number"
                min={22}
                max={45}
                step={0.1}
                className="soft-input"
                value={form.gestational_age_weeks}
                onChange={set("gestational_age_weeks")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ep-phone">Phone</Label>
              <Input
                id="ep-phone"
                className="soft-input"
                value={form.phone}
                onChange={set("phone")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ep-guardian">Guardian (if a child)</Label>
              <Input
                id="ep-guardian"
                className="soft-input"
                value={form.guardian}
                onChange={set("guardian")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ep-district">District</Label>
              <Input
                id="ep-district"
                className="soft-input"
                value={form.district}
                onChange={set("district")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ep-clinic">Clinic / hospital</Label>
              <Input
                id="ep-clinic"
                className="soft-input"
                value={form.clinic_name}
                onChange={set("clinic_name")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ep-portal">Portal email (optional)</Label>
              <Input
                id="ep-portal"
                type="email"
                className="soft-input"
                value={form.patient_user_email}
                onChange={set("patient_user_email")}
              />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                value={form.status}
                onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}
              >
                <SelectTrigger className="soft-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="on_hold">On hold</SelectItem>
                  <SelectItem value="discharged">Discharged</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ep-weight">Baseline weight (kg)</Label>
              <Input
                id="ep-weight"
                type="number"
                step="0.1"
                className="soft-input"
                value={form.baseline_weight_kg}
                onChange={set("baseline_weight_kg")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ep-height">Baseline height (cm)</Label>
              <Input
                id="ep-height"
                type="number"
                step="0.1"
                className="soft-input"
                value={form.baseline_height_cm}
                onChange={set("baseline_height_cm")}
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
            <Label htmlFor="ep-notes">Notes</Label>
            <Textarea
              id="ep-notes"
              className="min-h-[70px]"
              value={form.notes}
              onChange={set("notes")}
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
              {busy ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
