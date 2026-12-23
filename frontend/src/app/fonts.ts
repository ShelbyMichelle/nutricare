import localFont from "next/font/local";

/** Inter (SIL Open Font License 1.1), self-hosted. */
export const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  display: "swap",
  weight: "100 900",
});

/** Fraunces (SIL Open Font License 1.1), self-hosted, used for headings. */
export const fraunces = localFont({
  src: "./fonts/fraunces-latin.woff2",
  variable: "--font-fraunces",
  display: "swap",
  weight: "100 900",
});
