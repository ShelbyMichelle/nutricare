"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Dumbbell } from "lucide-react";
import { toast } from "sonner";
import AthleteProfileFields from "@/components/patients/AthleteProfileFields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  emptyAthleteProfile,
  type AthleteProfile,
} from "@/lib/athlete-profile";
import { api } from "@/lib/entities";
import type { Patient } from "@/lib/patient-types";

type EditAthleteProfileDialogProps = {
  patient: Patient;
};

export default function EditAthleteProfileDialog({
  patient,
}: EditAthleteProfileDialogProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [profile, setProfile] = useState<AthleteProfile>({
    ...emptyAthleteProfile(),
    ...(patient.athlete_profile ?? {}),
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.entities.Patient.update(patient.id, {
        athlete_profile: profile,
      });
      await queryClient.invalidateQueries({
        queryKey: ["patient", patient.id],
      });
      toast.success("Athlete profile updated");
      setOpen(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update athlete profile",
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
        if (next) {
          setProfile({
            ...emptyAthleteProfile(),
            ...(patient.athlete_profile ?? {}),
          });
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2 rounded-xl bg-white">
          <Dumbbell className="h-4 w-4" /> Athlete profile
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto scrollbar-slim">
        <DialogHeader>
          <DialogTitle>Athlete profile</DialogTitle>
          <DialogDescription>
            Update sport, training load and goals for {patient.full_name}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <AthleteProfileFields value={profile} onChange={setProfile} />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save profile"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
