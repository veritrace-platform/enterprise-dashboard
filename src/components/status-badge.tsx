import { useTranslations } from "next-intl";
import type { LotStatus, ShipmentStatus, User } from "@/lib/auth/permission";
import { cn } from "@/lib/utils";

const SHIPMENT_STATUS_STYLES: Record<ShipmentStatus, string> = {
  CREATED: "border-blue-200/90 bg-blue-50 text-[#2563EB]",
  IN_TRANSIT: "border-sky-200/90 bg-sky-50 text-sky-800",
  DELIVERED: "border-emerald-200/90 bg-emerald-50 text-emerald-800",
  CANCELLED: "border-slate-200 bg-slate-100 text-slate-600",
  RECALLED: "border-rose-300 bg-rose-50 text-rose-800",
};

const SHIPMENT_DOT_STYLES: Record<ShipmentStatus, string> = {
  CREATED: "bg-[#2563EB]",
  IN_TRANSIT: "bg-sky-600",
  DELIVERED: "bg-emerald-600",
  CANCELLED: "bg-slate-400",
  RECALLED: "bg-rose-600",
};

export function ShipmentStatusBadge({
  status,
  label,
  className,
}: {
  status: ShipmentStatus;
  label?: string;
  className?: string;
}) {
  const tStatus = useTranslations("status");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold whitespace-nowrap",
        SHIPMENT_STATUS_STYLES[status],
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          SHIPMENT_DOT_STYLES[status],
        )}
      />
      {label ?? tStatus(status)}
    </span>
  );
}

export function BreachStateBadge({
  open,
  label,
  className,
}: {
  open: boolean;
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold whitespace-nowrap",
        open
          ? "border-rose-200/90 bg-rose-50 text-rose-800"
          : "border-amber-200/90 bg-amber-50 text-amber-800",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          open ? "bg-rose-600" : "bg-amber-600",
        )}
      />
      {label}
    </span>
  );
}

export function LotStatusBadge({
  status,
  label,
  className,
}: {
  status: LotStatus;
  label?: string;
  className?: string;
}) {
  const tStatus = useTranslations("status");
  const isRecalled = status === "RECALLED";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold whitespace-nowrap",
        isRecalled
          ? "border-rose-200/90 bg-rose-50 text-rose-800"
          : "border-emerald-200/90 bg-emerald-50 text-emerald-800",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          isRecalled ? "bg-rose-600" : "bg-emerald-600",
        )}
      />
      {label ?? tStatus(status)}
    </span>
  );
}

export function ActiveStateBadge({
  active,
  activeLabel,
  inactiveLabel,
  className,
}: {
  active: boolean;
  activeLabel: string;
  inactiveLabel: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold whitespace-nowrap",
        active
          ? "border-emerald-200/90 bg-emerald-50 text-emerald-800"
          : "border-slate-200 bg-slate-100 text-slate-600",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          active ? "bg-emerald-600" : "bg-slate-400",
        )}
      />
      {active ? activeLabel : inactiveLabel}
    </span>
  );
}

const ROLE_STYLES: Record<User["role"], string> = {
  ADMIN: "border-blue-200/90 bg-blue-50 text-[#2563EB]",
  WAREHOUSE_MANAGER: "border-indigo-200/90 bg-indigo-50 text-indigo-800",
  DRIVER: "border-sky-200/90 bg-sky-50 text-sky-800",
  INSPECTOR: "border-amber-200/90 bg-amber-50 text-amber-800",
};

export function RoleBadge({
  role,
  label,
  className,
}: {
  role: User["role"];
  label?: string;
  className?: string;
}) {
  const tRole = useTranslations("role");
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold whitespace-nowrap",
        ROLE_STYLES[role],
        className,
      )}
    >
      {label ?? tRole(role)}
    </span>
  );
}
