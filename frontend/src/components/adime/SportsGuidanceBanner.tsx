"use client";

import ModuleGuidanceBanner from "@/components/adime/ModuleGuidanceBanner";

type SportsGuidanceBannerProps = {
  conditions?: string[] | null;
  compact?: boolean;
};

/** @deprecated Prefer ModuleGuidanceBanner — kept for sports-only call sites. */
export default function SportsGuidanceBanner({
  conditions,
  compact = false,
}: SportsGuidanceBannerProps) {
  return (
    <ModuleGuidanceBanner
      conditions={conditions}
      compact={compact}
      moduleKeys={["sports"]}
    />
  );
}
