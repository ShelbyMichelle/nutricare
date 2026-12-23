import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PrivacyContent } from "@/oc/features/privacy/policy";

export const metadata: Metadata = { title: "Privacy policy · OfficialCare", description: "How OfficialCare handles your information under the Malawi Data Protection Act, 2024." };

/** Public privacy policy: readable without an account. */
export default function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="bg-brand-950 px-5 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link href="/login" aria-label="OfficialCare sign in">
            <Image src="/brand/officialcare-logo-dark-bg@2x.webp" alt="OfficialCare" width={360} height={109} className="h-10 w-auto" priority />
          </Link>
          <Link href="/" className="rounded-md bg-white px-4 py-2 text-sm font-medium text-brand-900">Open OfficialCare</Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-5 py-8">
        <h1 className="mb-6 font-serif text-3xl font-semibold text-ink">Privacy policy</h1>
        <PrivacyContent />
      </main>
    </div>
  );
}
