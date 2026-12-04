"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Plus, UserPlus } from "lucide-react";
import { toast } from "sonner";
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
import { api } from "@/lib/entities";

type Clinic = {
  id: string;
  name: string;
  district?: string | null;
  active?: boolean | null;
};

type Membership = {
  id: string;
  clinic_id: string;
  user_id: number;
  role: string;
  status: string;
  user_email?: string | null;
  full_name?: string | null;
};

type AdminUser = {
  id: string;
  email?: string;
  full_name?: string | null;
};

export default function AdminClinicsPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [district, setDistrict] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [memberUserId, setMemberUserId] = useState("");
  const [memberRole, setMemberRole] = useState("clinician");

  const clinicsQuery = useQuery({
    queryKey: ["admin-clinics"],
    queryFn: async () =>
      asArray(await api.entities.Clinic.filter({ active: "0" })) as Clinic[],
  });

  const usersQuery = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () =>
      asArray(await api.entities.User.list()) as AdminUser[],
  });

  const membersQuery = useQuery({
    queryKey: ["clinic-members", selectedId],
    enabled: !!selectedId,
    queryFn: async () =>
      asArray(
        await api.entities.ClinicMembership.filter({
          clinic_id: selectedId!,
        }),
      ) as Membership[],
  });

  const clinics = clinicsQuery.data ?? [];
  const selected = clinics.find((c) => c.id === selectedId) ?? null;

  const usersById = useMemo(() => {
    const map: Record<string, AdminUser> = {};
    for (const u of usersQuery.data ?? []) map[String(u.id)] = u;
    return map;
  }, [usersQuery.data]);

  async function createClinic(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const created = (await api.entities.Clinic.create({
        name: name.trim(),
        district: district.trim() || null,
      })) as Clinic;
      toast.success("Clinic created");
      setCreateOpen(false);
      setName("");
      setDistrict("");
      setSelectedId(created.id);
      await queryClient.invalidateQueries({ queryKey: ["admin-clinics"] });
      await queryClient.invalidateQueries({ queryKey: ["clinics-active"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create clinic");
    } finally {
      setBusy(false);
    }
  }

  async function renameClinic(clinic: Clinic, nextName: string) {
    const trimmed = nextName.trim();
    if (!trimmed || trimmed === clinic.name) return;
    try {
      await api.entities.Clinic.update(clinic.id, { name: trimmed });
      toast.success("Clinic renamed");
      await queryClient.invalidateQueries({ queryKey: ["admin-clinics"] });
      await queryClient.invalidateQueries({ queryKey: ["clinics-active"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not rename clinic");
    }
  }

  async function setActive(clinic: Clinic, active: boolean) {
    try {
      if (active) {
        await api.entities.Clinic.update(clinic.id, { active: true });
      } else {
        await api.entities.Clinic.delete(clinic.id);
      }
      toast.success(active ? "Clinic activated" : "Clinic deactivated");
      await queryClient.invalidateQueries({ queryKey: ["admin-clinics"] });
      await queryClient.invalidateQueries({ queryKey: ["clinics-active"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update clinic");
    }
  }

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !memberUserId) return;
    setBusy(true);
    try {
      await api.entities.ClinicMembership.create({
        clinic_id: selectedId,
        user_id: Number(memberUserId),
        role: memberRole,
        status: "active",
      });
      toast.success("Member added");
      setMemberUserId("");
      await queryClient.invalidateQueries({
        queryKey: ["clinic-members", selectedId],
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-profiles"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add member");
    } finally {
      setBusy(false);
    }
  }

  async function revokeMember(membership: Membership) {
    try {
      await api.entities.ClinicMembership.delete(membership.id);
      toast.success("Membership revoked");
      await queryClient.invalidateQueries({
        queryKey: ["clinic-members", selectedId],
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not revoke membership",
      );
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="label-xs">Organisation tenancy</p>
          <h2 className="mt-1 text-[20px] font-semibold">Clinics</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create clinics, rename organisations, and manage memberships. Patient
            isolation uses clinic membership rather than free-text clinic names.
          </p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2 rounded-xl">
              <Plus className="h-4 w-4" /> New clinic
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create clinic</DialogTitle>
              <DialogDescription>
                Adds an organisation that staff can join and patients can belong
                to.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={createClinic} className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="clinic-name">Name</Label>
                <Input
                  id="clinic-name"
                  className="soft-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="clinic-district">District (optional)</Label>
                <Input
                  id="clinic-district"
                  className="soft-input"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                />
              </div>
              <DialogFooter>
                <Button type="submit" disabled={busy || !name.trim()}>
                  {busy ? "Saving…" : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <section className="surface overflow-hidden">
          <div className="border-b border-border px-4 py-3 text-[12.5px] font-semibold">
            All clinics ({clinics.length})
          </div>
          <ul className="divide-y divide-border">
            {clinics.map((clinic) => (
              <li key={clinic.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(clinic.id)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-muted/40 ${
                    selectedId === clinic.id ? "bg-accent/50" : ""
                  }`}
                >
                  <Building2 className="mt-0.5 h-4 w-4 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold">{clinic.name}</p>
                    <p className="text-[11.5px] text-muted-foreground">
                      {clinic.district || "No district"} ·{" "}
                      {clinic.active === false ? "Inactive" : "Active"}
                    </p>
                  </div>
                </button>
              </li>
            ))}
            {!clinics.length && !clinicsQuery.isLoading ? (
              <li className="px-4 py-8 text-center text-[12.5px] text-muted-foreground">
                No clinics yet. Create one to start tenancy.
              </li>
            ) : null}
          </ul>
        </section>

        <section className="surface space-y-4 p-4">
          {selected ? (
            <>
              <div>
                <Label htmlFor="rename-clinic">Clinic name</Label>
                <Input
                  id="rename-clinic"
                  className="soft-input mt-1.5"
                  key={selected.id}
                  defaultValue={selected.name}
                  onBlur={(e) => renameClinic(selected, e.target.value)}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {selected.active === false ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setActive(selected, true)}
                    >
                      Activate
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setActive(selected, false)}
                    >
                      Deactivate
                    </Button>
                  )}
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <div className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-primary" />
                  <h3 className="text-[13px] font-semibold">Memberships</h3>
                </div>
                <form
                  onSubmit={addMember}
                  className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]"
                >
                  <Select value={memberUserId} onValueChange={setMemberUserId}>
                    <SelectTrigger className="soft-input">
                      <SelectValue placeholder="Select user" />
                    </SelectTrigger>
                    <SelectContent>
                      {(usersQuery.data ?? []).map((u) => (
                        <SelectItem key={u.id} value={String(u.id)}>
                          {u.full_name || u.email || u.id}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={memberRole} onValueChange={setMemberRole}>
                    <SelectTrigger className="soft-input w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="clinic_admin">Clinic admin</SelectItem>
                      <SelectItem value="clinician">Clinician</SelectItem>
                      <SelectItem value="viewer">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button type="submit" disabled={busy || !memberUserId}>
                    Add
                  </Button>
                </form>

                <ul className="mt-3 space-y-2">
                  {(membersQuery.data ?? []).map((m) => (
                    <li
                      key={m.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-[12px]"
                    >
                      <div>
                        <p className="font-medium">
                          {m.full_name ||
                            m.user_email ||
                            usersById[String(m.user_id)]?.email ||
                            `User ${m.user_id}`}
                        </p>
                        <p className="text-muted-foreground">
                          {m.role} · {m.status}
                        </p>
                      </div>
                      {m.status === "active" ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => revokeMember(m)}
                        >
                          Revoke
                        </Button>
                      ) : null}
                    </li>
                  ))}
                  {!membersQuery.isLoading &&
                  !(membersQuery.data ?? []).length ? (
                    <li className="text-[12px] text-muted-foreground">
                      No memberships yet.
                    </li>
                  ) : null}
                </ul>
              </div>
            </>
          ) : (
            <p className="py-10 text-center text-[12.5px] text-muted-foreground">
              Select a clinic to manage members and rename it.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
