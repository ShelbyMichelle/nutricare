"use client";

import { useState, type ReactNode } from "react";

const PATHS: Record<string, ReactNode> = {
  mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></>,
  lock: <><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  user: <><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeoff: <><path d="M3 3l18 18" /><path d="M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.3 6.9A16.4 16.4 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.1-1" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
  back: <path d="M15 5l-7 7 7 7" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><circle cx="12" cy="7.8" r=".6" fill="currentColor" /></>,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5" /><circle cx="12" cy="16.4" r=".6" fill="currentColor" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  shield: <><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Z" /><path d="m8.8 12.2 2.2 2.2 4.3-4.3" /></>,
  chart: <><path d="M4 20V4M4 20h16" /><path d="m7.5 15 3.5-4 3 2.5 5-6" /></>,
  leaf: <><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z" /><path d="M5 19 13 11" /></>,
  caps: <><path d="M12 4 4 12h4v4h8v-4h4L12 4Z" /><path d="M8 20h8" /></>,
};

export function AuIcon({ name, className = "" }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={`au-i ${className}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name]}
    </svg>
  );
}

const STR = ["", "Weak", "Fair", "Good", "Strong"];
function strength(p: string) {
  if (!p) return 0;
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  if (/^(.)\1+$/.test(p) || /^(password|12345678|qwerty)/i.test(p)) s = 0;
  return Math.max(1, Math.min(4, s));
}

interface FieldProps {
  id: string;
  label: string;
  icon: "mail" | "lock" | "user";
  type?: "text" | "email" | "password";
  autoComplete?: string;
  hint?: string;
  error?: string;
  aside?: ReactNode;
  meter?: boolean;
  enterKeyHint?: "next" | "go" | "send";
}

/** A labelled input in the OfficialCare account-screen style: leading icon, show/hide password, Caps Lock notice, strength meter. */
export function AuField({ id, label, icon, type = "text", autoComplete, hint, error, aside, meter, enterKeyHint = "next" }: FieldProps) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [strong, setStrong] = useState(0);
  const isPw = type === "password";
  const lab = <label htmlFor={id} className="au-lab">{label}</label>;
  const ck = (e: React.KeyboardEvent) => setCaps(!!e.getModifierState?.("CapsLock"));
  return (
    <div className={`au-f${error ? " bad" : ""}`}>
      {aside ? <div className="au-labrow">{lab}{aside}</div> : lab}
      <div className={`au-ctl${isPw ? " has-eye" : ""}`}>
        <AuIcon name={icon} className="au-lead" />
        <input
          id={id}
          name={id}
          type={isPw && show ? "text" : type}
          className="au-in"
          autoComplete={autoComplete}
          autoCapitalize={id === "name" ? "words" : "none"}
          spellCheck={false}
          enterKeyHint={enterKeyHint}
          maxLength={isPw ? 128 : 254}
          required
          aria-invalid={!!error}
          aria-describedby={[hint ? `${id}_h` : "", `${id}_e`].filter(Boolean).join(" ")}
          onKeyUp={isPw ? ck : undefined}
          onKeyDown={isPw ? ck : undefined}
          onBlur={isPw ? () => setCaps(false) : undefined}
          onInput={meter ? (e) => setStrong(strength(e.currentTarget.value)) : undefined}
        />
        {isPw ? (
          <button type="button" className="au-eye" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} aria-controls={id} onClick={() => setShow((v) => !v)}>
            <AuIcon name={show ? "eyeoff" : "eye"} />
          </button>
        ) : null}
      </div>
      {hint ? <p id={`${id}_h`} className="au-hint">{hint}</p> : null}
      {meter ? (
        <div className="au-str">
          <div className="au-meter" aria-hidden="true" data-s={strong}><span /><span /><span /><span /></div>
          <span className="au-mlab" aria-live="polite">{strong ? `Password strength: ${STR[strong]}` : ""}</span>
        </div>
      ) : null}
      {caps ? <p className="au-caps"><AuIcon name="caps" />Caps Lock is on</p> : null}
      <p id={`${id}_e`} className="au-err" role="alert" aria-live="polite">{error ? <><AuIcon name="alert" /><span>{error}</span></> : null}</p>
    </div>
  );
}

export function AuSubmit({ pending, label, busy }: { pending: boolean; label: string; busy: string }) {
  return (
    <button type="submit" className={`au-btn${pending ? " is-loading" : ""}`} disabled={pending}>
      <span className="au-spin" aria-hidden="true" />
      <span>{pending ? busy : label}</span>
    </button>
  );
}

export function AuNotice({ kind, children }: { kind: "ok" | "bad" | "info"; children: ReactNode }) {
  return (
    <div className="au-slot">
      <div className={`au-notice ${kind}`} role={kind === "ok" ? "status" : "alert"}>
        <AuIcon name={kind === "ok" ? "check" : kind === "info" ? "info" : "alert"} />
        <div><p>{children}</p></div>
      </div>
    </div>
  );
}

export function AuHeading({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="au-fh">
      <h1 className="au-h">{title}</h1>
      {sub ? <p className="au-sub">{sub}</p> : null}
    </div>
  );
}

export function AuSelect({ id, label, options, defaultValue }: { id: string; label: string; options: readonly { value: string; label: string }[]; defaultValue?: string }) {
  return (
    <div className="au-f">
      <label htmlFor={id} className="au-lab">{label}</label>
      <div className="au-ctl">
        <select id={id} name={id} defaultValue={defaultValue} className="au-in" style={{ paddingLeft: 14 }}>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
    </div>
  );
}

export function AuCheck({ id, error, children }: { id: string; error?: string; children: ReactNode }) {
  return (
    <div className={`au-f${error ? " bad" : ""}`}>
      <label htmlFor={id} className="flex items-start gap-3 text-[14px] leading-snug text-[var(--ds-text-2,#5f6d65)]">
        <input id={id} name={id} type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[#1f5a40]" aria-invalid={!!error} aria-describedby={`${id}_e`} />
        <span>{children}</span>
      </label>
      <p id={`${id}_e`} className="au-err" role="alert" aria-live="polite">{error ? <><AuIcon name="alert" /><span>{error}</span></> : null}</p>
    </div>
  );
}
