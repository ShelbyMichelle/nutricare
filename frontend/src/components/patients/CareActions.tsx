"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, Share2 } from "lucide-react";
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
import EditAthleteProfileDialog from "@/components/patients/EditAthleteProfileDialog";
import type { PatientRecords } from "@/lib/adime-types";
import { api } from "@/lib/entities";
import { todayISO } from "@/lib/format";
import type { Patient } from "@/lib/patient-types";

type CareActionsProps = {
  patient: Patient;
  records: PatientRecords;
};

export default function CareActions({ patient, records }: CareActionsProps) {
  const showAthlete = (patient.conditions ?? []).includes("sports");
  return (
    <div className="flex flex-wrap gap-2">
      {showAthlete ? <EditAthleteProfileDialog patient={patient} /> : null}
      <SharePlanDialog patient={patient} records={records} />
      <ScheduleDialog patient={patient} />
    </div>
  );
}

function SharePlanDialog({ patient, records }: CareActionsProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const target = records.interventions[0];
  const [form, setForm] = useState({
    title: "Nutrition care plan",
    condition: patient.conditions?.[0] ?? "",
    energy_target_kcal: target?.energy_kcal != null ? String(target.energy_kcal) : "",
    protein_target_g: target?.protein_g != null ? String(target.protein_g) : "",
    fluid_target_ml: target?.fluid_ml != null ? String(target.fluid_ml) : "",
    meal_plan: target?.meal_plan ?? "",
    instructions: "",
    next_review_date: target?.review_date ?? "",
  });
  const [shared, setShared] = useState(true);
  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!patient.patient_user_email) {
      toast.error("Add the patient's portal email to the patient record first.");
      return;
    }
    setBusy(true);
    try {
      await api.entities.CarePlan.create({
        patient_id: patient.id,
        patient_user_email: patient.patient_user_email,
        title: form.title,
        dietitian_name: patient.dietitian_name ?? "",
        condition: form.condition,
        energy_target_kcal: form.energy_target_kcal
          ? Number(form.energy_target_kcal)
          : undefined,
        protein_target_g: form.protein_target_g
          ? Number(form.protein_target_g)
          : undefined,
        fluid_target_ml: form.fluid_target_ml
          ? Number(form.fluid_target_ml)
          : undefined,
        meal_plan: form.meal_plan,
        instructions: form.instructions,
        next_review_date: form.next_review_date || undefined,
        shared,
        shared_at: shared ? new Date().toISOString() : undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ["care-plans"] });
      await queryClient.invalidateQueries({
        queryKey: ["timeline-care-plans", patient.id],
      });
      toast.success("Care plan shared to the patient portal");
      setOpen(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not share the care plan",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2 rounded-xl bg-white">
          <Share2 className="h-4 w-4" /> Share plan
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto scrollbar-slim">
        <DialogHeader>
          <DialogTitle>Share care plan with the patient</DialogTitle>
          <DialogDescription>
            Only the plan you write here appears in the patient&apos;s portal.
            Clinical notes stay in the professional file.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3.5">
          <div className="space-y-2">
            <Label>Title</Label>
            <Input
              className="soft-input"
              value={form.title}
              onChange={set("title")}
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>Energy (kcal)</Label>
              <Input
                type="number"
                className="soft-input"
                value={form.energy_target_kcal}
                onChange={set("energy_target_kcal")}
              />
            </div>
            <div className="space-y-2">
              <Label>Protein (g)</Label>
              <Input
                type="number"
                className="soft-input"
                value={form.protein_target_g}
                onChange={set("protein_target_g")}
              />
            </div>
            <div className="space-y-2">
              <Label>Fluid (mL)</Label>
              <Input
                type="number"
                className="soft-input"
                value={form.fluid_target_ml}
                onChange={set("fluid_target_ml")}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Meal plan</Label>
            <Textarea
              className="min-h-[90px]"
              value={form.meal_plan}
              onChange={set("meal_plan")}
            />
          </div>
          <div className="space-y-2">
            <Label>Instructions for the patient</Label>
            <Textarea
              className="min-h-[80px]"
              value={form.instructions}
              onChange={set("instructions")}
              placeholder="Plain language: what to eat, when, and what to bring to the next visit"
            />
          </div>
          <div className="space-y-2">
            <Label>Next review</Label>
            <Input
              type="date"
              className="soft-input"
              value={form.next_review_date}
              onChange={set("next_review_date")}
            />
          </div>
          <label className="flex items-center gap-2.5 rounded-xl border border-border p-3">
            <Checkbox
              checked={shared}
              onCheckedChange={(v) => setShared(!!v)}
            />
            <span className="text-[12px]">
              Visible in the patient portal (
              {patient.patient_user_email || "no portal email linked"})
            </span>
          </label>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Sharing…" : "Share plan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ScheduleDialog({ patient }: { patient: Patient }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    scheduled_for: todayISO(),
    title: "Nutrition review",
    mode: "in_clinic",
    notes: "",
  });
  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.entities.Appointment.create({
        patient_user_email: patient.patient_user_email ?? "",
        patient_id: patient.id,
        patient_name: patient.full_name,
        clinician_name: patient.dietitian_name ?? "",
        scheduled_for: form.scheduled_for,
        title: form.title,
        mode: form.mode,
        status: "scheduled",
        notes: form.notes,
      });
      await queryClient.invalidateQueries({ queryKey: ["appointments"] });
      await queryClient.invalidateQueries({
        queryKey: ["timeline-appointments", patient.id],
      });
      toast.success("Appointment scheduled");
      setOpen(false);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not schedule the appointment",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2 rounded-xl bg-white">
          <CalendarPlus className="h-4 w-4" /> Schedule
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Schedule a review</DialogTitle>
          <DialogDescription>
            Appears in the patient&apos;s portal when their account is linked.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3.5">
          <div className="space-y-2">
            <Label>Date</Label>
            <Input
              type="date"
              className="soft-input"
              value={form.scheduled_for}
              onChange={set("scheduled_for")}
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Title</Label>
            <Input
              className="soft-input"
              value={form.title}
              onChange={set("title")}
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Mode</Label>
            <Select
              value={form.mode}
              onValueChange={(v) => setForm((f) => ({ ...f, mode: v }))}
            >
              <SelectTrigger className="soft-input">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="in_clinic">In clinic</SelectItem>
                <SelectItem value="phone">Phone</SelectItem>
                <SelectItem value="video">Video</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea
              className="min-h-[60px]"
              value={form.notes}
              onChange={set("notes")}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Schedule"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
