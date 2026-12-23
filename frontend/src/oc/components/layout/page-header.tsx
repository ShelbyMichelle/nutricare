import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/oc/components/ui/icon";
import { IMAGES, imageSrc, type ImageKey } from "@/oc/lib/images";

export function PageHeader({ eyebrow, title, description, image }: { eyebrow?: string | null; title: string; description?: string; image?: ImageKey }) {
  return (
    <div className="mb-6">
      <Link href="/" className="mb-3 inline-flex print:hidden items-center gap-1.5 text-sm text-ink-2 hover:text-brand-800">
        <Icon name="home" size={16} />
        Home
      </Link>
      {eyebrow ? <div className="text-xs font-semibold uppercase tracking-wide text-brand-700">{eyebrow}</div> : null}
      <h1 className="font-serif text-3xl font-semibold text-ink">{title}</h1>
      {description ? <p className="mt-1 text-ink-2">{description}</p> : null}
      {image ? (
        <div className="relative mt-4 h-32 print:hidden overflow-hidden rounded-xl bg-sunken sm:h-44">
          <Image src={imageSrc(image)} alt={IMAGES[image].alt} fill sizes="(min-width: 1024px) 900px, 100vw" className="object-cover" priority />
        </div>
      ) : null}
    </div>
  );
}
