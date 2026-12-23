import type { ImgHTMLAttributes } from "react";

declare const __PREVIEW_ASSETS__: Record<string, string>;

type Props = ImgHTMLAttributes<HTMLImageElement> & { src: string; alt: string; priority?: boolean; fill?: boolean };

/** Preview stand-in for next/image: images are embedded in the page; `fill` covers the parent as in Next. */
export default function Image({ src, alt, priority, fill, style, ...rest }: Props) {
  void priority;
  const fillStyle = fill ? { position: "absolute" as const, inset: 0, width: "100%", height: "100%" } : undefined;
  // eslint-disable-next-line @next/next/no-img-element -- preview build has no image optimiser
  return <img src={__PREVIEW_ASSETS__[src] ?? src} alt={alt} style={{ ...fillStyle, ...style }} {...rest} />;
}
