import Link from "next/link";
import { HelpContact } from "@/oc/components/help-contact";
import { Icon } from "@/oc/components/ui/icon";
import { asset } from "@/oc/lib/asset";
import { ABOUT_INTRO, FOUNDER } from "@/oc/features/about/founder";

/** About OfficialCare with the founder profile, as in the original app's About section. */
export function AboutContent() {
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="about-h" className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">About OfficialCare</p>
        <h2 id="about-h" className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl">
          A Malawian-founded nutrition care platform
        </h2>
        <p className="mt-2 text-ink-2">{ABOUT_INTRO}</p>
      </section>

      <article aria-labelledby="founder-name" className="grid overflow-hidden rounded-xl border border-line bg-white shadow-e1 md:grid-cols-[minmax(0,300px)_1fr]">
        <figure className="m-0 bg-sunken">
          {/* eslint-disable-next-line @next/next/no-img-element -- the owner's portrait is served as supplied (resize only, no re-encoding) */}
          <img
            src={asset(`${FOUNDER.photo}800.webp`)}
            srcSet={[480, 800, 1200].map((w) => `${asset(`${FOUNDER.photo}${w}.webp`)} ${w}w`).join(", ")}
            sizes="(min-width: 768px) 300px, 100vw"
            width={800}
            height={1000}
            alt="Portrait of Apatsa Kabondo, Founder of OfficialCare"
            className="h-full w-full object-cover"
            loading="lazy"
            decoding="async"
          />
        </figure>
        <div className="flex flex-col gap-4 p-5 sm:p-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Founder profile</p>
            <h3 id="founder-name" className="mt-1 font-serif text-2xl font-semibold text-ink">{FOUNDER.name}</h3>
            <p className="text-ink-2">{FOUNDER.role}</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            <li className="flex items-start gap-3 rounded-lg bg-brand-50 p-3">
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-brand-100 text-brand-900"><Icon name="cap" /></span>
              <span><small className="block text-xs text-ink-3">Academic background</small><b className="text-sm">{FOUNDER.academic}</b></span>
            </li>
            <li className="flex items-start gap-3 rounded-lg bg-brand-50 p-3">
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-brand-100 text-brand-900"><Icon name="pin" /></span>
              <span><small className="block text-xs text-ink-3">Product identity</small><b className="text-sm">{FOUNDER.identity}</b></span>
            </li>
          </ul>
          <div>
            <h4 className="font-semibold text-ink">Biography</h4>
            {FOUNDER.bio.map((p) => <p key={p} className="mt-2 text-ink-2">{p}</p>)}
          </div>
          <blockquote className="m-0 rounded-lg border-l-4 border-brand-500 bg-brand-50 p-4">
            <h4 className="font-semibold text-ink">His Vision</h4>
            <p className="mt-1 font-serif text-lg text-brand-900">“{FOUNDER.vision}”</p>
          </blockquote>
        </div>
      </article>

      <section className="max-w-3xl rounded-xl border border-line bg-white p-5 text-sm text-ink-2 shadow-e1">
        <h3 className="font-serif text-lg font-semibold text-ink">About the clinical content</h3>
        <p className="mt-1">
          Every result is decision support for qualified professionals and needs clinical review. OfficialCare keeps no patient
          records: what you enter stays on your screen and is cleared when you reset or leave.
        </p>
        <p className="mt-3"><HelpContact /> Read how we protect your information in our <Link href="/privacy" className="font-semibold text-brand-800 underline">privacy policy</Link>.</p>
      </section>
    </div>
  );
}
