import { cn } from "@/lib/utils";

type ImageProps = {
  src: string;
  alt: string;
  className?: string;
  fittingType?: "fill" | "contain" | "cover";
};

export function Image({
  src,
  alt,
  className,
  fittingType = "cover",
}: ImageProps) {
  const objectFit =
    fittingType === "fill"
      ? "object-cover"
      : fittingType === "contain"
        ? "object-contain"
        : "object-cover";

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={cn(objectFit, className)} />
  );
}
