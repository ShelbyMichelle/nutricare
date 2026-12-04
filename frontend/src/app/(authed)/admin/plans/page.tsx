"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  plansQuery,
  settingsQuery,
  useWorkspace,
  type PlanRecord,
} from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtMoney } from "@/lib/format";

type PlanForm = {
  monthly_price: string | number;
  annual_price: string | number;
  monthly_months: string | number;
  annual_months: string | number;
  description: string;
  features: string;
  premium_features: string;
  active: boolean;
};

type SettingsForm = {
  trial_days: string | number;
  currency: string;
  airtel_number: string;
  tnm_number: string;
  bank_name: string;
  bank_account: string;
  support_whatsapp: string;
  support_email: string;
  payment_instructions: string;
  privacy_notice: string;
};

export default function AdminPlansPage() {
  const queryClient = useQueryClient();
  const { user } = useWorkspace();
  const plans = useQuery(plansQuery);
  const settings = useQuery(settingsQuery);
  const [planForms, setPlanForms] = useState<Record<string, PlanForm>>({});
  const [settingsForm, setSettingsForm] = useState<SettingsForm | null>(null);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    if (plans.data) {
      const map: Record<string, PlanForm> = {};
      for (const p of plans.data) {
        map[p.id] = {
          monthly_price: p.monthly_price ?? "",
          annual_price: p.annual_price ?? "",
          monthly_months: p.monthly_months ?? 1,
          annual_months: p.annual_months ?? 12,
          description: p.description ?? "",
          features: (p.features ?? []).join("\n"),
          premium_features: (p.premium_features ?? []).join("\n"),
          active: p.active !== false,
        };
      }
      setPlanForms(map);
    }
  }, [plans.data]);

  useEffect(() => {
    if (settings.isSuccess && !settingsForm) {
      const s = settings.data ?? {};
      setSettingsForm({
        trial_days: s.trial_days ?? 30,
        currency: s.currency ?? "MWK",
        airtel_number: s.airtel_number ?? "0992587360",
        tnm_number: s.tnm_number ?? "0883241810",
        bank_name: s.bank_name ?? "National Bank of Malawi",
        bank_account: s.bank_account ?? "1008224737",
        support_whatsapp: s.support_whatsapp ?? "0883241810",
        support_email: s.support_email ?? "apatsakabondo87@gmail.com",
        payment_instructions: s.payment_instructions ?? "",
        privacy_notice: s.privacy_notice ?? "",
      });
    }
  }, [settings.isSuccess, settings.data, settingsForm]);

  async function log(action: string, details: string) {
    if (!user?.email) return;
    await api.entities.AuditLog.create({
      actor_email: user.email,
      actor_role: "admin",
      action,
      target_type: "settings",
      target_label: "plans & pricing",
      details,
    });
  }

  async function savePlan(plan: PlanRecord) {
    const f = planForms[plan.id];
    if (!f) return;
    setBusy(plan.id);
    try {
      const before = `${fmtMoney(plan.monthly_price, plan.currency ?? "MWK")} / ${fmtMoney(plan.annual_price, plan.currency ?? "MWK")}`;
      await api.entities.Plan.update(plan.id, {
        monthly_price:
          f.monthly_price === "" ? undefined : Number(f.monthly_price),
        annual_price:
          f.annual_price === "" ? undefined : Number(f.annual_price),
        monthly_months:
          Number(f.monthly_months) > 0 ? Number(f.monthly_months) : 1,
        annual_months:
          Number(f.annual_months) > 0 ? Number(f.annual_months) : 12,
        description: f.description,
        features: f.features
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        premium_features: f.premium_features
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        active: f.active,
      });
      await log(
        "plan.updated",
        `${plan.name}: ${before} → ${fmtMoney(f.monthly_price, plan.currency ?? "MWK")} / ${fmtMoney(f.annual_price, plan.currency ?? "MWK")}`,
      );
      await queryClient.invalidateQueries({ queryKey: ["plans"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
      toast.success("Plan saved");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save the plan",
      );
    } finally {
      setBusy("");
    }
  }

  async function saveSettings() {
    if (!settingsForm) return;
    setBusy("settings");
    try {
      const payload = {
        ...settingsForm,
        trial_days: Number(settingsForm.trial_days),
        key: "global",
      };
      if (settings.data?.id) {
        await api.entities.AppSettings.update(settings.data.id, payload);
      } else {
        await api.entities.AppSettings.create(payload);
      }
      await log(
        "settings.updated",
        `Trial ${payload.trial_days} days · payment accounts and support contacts updated`,
      );
      await queryClient.invalidateQueries({ queryKey: ["app-settings"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
      toast.success("Settings saved");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save settings",
      );
    } finally {
      setBusy("");
    }
  }

  const setS =
    (key: keyof SettingsForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setSettingsForm((f) => (f ? { ...f, [key]: e.target.value } : f));

  const setP =
    (id: string, key: keyof PlanForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setPlanForms((f) => ({
        ...f,
        [id]: {
          ...f[id],
          [key]:
            e.target.type === "checkbox"
              ? (e.target as HTMLInputElement).checked
              : e.target.value,
        },
      }));

  return (
    <div className="space-y-5">
      <section className="space-y-3">
        <div>
          <h2 className="text-[16px] font-semibold">Plans and prices</h2>
          <p className="text-[11.5px] text-muted-foreground">
            Prices in the app come only from here. Nothing is hardcoded, and no
            user is charged automatically.
          </p>
        </div>
        {(plans.data ?? []).map((p) => {
          const f = planForms[p.id];
          if (!f) return null;
          return (
            <div key={p.id} className="surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[14px] font-semibold">{p.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {p.audience}
                  </p>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Currently {fmtMoney(p.monthly_price, p.currency ?? "MWK")} /
                  month
                </span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-[11.5px]">
                    Monthly price ({p.currency ?? "MWK"})
                  </Label>
                  <Input
                    type="number"
                    className="h-10 rounded-xl"
                    value={f.monthly_price}
                    onChange={setP(p.id, "monthly_price")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11.5px]">
                    Annual price ({p.currency ?? "MWK"})
                  </Label>
                  <Input
                    type="number"
                    className="h-10 rounded-xl"
                    value={f.annual_price}
                    onChange={setP(p.id, "annual_price")}
                  />
                </div>
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-[11.5px]">
                    Months granted per monthly payment
                  </Label>
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    className="h-10 rounded-xl"
                    value={f.monthly_months}
                    onChange={setP(p.id, "monthly_months")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11.5px]">
                    Months granted per annual payment
                  </Label>
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    className="h-10 rounded-xl"
                    value={f.annual_months}
                    onChange={setP(p.id, "annual_months")}
                  />
                </div>
              </div>
              <div className="mt-2 space-y-1.5">
                <Label className="text-[11.5px]">Description</Label>
                <Input
                  className="h-10 rounded-xl"
                  value={f.description}
                  onChange={setP(p.id, "description")}
                />
              </div>
              <div className="mt-2 space-y-1.5">
                <Label className="text-[11.5px]">Features (one per line)</Label>
                <Textarea
                  className="min-h-[80px]"
                  value={f.features}
                  onChange={setP(p.id, "features")}
                />
              </div>
              <div className="mt-2 space-y-1.5">
                <Label className="text-[11.5px]">
                  Premium feature permissions (one per line)
                </Label>
                <Textarea
                  className="min-h-[70px]"
                  value={f.premium_features}
                  onChange={setP(p.id, "premium_features")}
                />
                <p className="text-[10.5px] text-muted-foreground">
                  The premium areas this plan unlocks. Leave empty to fall back
                  to the plan features above.
                </p>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <label className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={f.active}
                    onChange={setP(p.id, "active")}
                    className="h-3.5 w-3.5 rounded border-border"
                  />
                  Plan visible to users
                </label>
                <Button
                  size="sm"
                  className="gap-1.5 rounded-lg"
                  disabled={busy === p.id}
                  onClick={() => void savePlan(p)}
                >
                  <Save className="h-3.5 w-3.5" /> Save plan
                </Button>
              </div>
            </div>
          );
        })}
      </section>

      {settingsForm && (
        <section className="surface p-5">
          <h2 className="text-[16px] font-semibold">
            Trial, payment accounts and support
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-[11.5px]">Trial length (days)</Label>
              <Input
                type="number"
                className="h-10 rounded-xl"
                value={settingsForm.trial_days}
                onChange={setS("trial_days")}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px]">Currency</Label>
              <Input
                className="h-10 rounded-xl"
                value={settingsForm.currency}
                onChange={setS("currency")}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px]">Airtel Money number</Label>
              <Input
                className="h-10 rounded-xl font-mono"
                value={settingsForm.airtel_number}
                onChange={setS("airtel_number")}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px]">TNM Mpamba number</Label>
              <Input
                className="h-10 rounded-xl font-mono"
                value={settingsForm.tnm_number}
                onChange={setS("tnm_number")}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px]">Bank name</Label>
              <Input
                className="h-10 rounded-xl"
                value={settingsForm.bank_name}
                onChange={setS("bank_name")}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px]">Bank account number</Label>
              <Input
                className="h-10 rounded-xl font-mono"
                value={settingsForm.bank_account}
                onChange={setS("bank_account")}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px]">Support WhatsApp</Label>
              <Input
                className="h-10 rounded-xl font-mono"
                value={settingsForm.support_whatsapp}
                onChange={setS("support_whatsapp")}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px]">Support email</Label>
              <Input
                className="h-10 rounded-xl"
                value={settingsForm.support_email}
                onChange={setS("support_email")}
              />
            </div>
          </div>
          <div className="mt-2 space-y-1.5">
            <Label className="text-[11.5px]">
              Payment instructions shown to users
            </Label>
            <Textarea
              className="min-h-[70px]"
              value={settingsForm.payment_instructions}
              onChange={setS("payment_instructions")}
            />
          </div>
          <div className="mt-2 space-y-1.5">
            <Label className="text-[11.5px]">Privacy notice</Label>
            <Textarea
              className="min-h-[90px]"
              value={settingsForm.privacy_notice}
              onChange={setS("privacy_notice")}
            />
          </div>
          <div className="mt-3 flex justify-end">
            <Button
              className="gap-1.5 rounded-xl"
              onClick={() => void saveSettings()}
              disabled={busy === "settings"}
            >
              <Save className="h-4 w-4" />{" "}
              {busy === "settings" ? "Saving…" : "Save settings"}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
