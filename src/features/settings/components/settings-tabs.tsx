"use client";

import { Building2, User as UserIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSession } from "@/components/app-shell";
import { Link, usePathname } from "@/i18n/navigation";
import { canManageTenantProfile } from "@/lib/auth/permission";
import { cn } from "@/lib/utils";

export function SettingsTabs() {
  const { user } = useSession();
  const pathname = usePathname();
  const tNav = useTranslations("nav");
  const canManageTenant = canManageTenantProfile(user);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-xs">
      <Link
        href="/settings/profile"
        className={cn(
          "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition",
          pathname.startsWith("/settings/profile")
            ? "bg-[#0F172A] text-white shadow-xs"
            : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
        )}
      >
        <UserIcon className="size-3.5" />
        {tNav("profile")}
      </Link>

      {canManageTenant && (
        <Link
          href="/settings/tenant"
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition",
            pathname.startsWith("/settings/tenant")
              ? "bg-[#0F172A] text-white shadow-xs"
              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
          )}
        >
          <Building2 className="size-3.5" />
          {tNav("tenant")}
        </Link>
      )}
    </div>
  );
}
