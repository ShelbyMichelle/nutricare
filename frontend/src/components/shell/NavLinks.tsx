"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { navGroupsFor } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { asset } from "@/lib/asset";

/** The OfficialCare logo (owner's logo file). */
export function BrandMark({ compact = false }: { compact?: boolean }) {
  return compact ? (
    <Image src={asset("/brand/officialcare-icon-64.png")} alt="OfficialCare" width={32} height={32} className="h-8 w-8 rounded-lg" />
  ) : (
    <Image src={asset("/brand/officialcare-logo@2x.webp")} alt="OfficialCare" width={366} height={120} priority className="h-9 w-auto rounded-md" />
  );
}

type NavLinksProps = {
  role: string;
  isAdmin?: boolean;
  onNavigate?: () => void;
};

export default function NavLinks({
  role,
  isAdmin = false,
  onNavigate,
}: NavLinksProps) {
  const pathname = usePathname();
  const groups = navGroupsFor(role, isAdmin);

  return (
    <nav className="space-y-6 px-3" aria-label="Main navigation">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="label-xs px-3 pb-2">{group.label}</p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active =
                item.to === "/"
                  ? pathname === "/"
                  : pathname === item.to || pathname.startsWith(`${item.to}/`);
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <Link
                    href={item.to}
                    onClick={onNavigate}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/70 hover:text-primary",
                      active &&
                        "bg-primary text-primary-foreground shadow-sm hover:bg-primary hover:text-primary-foreground",
                    )}
                  >
                    <Icon
                      className="h-[17px] w-[17px] shrink-0 opacity-80"
                      strokeWidth={1.9}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
