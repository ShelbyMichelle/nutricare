"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, ArrowRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { asArray } from "@/hooks/usePatientRecords";
import {
  getEducationForConditions,
  getModule,
  getModulesForConditions,
} from "@/lib/clinical-modules";
import { api } from "@/lib/entities";

type EducationArticle = {
  id: string;
  title?: string;
  summary?: string | null;
  body?: string | null;
  condition?: string | null;
  category?: string | null;
  status?: string | null;
  references?: string | null;
};

function articleMatchesConditions(
  article: EducationArticle,
  conditionKeys: string[],
) {
  const haystack = `${article.condition ?? ""} ${article.category ?? ""} ${article.title ?? ""}`.toLowerCase();
  return conditionKeys.some((key) => {
    const moduleName = getModule(key)?.name?.toLowerCase() ?? "";
    return (
      haystack.includes(key.toLowerCase()) ||
      (moduleName && haystack.includes(moduleName.split(" ")[0]!))
    );
  });
}

type ConditionEducationPanelProps = {
  conditions?: string[] | null;
};

export default function ConditionEducationPanel({
  conditions,
}: ConditionEducationPanelProps) {
  const modules = getModulesForConditions(conditions);
  const topics = getEducationForConditions(conditions);
  const [activeId, setActiveId] = useState<string | null>(null);

  const contentQuery = useQuery({
    queryKey: ["education", "patient-condition"],
    enabled: modules.length > 0,
    queryFn: async () =>
      asArray(
        await api.entities.EducationalContent.list("-created_date"),
      ) as EducationArticle[],
  });

  const conditionKeys = modules.map((m) => m.key);
  const nonSportsKeys = conditionKeys.filter((key) => key !== "sports");
  const sportsSelected = conditionKeys.includes("sports");

  const articles = useMemo(() => {
    const published = (contentQuery.data ?? []).filter(
      (item) => item.status === "published",
    );
    if (!conditionKeys.length) return [];
    // Prefer non-sports clinical material when clinical conditions are present.
    const clinical = nonSportsKeys.length
      ? published.filter((item) =>
          articleMatchesConditions(item, nonSportsKeys),
        )
      : [];
    if (clinical.length) return clinical.slice(0, 6);
    if (sportsSelected) {
      return published
        .filter((item) => articleMatchesConditions(item, ["sports"]))
        .slice(0, 6);
    }
    return [];
  }, [contentQuery.data, conditionKeys, nonSportsKeys, sportsSelected]);

  if (!modules.length) return null;

  const active = articles.find((item) => item.id === activeId) ?? null;
  const moduleLabels = modules.map((m) => m.name).join(", ");

  return (
    <section className="surface space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="label-xs">Patient education</p>
          <h2 className="mt-0.5 text-[15px] font-semibold">
            Material for {moduleLabels}
          </h2>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Education is filtered to the condition(s) on this record.
            {sportsSelected
              ? " Sports nutrition articles stay available under sports; clinical conditions show their own material."
              : null}
          </p>
        </div>
        <Link
          href={`/education?condition=${encodeURIComponent(nonSportsKeys[0] ?? conditionKeys[0] ?? "")}`}
          className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline"
        >
          Open library <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {topics.length ? (
        <div className="flex flex-wrap gap-1.5">
          {topics.map((topic) => (
            <span
              key={topic}
              className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground"
            >
              {topic}
            </span>
          ))}
        </div>
      ) : null}

      {articles.length ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {articles.map((article) => (
            <li key={article.id}>
              <button
                type="button"
                onClick={() => setActiveId(article.id)}
                className="flex w-full items-start gap-2 rounded-xl border border-border bg-card px-3 py-2.5 text-left transition hover:bg-accent/50"
              >
                <BookOpenCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  <span className="block text-[13px] font-semibold">
                    {article.title}
                  </span>
                  {article.summary ? (
                    <span className="mt-0.5 block text-[11.5px] text-muted-foreground">
                      {article.summary}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-muted/50 px-3 py-2 text-[12px] text-muted-foreground">
          Topic prompts are ready above. Published library articles for these
          conditions will appear here once available.
        </p>
      )}

      <Dialog
        open={!!active}
        onOpenChange={(open) => {
          if (!open) setActiveId(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{active?.title}</DialogTitle>
            <DialogDescription>
              {active?.category ?? "Patient education"}
            </DialogDescription>
          </DialogHeader>
          {active?.summary ? (
            <p className="text-[13px] text-muted-foreground">{active.summary}</p>
          ) : null}
          <div className="whitespace-pre-wrap text-[13.5px] leading-relaxed">
            {active?.body}
          </div>
          {active?.references ? (
            <p className="border-t border-border pt-3 text-[11.5px] text-muted-foreground">
              References: {active.references}
            </p>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}
