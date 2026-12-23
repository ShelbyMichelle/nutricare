import type { ButtonHTMLAttributes } from "react";
import Link from "next/link";
import { cn } from "@/oc/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

const base =
  "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:shadow-focus disabled:cursor-not-allowed disabled:opacity-55 min-h-11";
const variants: Record<Variant, string> = {
  primary: "bg-brand-900 text-white hover:bg-brand-800",
  secondary: "border border-line-strong bg-white text-ink hover:bg-sunken",
  ghost: "text-brand-800 hover:bg-brand-50",
  danger: "bg-danger text-white hover:brightness-95",
};
const sizes: Record<Size, string> = { sm: "px-3 py-1.5 text-sm min-h-9", md: "px-4 py-2.5 text-[15px]" };

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string): string {
  return cn(base, variants[variant], sizes[size], extra);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant = "primary", size = "md", className, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, size, className)} {...rest} />;
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}
