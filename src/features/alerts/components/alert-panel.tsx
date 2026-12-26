"use client";

import { ArrowRight, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ProblemBanner } from "@/components/problem-banner";
import { Button } from "@/components/ui/button";
import { TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CursorPagination } from "@/hooks/use-cursor-pagination";
import { Link } from "@/i18n/navigation";
import { isApiError } from "@/lib/api/errors";
import { formatSscc } from "@/lib/gs1/sscc";
import { cn } from "@/lib/utils";

const ICON_TONES = {
  red: "bg-rose-50 text-rose-700",
  amber: "bg-amber-50 text-amber-700",
} as const;

interface PanelQuery {
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
}

/** The frame that every list of the alert center shares: heading, loading, error, and empty states, and paging. */
export function AlertPanel({
  title,
  subtitle,
  icon: Icon,
  tone,
  filters,
  query,
  isEmpty,
  emptyText,
  pagination,
  nextCursor,
  children,
}: {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  tone: keyof typeof ICON_TONES;
  filters?: ReactNode;
  query: PanelQuery;
  isEmpty: boolean;
  emptyText: string;
  pagination?: CursorPagination;
  nextCursor?: string | null;
  children: ReactNode;
}) {
  const t = useTranslations("alerts");
  const tErrors = useTranslations("errors");
  const showPaging = pagination && (pagination.hasPrevious || nextCursor);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "flex size-8 items-center justify-center rounded-lg",
              ICON_TONES[tone],
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">{title}</h2>
            <p className="text-xs font-medium text-slate-500">{subtitle}</p>
          </div>
        </div>
        {filters}
      </div>

      {query.error ? (
        <div className="p-6">
          {isApiError(query.error) ? (
            <ProblemBanner problem={query.error.problem} />
          ) : (
            <p role="alert" className="text-xs font-semibold text-rose-800">
              {tErrors("SERVICE_UNAVAILABLE")}
            </p>
          )}
        </div>
      ) : query.isLoading ? (
        <div className="space-y-3 p-6">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-14 animate-pulse rounded-xl bg-slate-100"
            />
          ))}
        </div>
      ) : isEmpty ? (
        <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <Icon className="size-6" aria-hidden="true" />
          </span>
          <p className="text-xs font-semibold text-slate-500">{emptyText}</p>
        </div>
      ) : (
        children
      )}

      {showPaging && (
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-6 py-3.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!pagination.hasPrevious || query.isFetching}
            onClick={pagination.previous}
            className="h-8 rounded-lg text-xs font-semibold"
          >
            {t("previous")}
          </Button>
          <span className="inline-flex size-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 font-mono text-xs font-bold text-[#2563EB]">
            {pagination.page}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!nextCursor || query.isFetching}
            onClick={() => nextCursor && pagination.next(nextCursor)}
            className="h-8 rounded-lg text-xs font-semibold"
          >
            {t("next")}
          </Button>
        </div>
      )}
    </div>
  );
}

export function FilterPills<Value extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{ value: Value; label: string }>;
  value: Value;
  onChange: (value: Value) => void;
}) {
  return (
    <fieldset className="flex flex-wrap items-center gap-1.5">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-bold transition",
            value === option.value
              ? "bg-[#0F172A] text-white shadow-xs"
              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
          )}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}

export function AlertTableHeader({ columns }: { columns: string[] }) {
  return (
    <TableHeader>
      <TableRow className="bg-slate-50/80 text-[11px] font-bold text-slate-500">
        {columns.map((column, index) => (
          <TableHead
            key={column}
            className={cn(
              index === 0 && "pl-6",
              index === columns.length - 1 && "pr-6 text-right",
            )}
          >
            {column}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );
}

export function ShipmentCell({
  shipmentId,
  sscc,
  deviceId,
}: {
  shipmentId: string;
  sscc: string;
  deviceId?: string;
}) {
  const t = useTranslations("alerts");
  return (
    <>
      <Link
        href={`/shipments/${shipmentId}?step=4`}
        className="font-mono text-xs font-extrabold text-[#2563EB] hover:underline"
      >
        (00) {formatSscc(sscc)}
      </Link>
      {deviceId && (
        <div className="mt-0.5 font-mono text-[11px] text-slate-500">
          {t("sensor", { device: deviceId })}
        </div>
      )}
    </>
  );
}

export function ProductCell({
  name,
  lotNumber,
}: {
  name: string;
  lotNumber: string;
}) {
  return (
    <>
      <div className="text-xs font-bold text-slate-900">{name}</div>
      <div className="mt-0.5 font-mono text-[11px] text-slate-500">
        (10) {lotNumber}
      </div>
    </>
  );
}

export function ViewShipmentButton({ shipmentId }: { shipmentId: string }) {
  const t = useTranslations("alerts");
  return (
    <Button
      asChild
      variant="outline"
      size="sm"
      className="h-8 gap-1.5 rounded-lg border-slate-200 px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
    >
      <Link href={`/shipments/${shipmentId}?step=4`}>
        <span>{t("viewShipment")}</span>
        <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </Button>
  );
}
