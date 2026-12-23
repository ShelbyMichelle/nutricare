import Image from "next/image";
import Link from "next/link";
import { IMAGES, imageSrc } from "@/oc/lib/images";
import { Card } from "@/oc/components/ui/card";
import { ButtonLink } from "@/oc/components/ui/button";
import { Icon } from "@/oc/components/ui/icon";
import { HOME_CATEGORIES, greeting } from "@/oc/features/home/categories";

/** Home page body (shared by the signed-in Home page and the preview build). Removed modules are never linked. */
export function HomeContent({ firstName, clinical }: { firstName: string; clinical: boolean }) {
  const categories = HOME_CATEGORIES.filter((c) => c.audience === "all" || clinical).filter((c) => !(c.key === "mine" && clinical));

  return (
    <div className="flex flex-col gap-8">
      <section className="grid overflow-hidden rounded-xl bg-brand-950 text-white shadow-e2 md:grid-cols-[1fr_minmax(0,40%)]">
        <div className="px-6 py-8 sm:px-8">
        <p className="text-sm text-white/75">
          {greeting()}
          {firstName ? `, ${firstName}` : ""}
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">Welcome to OfficialCare</h1>
        <p className="mt-2 max-w-2xl text-white/80">
          Assess, diagnose, intervene and monitor: nutrition care for professionals, students, patients and clinics.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {clinical ? (
            <ButtonLink href="/assessment/adult" variant="secondary">
              <Icon name="adult" /> Start an adult assessment
            </ButtonLink>
          ) : (
            <ButtonLink href="/education" variant="secondary">
              <Icon name="book" /> Explore nutrition topics
            </ButtonLink>
          )}
        </div>
        </div>
        <div className="relative order-first h-40 md:order-none md:h-auto">
          <Image src={imageSrc("fruits-vegetables")} alt={IMAGES["fruits-vegetables"].alt} fill sizes="(min-width: 768px) 40vw, 100vw" className="object-cover" priority />
        </div>
      </section>

      <section aria-labelledby="cats" className="flex flex-col gap-3">
        <h2 id="cats" className="font-serif text-xl font-semibold">
          What would you like to do?
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <Card key={c.key} className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-brand-900">
                  <Icon name={c.icon} />
                </span>
                <h3 className="font-serif text-lg font-semibold">{c.title}</h3>
              </div>
              <p className="text-sm text-ink-2">{c.description}</p>
              <ul className="mt-auto flex flex-col gap-1">
                {c.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-sunken">
                      <span>{l.label}</span>
                      <Icon name="arrow" size={16} className="text-ink-3" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="flex items-start gap-4">
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-brand-100 text-brand-900">
            <Icon name="play" />
          </span>
          <div>
            <h3 className="font-serif text-lg font-semibold">Learning Centre</h3>
            <p className="mt-1 text-sm text-ink-2">Step-by-step guides to using every part of OfficialCare.</p>
            <Link href="/learn" className="mt-2 inline-block text-sm font-medium text-brand-800 hover:underline">
              Open the Learning Centre
            </Link>
          </div>
        </Card>
        <Card className="flex items-start gap-4">
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-brand-100 text-brand-900">
            <Icon name="info" />
          </span>
          <div>
            <h3 className="font-serif text-lg font-semibold">About the clinical content</h3>
            <p className="mt-1 text-sm text-ink-2">
              Every result is decision support for qualified professionals and needs clinical review. OfficialCare keeps no
              patient records: what you enter stays on this screen and is cleared when you reset or leave.{" "}
              <Link className="font-medium text-brand-700 underline" href="/about">About OfficialCare and its founder</Link>
            </p>
          </div>
        </Card>
      </section>
    </div>
  );
}
