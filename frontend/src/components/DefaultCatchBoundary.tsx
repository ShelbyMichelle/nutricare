"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";

type Props = {
  error: Error & { digest?: string };
  reset?: () => void;
};

/** Next.js stand-in for TanStack `defaultErrorComponent`. */
export function DefaultCatchBoundary({ error, reset }: Props) {
  const pathname = usePathname();
  const isRoot = pathname === "/";

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 py-24">
      <div className="text-center">
        <p className="label-xs">Error</p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight">
          Something went wrong
        </h1>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          {error.message || "An unexpected error stopped this page."}
        </p>
      </div>
      <div className="flex gap-2">
        <Button
          variant="outline"
          onClick={() => (reset ? reset() : window.location.reload())}
        >
          Try again
        </Button>
        <Button asChild>
          {isRoot ? (
            <Link href="/">Home</Link>
          ) : (
            <Link
              href="/"
              onClick={(e) => {
                e.preventDefault();
                window.history.back();
              }}
            >
              Go back
            </Link>
          )}
        </Button>
      </div>
    </div>
  );
}
