"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, UserPlus } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import ClinicPicker from "@/components/clinics/ClinicPicker";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate } from "@/lib/format";
import { ROLE_META } from "@/lib/nav";

type AdminUser = {
  id: string;
  email?: string;
  full_name?: string | null;
  role?: string | null;
  created_date?: string | null;
};

type AdminProfile = {
  id: string;
  user_email?: string;
  role_selected?: string | null;
  clinic_id?: string | null;
  clinic_name?: string | null;
};

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const { user } = useWorkspace();
  const [search, setSearch] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invite, setInvite] = useState({ email: "", role: "user" });
  const [busy, setBusy] = useState(false);

  const usersQuery = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () =>
      asArray(await api.entities.User.list()) as AdminUser[],
  });
  const profilesQuery = useQuery({
    queryKey: ["admin-profiles"],
    queryFn: async () =>
      asArray(await api.entities.UserProfile.list()) as AdminProfile[],
  });

  const profilesByEmail = useMemo(() => {
    const map: Record<string, AdminProfile> = {};
    for (const p of profilesQuery.data ?? []) {
      if (p.user_email) map[p.user_email] = p;
    }
    return map;
  }, [profilesQuery.data]);

  const rows = (usersQuery.data ?? []).filter((u) => {
    const term = search.trim().toLowerCase();
    return (
      !term ||
      u.email?.toLowerCase().includes(term) ||
      u.full_name?.toLowerCase().includes(term)
    );
  });

  async function log(action: string, target: string, details: string) {
    if (!user?.email) return;
    await api.entities.AuditLog.create({
      actor_email: user.email,
      actor_role: "admin",
      action,
      target_type: "user",
      target_label: target,
      details,
    });
    await queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
  }

  async function setAccess(u: AdminUser, role: string) {
    try {
      await api.entities.User.update(u.id, { role });
      await log(
        "user.access_changed",
        u.email ?? u.id,
        `Platform access set to ${role}`,
      );
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast.success("Access level updated");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update access",
      );
    }
  }

  async function setWorkspaceRole(u: AdminUser, roleSelected: string) {
    const profile = u.email ? profilesByEmail[u.email] : undefined;
    try {
      if (profile) {
        await api.entities.UserProfile.update(profile.id, {
          role_selected: roleSelected,
        });
      } else {
        await api.entities.UserProfile.create({
          user_id: u.id,
          user_email: u.email,
          full_name: u.full_name,
          role_selected: roleSelected,
          onboarded: true,
        });
      }
      await log(
        "user.workspace_role_changed",
        u.email ?? u.id,
        `Workspace role set to ${roleSelected}`,
      );
      await queryClient.invalidateQueries({ queryKey: ["admin-profiles"] });
      toast.success("Workspace role updated");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not update the workspace role",
      );
    }
  }

  async function setClinicId(
    u: AdminUser,
    clinicId: string | null,
    clinicName?: string | null,
  ) {
    const profile = u.email ? profilesByEmail[u.email] : undefined;
    try {
      if (profile) {
        await api.entities.UserProfile.update(profile.id, {
          clinic_id: clinicId,
        });
      } else {
        await api.entities.UserProfile.create({
          user_id: u.id,
          user_email: u.email,
          full_name: u.full_name,
          role_selected: "professional",
          clinic_id: clinicId,
          onboarded: true,
        });
      }
      await log(
        "user.clinic_changed",
        u.email ?? u.id,
        clinicId
          ? `Organisation set to ${clinicName ?? clinicId}`
          : "Organisation cleared",
      );
      await queryClient.invalidateQueries({ queryKey: ["admin-profiles"] });
      toast.success("Organisation updated");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not update the organisation",
      );
    }
  }

  async function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.users.inviteUser(invite.email.trim(), invite.role);
      await log(
        "user.invited",
        invite.email.trim(),
        `Invited with app role ${invite.role}`,
      );
      toast.success("Invitation recorded");
      setInviteOpen(false);
      setInvite({ email: "", role: "user" });
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not send the invitation",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email"
            className="h-10 rounded-xl pl-9"
            aria-label="Search users"
          />
        </div>
        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2 rounded-xl">
              <UserPlus className="h-4 w-4" /> Invite user
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Invite a user</DialogTitle>
              <DialogDescription>
                They receive an email invitation and choose their own workspace
                role.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => void sendInvite(e)} className="space-y-3">
              <Input
                type="email"
                required
                value={invite.email}
                onChange={(e) =>
                  setInvite((i) => ({ ...i, email: e.target.value }))
                }
                placeholder="name@example.com"
                className="soft-input"
              />
              <Select
                value={invite.role}
                onValueChange={(v) =>
                  setInvite((i) => ({ ...i, role: v ?? i.role }))
                }
              >
                <SelectTrigger className="soft-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="admin">Administrator</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Administrators can manage users, verify payments and change
                subscriptions. They can read every patient record, so grant this
                carefully. Email delivery is not connected yet — the account is
                prepared for sign-in.
              </p>
              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setInviteOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? "Sending…" : "Send invitation"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="surface overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-border/70 text-[10px] uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-2.5 font-semibold">Person</th>
              <th className="px-2 py-2.5 font-semibold">Workspace role</th>
              <th className="px-2 py-2.5 font-semibold">Platform access</th>
              <th className="px-2 py-2.5 font-semibold">Organisation</th>
              <th className="px-4 py-2.5 font-semibold">Joined</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => {
              const profile = u.email ? profilesByEmail[u.email] : undefined;
              return (
                <tr key={u.id} className="border-b border-border/50">
                  <td className="px-4 py-2.5">
                    <p className="font-semibold">{u.full_name || "—"}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {u.email}
                    </p>
                  </td>
                  <td className="px-2 py-2.5">
                    <Select
                      value={profile?.role_selected ?? ""}
                      onValueChange={(v) => {
                        if (v) void setWorkspaceRole(u, v);
                      }}
                    >
                      <SelectTrigger className="h-8 w-[180px] rounded-lg text-[11.5px]">
                        <SelectValue placeholder="Not set" />
                      </SelectTrigger>
                      <SelectContent>
                        {(
                          [
                            "professional",
                            "student",
                            "patient",
                            "clinic_admin",
                          ] as const
                        ).map((r) => (
                          <SelectItem key={r} value={r}>
                            {ROLE_META[r].short}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-2 py-2.5">
                    <Select
                      value={u.role ?? "user"}
                      onValueChange={(v) => {
                        if (v) void setAccess(u, v);
                      }}
                    >
                      <SelectTrigger className="h-8 w-[140px] rounded-lg text-[11.5px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="user">User</SelectItem>
                        <SelectItem value="admin">Administrator</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-2 py-2.5">
                    <div className="w-[220px] [&_label]:sr-only">
                      <ClinicPicker
                        id={`clinic-${u.id}`}
                        label="Organisation"
                        value={profile?.clinic_id}
                        onChange={(clinicId, clinic) => {
                          if ((profile?.clinic_id ?? null) === clinicId) return;
                          void setClinicId(u, clinicId, clinic?.name ?? null);
                        }}
                      />
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-[11px] text-muted-foreground">
                    {fmtDate(u.created_date)}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  No users match this search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
