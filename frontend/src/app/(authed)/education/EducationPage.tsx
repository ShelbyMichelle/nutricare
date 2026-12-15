"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, Info, Search, ShieldCheck } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { CLINICAL_MODULES } from "@/lib/clinical-modules";
import { api } from "@/lib/entities";
import { fmtDate } from "@/lib/format";

type EducationArticle = {
  id: string;
  title?: string;
  summary?: string | null;
  body?: string | null;
  condition?: string | null;
  category?: string | null;
  audience?: string | null;
  status?: string | null;
  references?: string | null;
  reviewed_by?: string | null;
  review_date?: string | null;
  created_date?: string | null;
};

export default function EducationPage() {
  const { role, isAdmin } = useWorkspace();
  const searchParams = useSearchParams();
  const deepLinkId = searchParams.get("id");
  const conditionParam = searchParams.get("condition") ?? "all";
  const [search, setSearch] = useState("");
  const [conditionFilter, setConditionFilter] = useState(conditionParam);
  const [audienceOverride, setAudienceOverride] = useState<string | null>(
    null,
  );
  /** undefined = follow ?id=; null = dialog closed; string = user-opened article */
  const [pickedId, setPickedId] = useState<string | null | undefined>(
    undefined,
  );
  const [seenDeepLink, setSeenDeepLink] = useState(deepLinkId);
  const [seenCondition, setSeenCondition] = useState(conditionParam);
  if (deepLinkId !== seenDeepLink) {
    setSeenDeepLink(deepLinkId);
    setPickedId(undefined);
  }
  if (conditionParam !== seenCondition) {
    setSeenCondition(conditionParam);
    setConditionFilter(conditionParam || "all");
  }
  const audience =
    audienceOverride ?? (role === "patient" ? "patient" : "all");

  const contentQuery = useQuery({
    queryKey: ["education"],
    queryFn: async () =>
      asArray(
        await api.entities.EducationalContent.list("-created_date"),
      ) as EducationArticle[],
  });

  const items = useMemo(() => {
    const term = search.trim().toLowerCase();
    const conditionKey = conditionFilter === "all" ? "" : conditionFilter;
    const moduleName =
      CLINICAL_MODULES.find((m) => m.key === conditionKey)?.name?.toLowerCase() ??
      "";
    return (contentQuery.data ?? []).filter((c) => {
      if (!isAdmin && c.status !== "published") return false;
      const haystack =
        `${c.title ?? ""} ${c.summary ?? ""} ${c.condition ?? ""} ${c.category ?? ""}`.toLowerCase();
      const matchTerm =
        !term ||
        c.title?.toLowerCase().includes(term) ||
        c.summary?.toLowerCase().includes(term) ||
        c.condition?.toLowerCase().includes(term);
      const matchAudience =
        audience === "all" ||
        c.audience === audience ||
        c.audience === "all";
      const matchCondition =
        !conditionKey ||
        haystack.includes(conditionKey) ||
        (moduleName
          ? haystack.includes(moduleName.split(" ")[0]!)
          : false);
      return matchTerm && matchAudience && matchCondition;
    });
  }, [contentQuery.data, search, audience, isAdmin, conditionFilter]);

  const activeId = pickedId === undefined ? deepLinkId : pickedId;
  const active = useMemo(() => {
    if (!activeId) return null;
    const found = (contentQuery.data ?? []).find((c) => c.id === activeId);
    if (!found) return null;
    if (!isAdmin && found.status !== "published") return null;
    return found;
  }, [activeId, contentQuery.data, isAdmin]);

  return (
    <div className="space-y-5">
      <header>
        <p className="label-xs">Knowledge base</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight sm:text-[30px]">
          Education library
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {role === "patient"
            ? "Reviewed articles about food and health for your care. Educational information is not a diagnosis and does not replace advice from your own health team."
            : "Reviewed articles you can use in counselling sessions and share with patients. Educational information is not a diagnosis and does not replace individual advice."}
        </p>
      </header>

      <div className="surface flex flex-col gap-2.5 p-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search topics, conditions or titles"
            className="h-10 rounded-xl pl-9"
            aria-label="Search education"
          />
        </div>
        <Select
          value={conditionFilter}
          onValueChange={(v) => setConditionFilter(v ?? "all")}
        >
          <SelectTrigger className="h-10 rounded-xl sm:w-[200px]">
            <SelectValue placeholder="Condition" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All conditions</SelectItem>
            {CLINICAL_MODULES.map((module) => (
              <SelectItem key={module.key} value={module.key}>
                {module.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={audience}
          onValueChange={(v) => setAudienceOverride(v ?? "all")}
        >
          <SelectTrigger className="h-10 rounded-xl sm:w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Everyone</SelectItem>
            <SelectItem value="patient">For patients</SelectItem>
            <SelectItem value="student">For students</SelectItem>
            <SelectItem value="professional">For professionals</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {items.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setPickedId(c.id)}
            className="surface flex flex-col p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/25"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                {c.category ?? "General"}
              </span>
              {c.status === "draft" && (
                <span className="text-[10px] font-semibold uppercase text-amber-700">
                  Draft
                </span>
              )}
            </div>
            <h2 className="mt-2 text-[14.5px] font-semibold leading-snug">
              {c.title}
            </h2>
            <p className="mt-1 line-clamp-3 text-[12px] leading-relaxed text-muted-foreground">
              {c.summary || c.body?.slice(0, 130)}
            </p>
            <p className="mt-3 flex items-center gap-1 border-t border-border/60 pt-2 text-[10.5px] text-muted-foreground">
              <ShieldCheck className="h-3 w-3" />{" "}
              {c.reviewed_by
                ? `Reviewed by ${c.reviewed_by}`
                : "Reviewer not recorded"}{" "}
              · {fmtDate(c.review_date ?? c.created_date)}
            </p>
          </button>
        ))}
        {items.length === 0 && (
          <div className="surface col-span-full flex flex-col items-center px-6 py-12 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-primary">
              <BookOpenCheck className="h-5 w-5" />
            </span>
            <h2 className="mt-3 text-lg font-semibold">No articles yet</h2>
            <p className="mt-1 max-w-sm text-[13px] text-muted-foreground">
              {role === "admin"
                ? "Add reviewed articles from the Administration area so both professionals and patients have content to use."
                : "Reviewed education articles will appear here once an administrator publishes them."}
            </p>
          </div>
        )}
      </div>

      <Dialog
        open={!!active}
        onOpenChange={(v) => {
          if (!v) setPickedId(null);
        }}
      >
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto scrollbar-slim">
          {active && (
            <>
              <DialogHeader>
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {active.category} · {active.audience}
                </span>
                <DialogTitle className="text-left">{active.title}</DialogTitle>
                <DialogDescription className="text-left">
                  {active.summary}
                </DialogDescription>
              </DialogHeader>
              <div className="whitespace-pre-line text-[13px] leading-relaxed text-foreground">
                {active.body}
              </div>
              {active.references && (
                <div className="rounded-xl bg-muted/60 p-3 text-[11.5px] text-muted-foreground">
                  <p className="font-semibold text-foreground">References</p>
                  <p className="mt-0.5 whitespace-pre-line">
                    {active.references}
                  </p>
                </div>
              )}
              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Educational information only. It is not a diagnosis and does not
                replace advice from your own health team.
              </p>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
