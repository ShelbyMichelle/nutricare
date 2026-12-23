import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Offline · OfficialCare" };

/** Shown when a page has not been saved on this device yet and there is no network. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 bg-canvas px-6 text-center">
      <h1 className="font-serif text-2xl font-semibold text-ink">You are offline</h1>
      <p className="text-sm text-ink-2">
        This page has not been saved on this device yet. The assessments, growth, foods, meal plan, labs, hub and education pages work
        offline once you have opened them with a connection.
      </p>
      <Link href="/" className="rounded-md bg-brand-800 px-4 py-2 text-sm font-medium text-white">Go to Home</Link>
    </main>
  );
}
