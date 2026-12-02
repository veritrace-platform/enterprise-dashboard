import type { LotStatus, ShipmentStatus, User } from "@/lib/auth/permission";
import { cn } from "@/lib/utils";

const SHIPMENT_STATUS_STYLES: Record<ShipmentStatus, string> = {
  CREATED: "bg-blue-50 text-[#2563EB] border-blue-200/80",
  IN_TRANSIT: "bg-sky-50 text-sky-700 border-sky-200/80",
  DELIVERED: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  CANCELLED: "bg-neutral-100 text-neutral-600 border-neutral-200",
  RECALLED: "bg-rose-50 text-rose-700 border-rose-200/80",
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
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2.5 py-1 font-mono text-[11px] font-bold",
        SHIPMENT_STATUS_STYLES[status],
        className,
      )}
    >
      {label ?? status}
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
        "inline-flex items-center rounded-md border px-2.5 py-1 font-mono text-[11px] font-bold",
        open
          ? "border-rose-200/80 bg-rose-50 text-rose-700"
          : "border-amber-200/80 bg-amber-50 text-amber-700",
        className,
      )}
    >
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
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2.5 py-1 font-mono text-[11px] font-bold",
        status === "RECALLED"
          ? "border-rose-200/80 bg-rose-50 text-rose-700"
          : "border-emerald-200/80 bg-emerald-50 text-emerald-700",
        className,
      )}
    >
      {label ?? status}
    </span>
  );
}

export function ActiveStateBadge({
  active,
  activeLabel = "ACTIVE",
  inactiveLabel = "INACTIVE",
  className,
}: {
  active: boolean;
  activeLabel?: string;
  inactiveLabel?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2.5 py-1 font-mono text-[11px] font-bold",
        active
          ? "border-emerald-200/80 bg-emerald-50 text-emerald-700"
          : "border-slate-200 bg-slate-100 text-slate-600",
        className,
      )}
    >
      {active ? activeLabel : inactiveLabel}
    </span>
  );
}

const ROLE_STYLES: Record<User["role"], string> = {
  ADMIN: "border-blue-200/80 bg-blue-50 text-[#2563EB]",
  WAREHOUSE_MANAGER: "border-indigo-200/80 bg-indigo-50 text-indigo-700",
  DRIVER: "border-sky-200/80 bg-sky-50 text-sky-700",
  INSPECTOR: "border-amber-200/80 bg-amber-50 text-amber-700",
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
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2.5 py-1 font-mono text-[11px] font-bold",
        ROLE_STYLES[role],
        className,
      )}
    >
      {label ?? role}
    </span>
  );
}
