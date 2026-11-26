"use client";

import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Mail,
  MessageCircle,
  Send,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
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
import { Textarea } from "@/components/ui/textarea";
import { asArray } from "@/hooks/usePatientRecords";
import {
  plansQuery,
  settingsQuery,
  useWorkspace,
  type AppSettingsRecord,
} from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate, fmtMoney, todayISO } from "@/lib/format";

const METHODS = [
  { value: "airtel_money", label: "Airtel Money", field: "airtel_number" },
  { value: "tnm_mpamba", label: "TNM Mpamba", field: "tnm_number" },
  {
    value: "bank_transfer",
    label: "National Bank transfer",
    field: "bank_account",
  },
] as const;

const PLAN_KEYS = ["professional", "student", "patient", "clinic"] as const;
type PlanKey = (typeof PLAN_KEYS)[number];
type BillingCycle = "monthly" | "annual";
type PayMethod = (typeof METHODS)[number]["value"];

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  approved: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  rejected: "bg-rose-50 text-rose-800 ring-rose-200",
};

type PaymentSubmission = {
  id: string;
  plan_key?: string;
  billing_cycle?: string;
  amount?: number | null;
  currency?: string | null;
  method?: string | null;
  transaction_reference?: string | null;
  paid_on?: string | null;
  created_date?: string | null;
  status?: string | null;
  review_note?: string | null;
};

function isPlanKey(value?: string): value is PlanKey {
  return !!value && (PLAN_KEYS as readonly string[]).includes(value);
}

export default function PaymentPage({
  plan,
  cycle,
}: {
  plan?: string;
  cycle?: BillingCycle;
}) {
  const { user, profile, settings: workspaceSettings } = useWorkspace();
  const queryClient = useQueryClient();
  const plans = useQuery(plansQuery);
  const settingsResult = useQuery(settingsQuery);
  const settings = (settingsResult.data ??
    workspaceSettings) as AppSettingsRecord | null;

  const initialPlan: PlanKey = isPlanKey(plan)
    ? plan
    : profile?.role_selected === "clinic_admin"
      ? "clinic"
      : isPlanKey(profile?.role_selected)
        ? profile.role_selected
        : "professional";

  const [form, setForm] = useState({
    plan_key: initialPlan as string,
    billing_cycle: (cycle ?? "monthly") as BillingCycle,
    method: "airtel_money" as PayMethod,
    payer_name: "",
    transaction_reference: "",
    paid_on: todayISO(),
    note: "",
  });
  const [busy, setBusy] = useState(false);

  const submissionsQuery = useQuery({
    queryKey: ["payments", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(
        await api.entities.PaymentSubmission.filter({
          user_email: user!.email,
        }),
      ) as PaymentSubmission[],
  });

  const list = plans.data ?? [];
  const selectedPlan = list.find((p) => p.key === form.plan_key);
  const amount = selectedPlan
    ? form.billing_cycle === "annual"
      ? selectedPlan.annual_price
      : selectedPlan.monthly_price
    : null;
  const method = METHODS.find((m) => m.value === form.method);
  const account =
    method && settings
      ? String(settings[method.field as keyof AppSettingsRecord] ?? "")
      : "";

  const accounts = useMemo(
    () => [
      {
        label: "Airtel Money",
        value: settings?.airtel_number ?? "0992587360",
        icon: "📱",
      },
      {
        label: "TNM Mpamba",
        value: settings?.tnm_number ?? "0883241810",
        icon: "📱",
      },
      {
        label: settings?.bank_name ?? "National Bank of Malawi",
        value: settings?.bank_account ?? "1008224737",
        icon: "🏦",
      },
    ],
    [settings],
  );

  const set =
    (key: "payer_name" | "transaction_reference" | "paid_on" | "note") =>
    (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.transaction_reference.trim()) {
      toast.error("Enter the transaction reference from your payment message.");
      return;
    }
    setBusy(true);
    try {
      const res = await api.payments.submit({
        plan_key: form.plan_key,
        billing_cycle: form.billing_cycle,
        method: form.method,
        payer_name: form.payer_name,
        transaction_reference: form.transaction_reference.trim(),
        paid_on: form.paid_on,
        user_note: form.note,
      });
      await queryClient.invalidateQueries({
        queryKey: ["payments", user?.email],
      });
      toast.success(
        res?.amount
          ? `Submitted for verification: ${fmtMoney(res.amount, res.currency)} pending approval`
          : "Payment submitted for verification",
      );
      setForm((f) => ({ ...f, transaction_reference: "", note: "" }));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not submit the payment",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <p className="label-xs">Subscription</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight sm:text-[30px]">
          Manual payment
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Pay by Airtel Money, TNM Mpamba or bank transfer, then submit the
          transaction reference here. An administrator checks the payment before
          premium access is activated. Submitting a reference alone never
          activates an account.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <section className="surface p-5">
          <h2 className="text-[16px] font-semibold">Where to pay</h2>
          <ul className="mt-3 space-y-2">
            {accounts.map((a) => (
              <li
                key={a.label}
                className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-3.5 py-2.5"
              >
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    {a.label}
                  </p>
                  <p className="font-mono text-[14px] font-semibold tracking-tight">
                    {a.value || "Not configured"}
                  </p>
                </div>
                <span className="text-lg" aria-hidden="true">
                  {a.icon}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
            {settings?.payment_instructions ||
              "Use your full name as the payment reference where the service allows it, then copy the transaction ID into the form."}
          </p>

          <div className="mt-4 rounded-xl bg-accent/50 p-3.5">
            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-primary/70">
              Need help?
            </p>
            <div className="mt-1.5 space-y-1.5 text-[12px]">
              <a
                href={`https://wa.me/265${(settings?.support_whatsapp ?? "0883241810").replace(/^0/, "")}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 font-medium text-primary hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp{" "}
                {settings?.support_whatsapp ?? "0883241810"}
              </a>
              <a
                href={`mailto:${settings?.support_email ?? "apatsakabondo87@gmail.com"}`}
                className="flex items-center gap-1.5 font-medium text-primary hover:underline"
              >
                <Mail className="h-3.5 w-3.5" />{" "}
                {settings?.support_email ?? "apatsakabondo87@gmail.com"}
              </a>
            </div>
          </div>
        </section>

        <section className="surface p-5">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold">
            <Wallet className="h-4 w-4 text-primary" /> Submit your payment
          </h2>
          <form onSubmit={submit} className="mt-3 space-y-3">
            <div className="space-y-1.5">
              <Label>Plan</Label>
              <Select
                value={form.plan_key}
                onValueChange={(v) => setForm((f) => ({ ...f, plan_key: v }))}
              >
                <SelectTrigger className="soft-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {list.map((p) => (
                    <SelectItem key={p.id} value={p.key ?? p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                  {list.length === 0 && (
                    <SelectItem value="professional">Professional</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>Billing</Label>
                <Select
                  value={form.billing_cycle}
                  onValueChange={(v) =>
                    setForm((f) => ({
                      ...f,
                      billing_cycle: v as BillingCycle,
                    }))
                  }
                >
                  <SelectTrigger className="soft-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="annual">Annual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Amount due</Label>
                <div className="flex h-11 items-center rounded-xl bg-muted px-3 text-[13px] font-semibold">
                  {amount
                    ? fmtMoney(amount, selectedPlan?.currency ?? "MWK")
                    : "No price set"}
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Payment method</Label>
              <Select
                value={form.method}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, method: v as PayMethod }))
                }
              >
                <SelectTrigger className="soft-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {METHODS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Paid to account</Label>
              <div className="flex h-11 items-center rounded-xl bg-muted px-3 font-mono text-[13px]">
                {account || "—"}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payer">Name used to pay</Label>
              <Input
                id="payer"
                className="soft-input"
                value={form.payer_name}
                onChange={set("payer_name")}
                placeholder={profile?.full_name ?? "Your full name"}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ref">Transaction reference</Label>
              <Input
                id="ref"
                className="soft-input font-mono"
                value={form.transaction_reference}
                onChange={set("transaction_reference")}
                placeholder="e.g. 1234567890"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="paid">Date paid</Label>
              <Input
                id="paid"
                type="date"
                className="soft-input"
                value={form.paid_on}
                onChange={set("paid_on")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="note">Note (optional)</Label>
              <Textarea
                id="note"
                className="min-h-[56px]"
                value={form.note}
                onChange={set("note")}
                placeholder="Anything the administrator should know"
              />
            </div>
            <Button
              type="submit"
              disabled={busy}
              className="w-full gap-2 rounded-xl"
            >
              <Send className="h-4 w-4" />{" "}
              {busy ? "Submitting…" : "Submit for verification"}
            </Button>
            <p className="flex items-start gap-1.5 text-[10.5px] leading-relaxed text-muted-foreground">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Your submission stays pending until an administrator confirms the
              money arrived. Only an administrator can approve or reject a
              payment or activate a subscription.
            </p>
          </form>
        </section>
      </div>

      <section className="surface p-5">
        <h2 className="text-[16px] font-semibold">My payment submissions</h2>
        <ul className="mt-3 space-y-2">
          {(submissionsQuery.data ?? []).map((p) => (
            <li key={p.id} className="rounded-xl border border-border/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[13px] font-semibold capitalize">
                    {p.plan_key} ·{" "}
                    {p.billing_cycle === "annual" ? "Annual" : "Monthly"} ·{" "}
                    {fmtMoney(p.amount, p.currency ?? "MWK")}
                  </p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {p.method?.replace(/_/g, " ")} · ref{" "}
                    {p.transaction_reference} · submitted{" "}
                    {fmtDate(p.paid_on ?? p.created_date)}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-semibold ring-1 ${STATUS_STYLE[p.status ?? "pending"] ?? STATUS_STYLE.pending}`}
                >
                  {p.status === "pending" ? (
                    <Clock className="h-3 w-3" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3" />
                  )}{" "}
                  {p.status}
                </span>
              </div>
              {p.review_note ? (
                <p className="mt-1.5 text-[11.5px] text-muted-foreground">
                  Reviewer note: {p.review_note}
                </p>
              ) : null}
            </li>
          ))}
          {submissionsQuery.data?.length === 0 && (
            <li className="py-2 text-[12.5px] text-muted-foreground">
              No payments submitted yet.
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
