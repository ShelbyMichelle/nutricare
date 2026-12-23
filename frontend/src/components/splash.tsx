"use client";

import { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/asset";

/**
 * Opening logo splash from the original app: the owner's 1.2 s logo video,
 * played once per page load, then faded into the app. It tries with sound
 * (as the owner asked) and falls back to muted when the browser blocks it.
 * Skipped for people who ask for reduced motion. Stores nothing.
 */
export function Splash() {
  const [phase, setPhase] = useState<"show" | "fade" | "gone">("show");
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    // Reduced motion: the overlay is hidden by CSS (motion-reduce:hidden) and the video never plays.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const v = video.current;
    const finish = () => setPhase((p) => (p === "show" ? "fade" : p));
    // Never hold the app back: hide after 3 s even if the video stalls.
    const fallback = setTimeout(finish, 3000);
    if (v) {
      v.addEventListener("ended", finish, { once: true });
      v.addEventListener("error", finish, { once: true });
      v.muted = false;
      v.play().catch(() => {
        v.muted = true;
        v.play().catch(finish);
      });
    }
    return () => clearTimeout(fallback);
  }, []);

  useEffect(() => {
    if (phase !== "fade") return;
    const t = setTimeout(() => setPhase("gone"), 400);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === "gone") return null;
  return (
    <div
      aria-hidden="true"
      data-splash={phase}
      className={`fixed inset-0 z-[100] print:hidden flex items-center justify-center bg-[#0d2a15] transition-opacity duration-400 motion-reduce:hidden ${phase === "fade" ? "pointer-events-none opacity-0" : "opacity-100"}`}
      onClick={() => setPhase("fade")}
    >
      <video
        ref={video}
        className="w-full max-w-[720px] [mask-image:linear-gradient(to_bottom,transparent,black_14%,black_86%,transparent)]"
        src={asset("/brand/officialcare-opening.mp4")}
        poster={asset("/brand/officialcare-opening-start.webp")}
        playsInline
        preload="auto"
        width={720}
        height={772}
      />
    </div>
  );
}
