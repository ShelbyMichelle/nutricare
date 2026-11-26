"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate, fmtDateTime, fmtMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

type Payment = {
  id: string;
  status?: string;
  amount?: number | string;
  currency?: string;
  user_email?: string;
  payer_name?: string | null;
  plan_key?: string;
  billing_cycle?: string;
  method?: string;
  transaction_reference?: string;
  paid_on?: string | null;
  created_date?: string | null;
  user_note?: string | null;
  review_note?: string | null;
  reviewed_by?: string | null;
};

export default function AdminPaymentsPage() {
  const queryClient = useQueryClient();
  const { user } = useWorkspace();
  const [filter, setFilter] = useState("pending");
  const [active, setActive] = useState<Payment | null>(null);
  const [action, setAction] = useState<"approve" | "reject">("approve");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const paymentsQuery = useQuery({
    queryKey: ["admin-payments"],
    queryFn: async () =>
      asArray(
        await api.entities.PaymentSubmission.list("-created_date"),
      ) as Payment[],
  });

  const all = paymentsQuery.data ?? [];
  const list =
    filter === "all" ? all : all.filter((p) => p.status === filter);
  const counts = {
    pending: all.filter((p) => p.status === "pending").length,
    approved: all.filter((p) => p.status === "approved").length,
    rejected: all.filter((p) => p.status === "rejected").length,
  };

  async function run() {
    if (!active) return;
    if (action === "reject" && note.trim().length < 3) {
      toast.error("Give a reason for rejecting the payment.");
      return;
    }
    setBusy(true);
    try {
      if (action === "approve") {
        const res = await api.payments.approve({
          payment_id: active.id,
          note: note || undefined,
        });
        const periodEnd =
          typeof res.periodEnd === "string" ? res.periodEnd : null;
        toast.success(
          periodEnd
            ? `Approved · access until ${fmtDate(periodEnd)}`
            : "Payment approved",
        );
      } else {
        await api.payments.reject({ payment_id: active.id, note });
        toast.success("Payment rejected");
      }
      await queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-subs"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
      setActive(null);
      setNote("");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update the payment",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-accent/40 p-3.5 text-[12px] leading-relaxed text-primary">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Confirm the money has actually arrived before approving. Approval
          activates or extends the subscription and is written to the audit log
          with your email.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { value: "pending", label: `Pending (${counts.pending})` },
            { value: "approved", label: `Approved (${counts.approved})` },
            { value: "rejected", label: `Rejected (${counts.rejected})` },
            { value: "all", label: `All (${all.length})` },
          ] as const
        ).map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={cn(
              "rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition",
              filter === f.value
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-accent",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="surface overflow-hidden">
        <ul className="divide-y divide-border/70">
          {list.map((p) => (
            <li
              key={p.id}
              className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
            >
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold">
                  {p.payer_name || p.user_email}
                </p>
                <p className="text-[11.5px] text-muted-foreground">
                  {p.user_email} · {p.plan_key} · {p.billing_cycle} ·{" "}
                  {p.method?.replace(/_/g, " ")}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  ref {p.transaction_reference} · paid{" "}
                  {fmtDate(p.paid_on ?? p.created_date)} · submitted{" "}
                  {fmtDateTime(p.created_date)}
                </p>
                {p.user_note && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    User note: {p.user_note}
                  </p>
                )}
                {p.review_note && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Reviewer note: {p.review_note}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 sm:flex-col sm:items-end">
                <span className="text-[13px] font-semibold">
                  {fmtMoney(p.amount, p.currency)}
                </span>
                {p.status === "pending" ? (
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      className="h-8 gap-1 rounded-lg"
                      onClick={() => {
                        setActive(p);
                        setAction("approve");
                        setNote("");
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1 rounded-lg text-rose-700"
                      onClick={() => {
                        setActive(p);
                        setAction("reject");
                        setNote("");
                      }}
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </Button>
                  </div>
                ) : (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-semibold",
                      p.status === "approved"
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-rose-50 text-rose-800",
                    )}
                  >
                    {p.status === "approved" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}{" "}
                    {p.status}
                    {p.reviewed_by ? ` · ${p.reviewed_by}` : ""}
                  </span>
                )}
              </div>
            </li>
          ))}
          {list.length === 0 && (
            <li className="px-5 py-10 text-center text-[13px] text-muted-foreground">
              No payments in this view.
            </li>
          )}
        </ul>
      </div>

      <Dialog open={!!active} onOpenChange={(v) => !v && setActive(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {action === "approve" ? "Approve payment" : "Reject payment"}
            </DialogTitle>
            <DialogDescription>
              {active &&
                `${active.payer_name || active.user_email} · ${fmtMoney(active.amount, active.currency)} · ref ${active.transaction_reference}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <p className="text-[12px] text-muted-foreground">
              {action === "approve"
                ? `This activates or extends the ${active?.plan_key} plan by ${active?.billing_cycle === "annual" ? "12 months" : "1 month"} from today or the current period end.`
                : "The submission is marked rejected. The user keeps basic access."}
            </p>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                action === "approve" ? "Note (optional)" : "Reason (required)"
              }
              className="soft-input"
            />
            <p className="text-[10.5px] text-muted-foreground">
              Recorded as reviewed by {user?.email}.
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setActive(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => void run()}
              disabled={busy}
              className={
                action === "reject" ? "bg-rose-700 hover:bg-rose-800" : ""
              }
            >
              {busy
                ? "Working…"
                : action === "approve"
                  ? "Approve and activate"
                  : "Reject submission"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
