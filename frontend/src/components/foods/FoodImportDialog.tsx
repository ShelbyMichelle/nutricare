"use client";

import { type ChangeEvent, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileUp,
  Loader2,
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/lib/entities";
import {
  CSV_TEMPLATE_HEADERS,
  buildImportPreview,
  importSummary,
  type ImportMeta,
} from "@/lib/food-csv";
import { PROVENANCE, fmtNutrient, type FoodRecord } from "@/lib/nutrients";

const DEFAULT_META: ImportMeta = {
  edition: "MAFOODS 1st edition, 2019",
  version: "",
  source: "Malawian Food Composition Table 2019 (MAFOODS)",
  source_url: "https://mafoods.luanar.ac.mw/composition-table",
  provenance: "mafoods_2019",
  markVerified: true,
};

type FoodImportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingFoods?: FoodRecord[];
  verifiedBy?: string;
};

export default function FoodImportDialog({
  open,
  onOpenChange,
  existingFoods = [],
  verifiedBy,
}: FoodImportDialogProps) {
  const queryClient = useQueryClient();
  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<ReturnType<typeof buildImportPreview> | null>(
    null,
  );
  const [meta, setMeta] = useState(DEFAULT_META);
  const [importing, setImporting] = useState(false);

  function rebuild(text: string, nextMeta = meta) {
    setPreview(
      buildImportPreview(text, existingFoods, { ...nextMeta, verifiedBy }),
    );
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/\.(csv|txt)$/i.test(file.name)) {
      toast.error("Use a CSV file (export your spreadsheet as CSV).");
      return;
    }
    const text = await file.text();
    setFileName(file.name);
    setRawText(text);
    rebuild(text);
  }

  function updateMeta(patch: Partial<ImportMeta>) {
    const next = { ...meta, ...patch };
    setMeta(next);
    if (rawText) rebuild(rawText, next);
  }

  async function commit() {
    const ready = (preview?.rows ?? []).filter(
      (row) => !row.errors.length && !row.duplicateOf,
    );
    if (!ready.length) {
      toast.error("No rows are ready to import.");
      return;
    }

    setImporting(true);
    try {
      for (let i = 0; i < ready.length; i += 100) {
        await api.entities.FoodItem.bulkCreate(
          ready.slice(i, i + 100).map((row) => row.record),
        );
      }
      await api.entities.AuditLog.create({
        actor_email: verifiedBy ?? "administrator",
        actor_role: "admin",
        action: "Food dataset import",
        target_type: "FoodItem",
        target_label: `${ready.length} foods`,
        details: `File ${fileName || "unnamed"}; edition ${meta.edition || "not stated"}; version ${meta.version || "not stated"}; provenance ${meta.provenance}; source ${meta.source || "not stated"}`,
      });
      queryClient.invalidateQueries({ queryKey: ["foods"] });
      toast.success(`${ready.length} foods imported`);
      setRawText("");
      setFileName("");
      setPreview(null);
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "The import did not finish",
      );
    } finally {
      setImporting(false);
    }
  }

  function downloadTemplate() {
    const blob = new Blob([`${CSV_TEMPLATE_HEADERS}\n`], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "nutricare-food-import-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  const summary = preview ? importSummary(preview.rows) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94vh] max-w-3xl overflow-y-auto scrollbar-slim">
        <DialogHeader>
          <DialogTitle>Import an authorised food dataset</DialogTitle>
          <DialogDescription>
            Import only a file you are permitted to use. Attribute every record to
            its source; the MAFOODS table and its borrowed values stay the property
            of their publishers.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11.5px] leading-relaxed text-amber-900">
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5" /> Check the licence first
            </p>
            <p className="mt-1">
              A public table is not automatically redistributable. Confirm the reuse
              terms or obtain permission from the rights holder before bulk importing,
              then keep the edition, version and citation on every record.
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <Label className="text-[11px] text-muted-foreground">
                Dataset edition
              </Label>
              <Input
                className="mt-1 h-9 rounded-lg"
                value={meta.edition}
                onChange={(event) => updateMeta({ edition: event.target.value })}
              />
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground">
                Version or revision date
              </Label>
              <Input
                className="mt-1 h-9 rounded-lg"
                value={meta.version}
                onChange={(event) => updateMeta({ version: event.target.value })}
                placeholder="e.g. 2019-06"
              />
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground">Source name</Label>
              <Input
                className="mt-1 h-9 rounded-lg"
                value={meta.source}
                onChange={(event) => updateMeta({ source: event.target.value })}
              />
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground">Source link</Label>
              <Input
                className="mt-1 h-9 rounded-lg"
                value={meta.source_url}
                onChange={(event) => updateMeta({ source_url: event.target.value })}
              />
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground">Provenance</Label>
              <Select
                value={meta.provenance}
                onValueChange={(value) => updateMeta({ provenance: value })}
              >
                <SelectTrigger className="mt-1 h-9 rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROVENANCE.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground">
                Mark rows verified
              </Label>
              <Select
                value={meta.markVerified ? "yes" : "no"}
                onValueChange={(value) =>
                  updateMeta({ markVerified: value === "yes" })
                }
              >
                <SelectTrigger className="mt-1 h-9 rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="yes">Yes, this file has been checked</SelectItem>
                  <SelectItem value="no">No, keep unverified</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 text-[12px] font-medium">
              <FileUp className="h-3.5 w-3.5" />
              {fileName || "Choose a CSV file"}
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={handleFile}
              />
            </label>
            <Button type="button" size="sm" variant="ghost" onClick={downloadTemplate}>
              <Download className="h-3.5 w-3.5" /> Template
            </Button>
          </div>

          {preview?.error ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-[12px] text-rose-800">
              {preview.error}
            </p>
          ) : null}

          {summary && !preview?.error ? (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2 text-[11.5px]">
                <span className="rounded-full bg-emerald-50 px-2 py-1 font-semibold text-emerald-800">
                  {summary.ready} ready
                </span>
                <span className="rounded-full bg-amber-50 px-2 py-1 font-semibold text-amber-800">
                  {summary.duplicates} duplicates skipped
                </span>
                <span className="rounded-full bg-rose-50 px-2 py-1 font-semibold text-rose-800">
                  {summary.errors} with errors
                </span>
                <span className="rounded-full bg-muted px-2 py-1 text-muted-foreground">
                  {summary.total} rows in file
                </span>
              </div>
              {preview?.unmapped.length ? (
                <p className="text-[11px] text-muted-foreground">
                  Ignored columns:{" "}
                  {preview.unmapped
                    .map((item) => `${item.header} (${item.reason})`)
                    .join(", ")}
                </p>
              ) : null}
              <div className="max-h-72 overflow-auto rounded-xl border border-border/70 scrollbar-slim">
                <table className="w-full min-w-[620px] text-left text-[11.5px]">
                  <thead className="sticky top-0 bg-muted">
                    <tr>
                      <th className="px-2 py-1.5">Line</th>
                      <th className="px-2 py-1.5">Food</th>
                      <th className="px-2 py-1.5">Code</th>
                      <th className="px-2 py-1.5">Group</th>
                      <th className="px-2 py-1.5 text-right">Energy</th>
                      <th className="px-2 py-1.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview?.rows.map((row) => (
                      <tr
                        key={row.line}
                        className="border-t border-border/60 align-top"
                      >
                        <td className="px-2 py-1.5 text-muted-foreground">
                          {row.line}
                        </td>
                        <td className="px-2 py-1.5">
                          <span className="font-medium">
                            {row.record.name || "—"}
                          </span>
                          {row.warnings.length ? (
                            <span className="block text-[10.5px] text-amber-700">
                              {row.warnings[0]}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-2 py-1.5">
                          {row.record.food_code ?? "—"}
                        </td>
                        <td className="px-2 py-1.5">{row.record.food_group}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          {fmtNutrient(row.record.energy_kcal, "kcal", 0)}
                        </td>
                        <td className="px-2 py-1.5">
                          {row.errors.length ? (
                            <span className="text-rose-700">{row.errors[0]}</span>
                          ) : row.duplicateOf ? (
                            <span className="text-amber-700">
                              Skipped: {row.duplicateReason}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" /> Ready
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Blank cells stay blank, trace and limit values are left blank, and
                unreadable numbers are reported rather than guessed.
              </p>
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={commit}
            disabled={importing || !summary?.ready}
          >
            {importing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Importing…
              </>
            ) : (
              `Import ${summary?.ready ?? 0} foods`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
