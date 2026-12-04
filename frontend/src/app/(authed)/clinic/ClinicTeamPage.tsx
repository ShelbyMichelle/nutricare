"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import PremiumGate from "@/components/PremiumGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";

type Membership = {
  id: string;
  clinic_id: string;
  user_id: number;
  role: string;
  status: string;
  user_email?: string | null;
  full_name?: string | null;
};

export default function ClinicTeamPage() {
  const { profile, role, isAdmin } = useWorkspace();
  const queryClient = useQueryClient();
  const clinicId = String(profile?.clinic_id ?? "").trim();
  const clinicName = String(profile?.clinic_name ?? "").trim();
  const canManage =
    isAdmin || role === "clinic_admin" || Boolean(clinicId);
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState("clinician");
  const [busy, setBusy] = useState(false);

  const membersQuery = useQuery({
    queryKey: ["clinic-team", clinicId],
    enabled: !!clinicId,
    queryFn: async () =>
      asArray(
        await api.entities.ClinicMembership.filter({ clinic_id: clinicId }),
      ) as Membership[],
  });

  const directoryQuery = useQuery({
    queryKey: ["clinic-directory", clinicId],
    enabled: !!clinicId && (role === "clinic_admin" || isAdmin),
    queryFn: async () =>
      asArray(
        await api.entities.UserProfile.filter({ clinic_id: clinicId }),
      ) as Array<{ user_id?: number; user_email?: string; full_name?: string | null }>,
  });

  const members = membersQuery.data ?? [];
  const activeMembers = members.filter((m) => m.status === "active");

  const emailToUserId = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of directoryQuery.data ?? []) {
      if (row.user_email && row.user_id != null) {
        map.set(row.user_email.toLowerCase(), Number(row.user_id));
      }
    }
    for (const m of members) {
      if (m.user_email) map.set(m.user_email.toLowerCase(), m.user_id);
    }
    return map;
  }, [directoryQuery.data, members]);

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    if (!clinicId) return;
    const email = memberEmail.trim().toLowerCase();
    if (!email) return;

    setBusy(true);
    try {
      const knownId = emailToUserId.get(email);
      await api.entities.ClinicMembership.create({
        clinic_id: clinicId,
        ...(knownId ? { user_id: knownId } : { email }),
        role: memberRole,
        status: "active",
      });
      toast.success("Team member added");
      setMemberEmail("");
      await queryClient.invalidateQueries({ queryKey: ["clinic-team", clinicId] });
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not add member. They may need to register or be invited first.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function revokeMember(membership: Membership) {
    if (membership.role === "clinic_admin") {
      const otherAdmins = activeMembers.filter(
        (m) => m.role === "clinic_admin" && m.id !== membership.id,
      );
      if (otherAdmins.length === 0) {
        toast.error("Keep at least one clinic administrator on the team");
        return;
      }
    }
    try {
      await api.entities.ClinicMembership.delete(membership.id);
      toast.success("Membership revoked");
      await queryClient.invalidateQueries({ queryKey: ["clinic-team", clinicId] });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not revoke membership",
      );
    }
  }

  if (!clinicId) {
    return (
      <div className="surface p-6 text-center">
        <Building2 className="mx-auto h-8 w-8 text-primary" />
        <h1 className="mt-3 text-[18px] font-semibold">No clinic linked</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Set your clinic in Settings, or ask a platform administrator to assign
          you as clinic administrator.
        </p>
      </div>
    );
  }

  if (!(role === "clinic_admin" || isAdmin)) {
    return (
      <div className="surface p-6 text-center">
        <h1 className="text-[18px] font-semibold">Clinic team</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Only clinic administrators can manage memberships for{" "}
          {clinicName || "this clinic"}.
        </p>
      </div>
    );
  }

  return (
    <PremiumGate title="Clinic team">
      <div className="space-y-5">
        <header>
          <p className="label-xs">Organisation</p>
          <h1 className="mt-1 text-[26px] font-semibold leading-tight">
            {clinicName || "Clinic team"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage who can view patients in your clinic. Writes stay with the
            owning clinician.
          </p>
        </header>

        <section className="surface p-5">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold">
            <UserPlus className="h-4 w-4 text-primary" /> Add team member
          </h2>
          <form
            onSubmit={addMember}
            className="mt-3 grid gap-3 sm:grid-cols-[1.4fr_0.8fr_auto]"
          >
            <div className="space-y-2">
              <Label htmlFor="member-email">Member email</Label>
              <Input
                id="member-email"
                type="email"
                className="soft-input"
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                placeholder="colleague@clinic.org"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={memberRole} onValueChange={setMemberRole}>
                <SelectTrigger className="soft-input h-10 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="clinician">Clinician</SelectItem>
                  <SelectItem value="viewer">Viewer</SelectItem>
                  <SelectItem value="clinic_admin">Clinic admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button
                type="submit"
                disabled={busy || !canManage}
                className="rounded-xl"
              >
                {busy ? "Adding…" : "Add"}
              </Button>
            </div>
          </form>
        </section>

        <section className="surface overflow-hidden">
          <div className="border-b border-border px-4 py-3 text-[12.5px] font-semibold">
            Active members ({activeMembers.length})
          </div>
          {membersQuery.isLoading ? (
            <p className="p-6 text-[13px] text-muted-foreground">Loading…</p>
          ) : activeMembers.length === 0 ? (
            <p className="p-6 text-[13px] text-muted-foreground">
              No active members yet.
            </p>
          ) : (
            <ul className="divide-y divide-border/70">
              {activeMembers.map((m) => (
                <li
                  key={m.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-[13px] font-semibold">
                      {m.full_name || m.user_email || `User ${m.user_id}`}
                    </p>
                    <p className="text-[11.5px] text-muted-foreground">
                      {m.user_email} · {m.role.replaceAll("_", " ")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => revokeMember(m)}
                  >
                    Revoke
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </PremiumGate>
  );
}
