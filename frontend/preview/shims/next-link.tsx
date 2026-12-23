import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from "react";
import { navigate } from "./router";

/** Preview stand-in for next/link: internal paths go through the in-memory router. */
export default function Link({ href, children, prefetch, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean; children?: ReactNode }) {
  void prefetch;
  if (!href.startsWith("/")) return <a href={href} onClick={onClick} {...rest}>{children}</a>;
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    navigate(href);
  };
  return <a href={`#${href.slice(1).split("?")[0]?.replace(/\//g, "-") || "home"}`} onClick={go} {...rest}>{children}</a>;
}
