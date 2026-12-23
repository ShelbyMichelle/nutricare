"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ReportRow({
  label,
  value,
}: {
  label: string;
  value?: ReactNode;
}) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <div className="flex gap-2 border-b border-border/60 py-1.5 text-[12px]">
      <span className="w-44 shrink-0 font-medium text-muted-foreground">
        {label}
      </span>
      <span className="flex-1 whitespace-pre-line">{value}</span>
    </div>
  );
}

export function ReportSection({
  title,
  pageBreak = false,
  children,
}: {
  title: string;
  pageBreak?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={cn("mt-5", pageBreak && "print:break-before-page")}
    >
      <h2 className="text-[13px] font-semibold uppercase tracking-wide text-primary">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function ReportEmpty({ message }: { message: string }) {
  return (
    <p className="py-2 text-[12px] text-muted-foreground">{message}</p>
  );
}

type PrintReportShellProps = {
  title: string;
  subtitle?: string;
  identityLines?: string[];
  backHref?: string;
  backLabel?: string;
  disclaimer?: ReactNode;
  toolbarExtra?: ReactNode;
  children: ReactNode;
};

const DEFAULT_DISCLAIMER = (
  <>
    <p>
      Values are recorded by the treating professional or the account holder.
      Formulas used are listed in the OfficialCare formula library with their
      published references. OfficialCare does not prescribe intravenous fluids,
      enteral or parenteral nutrition, medicines or treatment.
    </p>
    <p className="mt-1">OfficialCare · Developed by Apatsa Kabondo</p>
  </>
);

/** Shared screen toolbar + printable article chrome for report pack views. */
export default function PrintReportShell({
  title,
  subtitle = "Clinical decision support summary · not a medical prescription",
  identityLines = [],
  backHref,
  backLabel = "Back",
  disclaimer = DEFAULT_DISCLAIMER,
  toolbarExtra,
  children,
}: PrintReportShellProps) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          {backHref ? (
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> {backLabel}
            </Link>
          ) : null}
          <p className="text-[12px] text-muted-foreground">
            Use your browser&apos;s print dialog and choose “Save as PDF”.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {toolbarExtra}
          <Button
            type="button"
            onClick={() => window.print()}
            className="gap-2 rounded-xl"
          >
            <Printer className="h-4 w-4" /> Print / Save as PDF
          </Button>
        </div>
      </div>

      <article className="surface p-6 print:border-0 print:shadow-none">
        <header className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="font-display text-[24px] font-semibold text-primary">
              {title}
            </h1>
            <p className="text-[11.5px] text-muted-foreground">{subtitle}</p>
          </div>
          <div className="text-right text-[11px] text-muted-foreground">
            <p>Generated {fmtDate(new Date().toISOString())}</p>
            {identityLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </header>

        {children}

        <footer className="mt-6 border-t border-border pt-3 text-[10.5px] leading-relaxed text-muted-foreground">
          {disclaimer}
        </footer>
      </article>
    </div>
  );
}
