"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate, fmtDateTime } from "@/lib/format";

type DataRequest = {
  id: string;
  type?: string;
  user_email?: string;
  status?: string;
  message?: string;
  created_date?: string;
};

type AuditEntry = {
  id: string;
  actor_email?: string;
  action?: string;
  target_label?: string;
  details?: string;
  created_date?: string;
};

export default function AdminAuditPage() {
  const queryClient = useQueryClient();
  const { user, isAdmin, loading } = useWorkspace();

  const auditQuery = useQuery({
    queryKey: ["admin-audit"],
    enabled: isAdmin,
    queryFn: async () =>
      asArray(
        await api.entities.AuditLog.list("-created_date"),
      ) as AuditEntry[],
  });
  const requestsQuery = useQuery({
    queryKey: ["admin-requests"],
    enabled: isAdmin,
    queryFn: async () =>
      asArray(
        await api.entities.DataRequest.list("-created_date"),
      ) as DataRequest[],
  });

  async function closeRequest(req: DataRequest, status: string) {
    if (!user?.email) return;
    await api.entities.DataRequest.update(req.id, {
      status,
      handled_by: user.email,
      handled_at: new Date().toISOString(),
    });
    await api.entities.AuditLog.create({
      actor_email: user.email,
      actor_role: "admin",
      action: `privacy_request.${status}`,
      target_type: "DataRequest",
      target_label: req.user_email,
      details: req.type,
    });
    await queryClient.invalidateQueries({ queryKey: ["admin-requests"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
    toast.success("Request updated");
  }

  if (loading) {
    return (
      <p className="text-sm text-muted-foreground">Loading workspace…</p>
    );
  }

  if (!isAdmin) {
    return (
      <section className="surface p-5">
        <h1 className="text-[16px] font-semibold">Administration</h1>
        <p className="mt-2 text-[12.5px] text-muted-foreground">
          Only platform administrators can view audit history and privacy
          requests.
        </p>
      </section>
    );
  }

  const requests = requestsQuery.data ?? [];

  return (
    <div className="space-y-5">
      <section className="surface p-5">
        <h2 className="text-[16px] font-semibold">Privacy requests</h2>
        {requests.length === 0 ? (
          <p className="mt-2 text-[12.5px] text-muted-foreground">
            No export, correction or deletion requests.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border/70">
            {requests.map((r) => (
              <li
                key={r.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-[13px] font-semibold capitalize">
                    {r.type} · {r.user_email}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {r.status} · requested {fmtDate(r.created_date)}
                    {r.message ? ` · “${r.message}”` : ""}
                  </p>
                </div>
                {r.status === "open" && (
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      className="h-8 gap-1 rounded-lg"
                      onClick={() => void closeRequest(r, "completed")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Mark handled
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1 rounded-lg"
                      onClick={() => void closeRequest(r, "declined")}
                    >
                      <XCircle className="h-3.5 w-3.5" /> Decline
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          Deletion is not automatic: check the clinic&apos;s retention
          obligations before removing clinical records. Account deletion itself
          is completed from the platform&apos;s user management.
        </p>
      </section>

      <section className="surface overflow-x-auto">
        <div className="px-4 pt-4">
          <h2 className="text-[16px] font-semibold">Audit history</h2>
          <p className="text-[11.5px] text-muted-foreground">
            Payment decisions, role changes, plan edits and content actions.
          </p>
        </div>
        <table className="mt-3 w-full min-w-[720px] text-left text-[12px]">
          <thead>
            <tr className="border-y border-border/70 text-[10px] uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-2 font-semibold">When</th>
              <th className="px-2 py-2 font-semibold">Actor</th>
              <th className="px-2 py-2 font-semibold">Action</th>
              <th className="px-2 py-2 font-semibold">Target</th>
              <th className="px-4 py-2 font-semibold">Details</th>
            </tr>
          </thead>
          <tbody>
            {(auditQuery.data ?? []).map((a) => (
              <tr key={a.id} className="border-b border-border/50">
                <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                  {fmtDateTime(a.created_date)}
                </td>
                <td className="px-2 py-2">{a.actor_email}</td>
                <td className="px-2 py-2 font-medium">{a.action}</td>
                <td className="px-2 py-2 text-muted-foreground">
                  {a.target_label}
                </td>
                <td className="px-4 py-2 text-muted-foreground">{a.details}</td>
              </tr>
            ))}
            {(auditQuery.data ?? []).length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  No audit entries yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
