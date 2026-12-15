"use client";

import {
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  AlertTriangle,
  BookMarked,
  Calculator,
  CheckCircle2,
  Info,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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
import { api } from "@/lib/entities";
import { fmtNumber, TONE_CLASSES } from "@/lib/format";
import {
  buildFormulaAuditPayload,
  calculate,
  getFormula,
  runTests,
  type FormulaResult,
} from "@/lib/formulas";

type FormulaDialogProps = {
  formulaId?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export default function FormulaDialog({
  formulaId,
  open,
  onOpenChange,
}: FormulaDialogProps) {
  const formula = getFormula(formulaId);
  const initial = useMemo(() => {
    if (!formula) return {} as Record<string, string>;
    return Object.fromEntries(
      formula.inputs.map((field) => [
        field.key,
        field.type === "select" ? field.options[0].value : "",
      ]),
    );
  }, [formula]);

  const [inputs, setInputs] = useState<Record<string, string>>(initial);
  const [result, setResult] = useState<FormulaResult | null>(null);
  const [overrideEnabled, setOverrideEnabled] = useState(false);
  const [overrideValue, setOverrideValue] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setInputs(initial);
    setResult(null);
    setOverrideEnabled(false);
    setOverrideValue("");
    setOverrideReason("");
  }, [initial]);

  if (!formula) return null;

  const tests = runTests(formula);
  const available = formula.status === "available";
  const allowsOverride = !!formula.allowsOverride;

  function onOpenChangeLocal(next: boolean) {
    if (!next) {
      setInputs(initial);
      setResult(null);
      setOverrideEnabled(false);
      setOverrideValue("");
      setOverrideReason("");
    }
    onOpenChange(next);
  }

  async function saveCalculation() {
    if (!formula || result?.value == null) return;
    const calculated = result.value;
    const finalValue = overrideEnabled
      ? Number(overrideValue)
      : calculated;
    if (overrideEnabled) {
      if (!Number.isFinite(finalValue)) {
        toast.error("Enter a valid override value.");
        return;
      }
      if (!overrideReason.trim()) {
        toast.error("Record the reason for overriding the calculated requirement.");
        return;
      }
    }
    setSaving(true);
    try {
      const payload = buildFormulaAuditPayload({
        formula,
        inputs,
        calculatedValue: calculated,
        finalValue,
        overridden: overrideEnabled,
        overrideReason,
        detail: result.detail ?? null,
      });
      await api.entities.FormulaCalculation.create({
        formula_id: payload.formula_id,
        equation_name: payload.equation_name,
        reference: payload.reference,
        reference_year: payload.reference_year,
        source_label: payload.source_label,
        age_band: payload.age_band,
        sex: payload.sex,
        weight_kg: payload.weight_kg,
        height_cm: payload.height_cm,
        factor: payload.factor,
        units: payload.units,
        calculated_value: payload.calculated_value,
        final_value: payload.final_value,
        overridden: payload.overridden,
        override_reason: payload.override_reason,
        inputs: payload.inputs,
        detail: payload.detail,
        calculated_at: payload.calculated_at,
      });
      toast.success("Calculation saved to the audit log.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not save the calculation log",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChangeLocal}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto scrollbar-slim">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="rounded-full text-[10.5px]">
              {formula.category}
            </Badge>
            <Badge
              className={`rounded-full text-[10.5px] ${
                available
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-amber-50 text-amber-800"
              }`}
              variant="secondary"
            >
              {available ? "Available" : "Planned"}
            </Badge>
            {formula.sourceLabel ? (
              <Badge variant="outline" className="rounded-full text-[10.5px]">
                {formula.sourceLabel}
                {formula.referenceYear != null
                  ? ` · ${formula.referenceYear}`
                  : ""}
              </Badge>
            ) : null}
          </div>
          <DialogTitle className="pt-1 text-left">{formula.name}</DialogTitle>
          <DialogDescription className="text-left whitespace-pre-line">
            {formula.equation}
          </DialogDescription>
        </DialogHeader>

        {!available ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-[12px] leading-relaxed text-amber-900">
            <p className="flex items-center gap-1.5 font-semibold">
              <Info className="h-3.5 w-3.5" /> Not implemented
            </p>
            <p className="mt-1">{formula.plannedNote}</p>
          </div>
        ) : null}

        {available ? (
          <section className="rounded-xl border border-border bg-muted/40 p-4">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold">
              <Calculator className="h-3.5 w-3.5" /> Calculate
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {formula.inputs.map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <Label className="text-[12px]">
                    {field.label}
                    {field.unit ? ` (${field.unit})` : ""}
                  </Label>
                  {field.type === "select" ? (
                    <Select
                      value={inputs[field.key]}
                      onValueChange={(value) =>
                        setInputs((state) => ({
                          ...state,
                          [field.key]: value,
                        }))
                      }
                    >
                      <SelectTrigger className="h-10 rounded-xl bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {field.options.map((option) => (
                          <SelectItem
                            key={option.value || option.label}
                            value={option.value || "__choose__"}
                          >
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      type="number"
                      inputMode="decimal"
                      className="h-10 rounded-xl bg-white"
                      value={inputs[field.key]}
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      onChange={(event) =>
                        setInputs((state) => ({
                          ...state,
                          [field.key]: event.target.value,
                        }))
                      }
                    />
                  )}
                </div>
              ))}
            </div>
            <Button
              className="mt-3 w-full rounded-xl"
              onClick={() => {
                const next = calculate(formula, inputs);
                setResult(next);
                if (next.value != null) {
                  setOverrideValue(String(Math.round(next.value * 10) / 10));
                }
              }}
            >
              Calculate
            </Button>

            {result?.error ? (
              <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-[12px] text-rose-800">
                {result.error}
              </p>
            ) : null}
            {result?.value != null ? (
              <div className="mt-3 space-y-3 rounded-xl border border-primary/15 bg-white p-3.5">
                <div>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Calculated result
                  </p>
                  <p className="font-display text-[24px] font-semibold text-primary">
                    {fmtNumber(result.value)}{" "}
                    <span className="text-[12px] font-medium text-muted-foreground">
                      {formula.units}
                    </span>
                  </p>
                  {result.interpretation ? (
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${
                        TONE_CLASSES[result.interpretation.tone ?? "gray"]
                      }`}
                    >
                      {result.interpretation.label}
                    </span>
                  ) : null}
                  {result.detail?.map((row) => (
                    <p
                      key={row.label}
                      className="mt-1.5 text-[11.5px] text-muted-foreground"
                    >
                      <span className="font-medium text-foreground">
                        {row.label}:
                      </span>{" "}
                      {row.value}
                    </p>
                  ))}
                </div>

                {allowsOverride ? (
                  <div className="space-y-2 rounded-xl border border-border/70 bg-muted/30 p-3">
                    <label className="flex items-center gap-2 text-[12px] font-medium">
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5"
                        checked={overrideEnabled}
                        onChange={(event) =>
                          setOverrideEnabled(event.target.checked)
                        }
                      />
                      Override calculated requirement
                    </label>
                    {overrideEnabled ? (
                      <>
                        <div className="space-y-1">
                          <Label className="text-[12px]">
                            Documented requirement ({formula.units})
                          </Label>
                          <Input
                            type="number"
                            className="h-10 rounded-xl bg-white"
                            value={overrideValue}
                            onChange={(event) =>
                              setOverrideValue(event.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[12px]">
                            Reason for override (required)
                          </Label>
                          <Textarea
                            className="min-h-[72px] rounded-xl bg-white text-[12px]"
                            value={overrideReason}
                            onChange={(event) =>
                              setOverrideReason(event.target.value)
                            }
                            placeholder="e.g. Measured REE available; protocol dose; clinical judgement…"
                          />
                        </div>
                      </>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="w-full"
                      disabled={saving}
                      onClick={() => void saveCalculation()}
                    >
                      <Save className="h-3.5 w-3.5" />
                      {saving ? "Saving…" : "Save calculation for audit"}
                    </Button>
                    <p className="text-[10.5px] text-muted-foreground">
                      Stores equation name, reference year, age band, sex,
                      weight, height, factor, values and timestamp.
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : null}

        <section className="space-y-3 text-[12px] leading-relaxed">
          {formula.example ? (
            <Block icon={BookMarked} title="Worked example">
              <p className="font-mono text-[11.5px] text-foreground">
                {JSON.stringify(formula.example.inputs)}
              </p>
              <p className="mt-1 text-muted-foreground">
                {formula.example.working}
              </p>
              <p className="mt-1 font-semibold text-foreground">
                = {formula.example.result}
              </p>
            </Block>
          ) : null}
          <Block icon={Info} title="Reference">
            {formula.reference}
          </Block>
          <Block icon={CheckCircle2} title="Applicability">
            {formula.applicability}
          </Block>
          <Block icon={Info} title="Limitations">
            {formula.limitations}
          </Block>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-amber-900">
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5" /> Warnings
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {formula.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
          {tests ? (
            <p
              className={`flex items-center gap-1.5 text-[11.5px] font-medium ${
                tests.passed === tests.total
                  ? "text-emerald-700"
                  : "text-rose-700"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Self-check:{" "}
              {tests.passed}/{tests.total} built-in test cases pass
            </p>
          ) : null}
        </section>
      </DialogContent>
    </Dialog>
  );
}

function Block({
  icon: Icon,
  title,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <p className="flex items-center gap-1.5 font-semibold text-foreground">
        <Icon className="h-3.5 w-3.5 text-primary/70" /> {title}
      </p>
      <div className="mt-0.5 text-muted-foreground">{children}</div>
    </div>
  );
}
