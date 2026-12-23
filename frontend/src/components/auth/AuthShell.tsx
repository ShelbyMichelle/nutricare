"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { AuIcon } from "@/components/auth/au";
import { HelpContact } from "@/components/help-contact";
import { asset } from "@/lib/asset";
import "@/app/auth.css";

type AuthShellProps = {
  /** Kept for the existing call sites; the OfficialCare screen shows the brand panel instead. */
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
};

/**
 * The OfficialCare account screen: green brand panel beside the form,
 * the same design as the OfficialCare sign-in screens.
 */
export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  // The sign-in screens empty the offline cache, so nothing from the last session stays on a shared device.
  useEffect(() => {
    if (typeof caches !== "undefined") void caches.keys().then((keys) => keys.forEach((k) => void caches.delete(k)));
  }, []);
  return (
    <div className="au au-enter">
      <div className="au-shell">
        <section className="au-brand">
          <div className="au-brandin">
            <Image
              src={asset("/brand/officialcare-logo-dark-bg@2x.webp")}
              alt="OfficialCare"
              width={360}
              height={109}
              priority
              className="au-logo"
            />
            <p className="au-eyebrow">Clinical nutrition care</p>
            <h2 className="au-tag">Better nutrition care, one patient at a time.</h2>
            <p className="au-lede">
              Assessments, growth monitoring and meal plans for clinics, hospitals and health workers in Malawi.
            </p>
            <ul className="au-points">
              <li><AuIcon name="chart" /><span>Growth and assessment tools in one place</span></li>
              <li><AuIcon name="leaf" /><span>Malawian foods and practical meal plans</span></li>
              <li><AuIcon name="shield" /><span>No patient records are kept</span></li>
            </ul>
          </div>
          <p className="au-brandfoot">OfficialCare by Apatsa Kabondo</p>
        </section>
        <main className="au-main">
          <div className="au-card">
            <div className="au-fh">
              <h1 className="au-h">{title}</h1>
              {subtitle ? <p className="au-sub">{subtitle}</p> : null}
            </div>
            {children}
            {footer ? <p className="mt-5 text-center text-[14px] text-[#5f6d65]">{footer}</p> : null}
            <p className="au-legal">
              <HelpContact auth />
              <br />
              Decision support for qualified professionals. Every result needs clinical review.
              <br />
              <Link href="/about-officialcare" className="au-a">About OfficialCare and its founder</Link>
              {" · "}
              <Link href="/privacy" className="au-a">Privacy policy</Link>
              {" · "}
              <Link href="/impact" className="au-a">Our impact</Link>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}

/** Alias matching the source `AuthLayout` naming. */
export const AuthLayout = AuthShell;

export function AuthDivider() {
  return (
    <div className="mb-6 flex items-center gap-3 text-xs uppercase text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      <span>or</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function AuthField({
  id,
  label,
  type,
  icon,
  autoComplete,
  value,
  onChange,
  placeholder,
  trailing,
}: {
  id: string;
  label: string;
  type: "email" | "password";
  icon: ReactNode;
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  trailing?: ReactNode;
}) {
  return (
    <div className="au-f">
      <div className="au-labrow">
        <label htmlFor={id} className="au-lab">
          {label}
        </label>
        {trailing}
      </div>
      <div className="au-ctl">
        {icon}
        <input
          id={id}
          type={type}
          autoComplete={autoComplete}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="au-in"
        />
      </div>
    </div>
  );
}

export function AuthSubmitButton({
  children,
  loading,
  busy,
  busyLabel = "Please wait…",
}: {
  children: ReactNode;
  loading?: boolean;
  busy?: boolean;
  busyLabel?: string;
}) {
  const isBusy = busy ?? loading ?? false;
  return (
    <button
      type="submit"
      disabled={isBusy}
      className={`au-btn${isBusy ? " is-loading" : ""}`}
    >
      <span className="au-spin" aria-hidden="true" />
      <span>{isBusy ? busyLabel : children}</span>
    </button>
  );
}

export function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className="mb-4 rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">
      {message}
    </p>
  );
}
