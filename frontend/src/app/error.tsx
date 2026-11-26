"use client";

import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <DefaultCatchBoundary error={error} reset={reset} />;
}
