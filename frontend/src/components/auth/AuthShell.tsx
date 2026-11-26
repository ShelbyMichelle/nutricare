"use client";

import type { ReactNode } from "react";

type AuthShellProps = {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
};

/**
 * Full-screen card shared by the auth pages (port of AuthLayout.jsx).
 * Sets its own color tokens so it stays readable under any theme.
 * Footer sits outside the card, matching the original AuthLayout.
 */
export function AuthShell({
  icon,
  title,
  subtitle,
  children,
  footer,
}: AuthShellProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-8 text-foreground">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary">
            {icon}
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-2 text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>

        <div className="rounded-2xl border border-border bg-card p-8 text-card-foreground shadow-sm">
          {children}
        </div>

        {footer ? (
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {footer}
          </p>
        ) : null}
      </div>
    </main>
  );
}

/** Alias matching the source `AuthLayout` naming. */
export const AuthLayout = AuthShell;

export function AuthDivider() {
  return (
    <div className="relative mb-6">
      <div className="absolute inset-0 flex items-center">
        <div className="w-full border-t border-border" />
      </div>
      <div className="relative flex justify-center text-xs uppercase">
        <span className="bg-card px-3 text-muted-foreground">or</span>
      </div>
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
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label
          htmlFor={id}
          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
        >
          {label}
        </label>
        {trailing}
      </div>
      <div className="relative">
        {icon}
        <input
          id={id}
          type={type}
          autoComplete={autoComplete}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="flex h-12 w-full rounded-md border border-input bg-transparent py-1 pl-10 pr-3 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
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
      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
    >
      {isBusy ? busyLabel : children}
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
