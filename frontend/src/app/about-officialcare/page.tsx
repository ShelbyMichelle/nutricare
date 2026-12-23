import Image from "next/image";
import Link from "next/link";
import { AboutContent } from "@/oc/features/about/about-content";

export const metadata = { title: "About OfficialCare" };

/** Public About page, open to visitors who have not signed in (linked from the sign-in screens). */
export default function Page() {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="bg-brand-950 px-4 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link href="/login" aria-label="OfficialCare sign in">
            <Image src="/brand/officialcare-logo-dark-bg@2x.webp" alt="OfficialCare" width={144} height={60} className="h-10 w-auto" priority />
          </Link>
          <Link href="/login" className="rounded-md bg-white px-4 py-2 text-sm font-medium text-brand-900">Sign in</Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <AboutContent />
      </main>
    </div>
  );
}
