"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ThermometerSnowflake,
  Truck,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSession } from "@/components/app-shell";
import {
  BreachStateBadge,
  ShipmentStatusBadge,
} from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useIncidentsQuery } from "@/features/alerts";
import {
  ForecastQualityCard,
  OpenWarningsCard,
  useOpenWarningsQuery,
  useWarningPerformanceQuery,
} from "@/features/cold-chain";
import {
  formatShipmentCode,
  useShipmentSummaryQuery,
  useShipmentsQuery,
} from "@/features/shipments";
import { Link } from "@/i18n/navigation";
import { apiClient } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import { queryKeys } from "@/lib/api/query-client";
import {
  canCommissionLot,
  canCreateShipment,
  type ShipmentStatus,
} from "@/lib/auth/permission";
import { formatSscc } from "@/lib/gs1/sscc";
import { cn } from "@/lib/utils";
import {
  formatDateTime,
  formatQuantity,
  formatTemperature,
} from "@/utils/format";

export function OverviewDashboard() {
  const { user, realtimeStatus } = useSession();
  const locale = useLocale();
  const t = useTranslations("overview");
  const tShipments = useTranslations("shipments");
  const tStatus = useTranslations("status");

  const summaryQuery = useShipmentSummaryQuery(Boolean(user));
  const recentShipmentsQuery = useShipmentsQuery({ limit: 6 }, Boolean(user));
  const recalledShipmentsQuery = useShipmentsQuery(
    { status: "RECALLED", limit: 5 },
    Boolean(user),
  );
  const openBreachesQuery = useIncidentsQuery(
    { state: "open", limit: 5 },
    Boolean(user),
  );
  const incidentsSummaryQuery = useQuery({
    queryKey: queryKeys.telemetry.incidentsSummary(),
    queryFn: async () =>
      unwrap(await apiClient.GET("/api/v1/telemetry/incidents/summary")),
    enabled: Boolean(user),
  });

  const openWarningsQuery = useOpenWarningsQuery(Boolean(user));
  const performanceQuery = useWarningPerformanceQuery(Boolean(user));

  const createPerm = canCreateShipment(user);
  const canLot = canCommissionLot(user);
  const summary = summaryQuery.data;
  const incidentCounts = incidentsSummaryQuery.data;
  const recentItems = recentShipmentsQuery.data?.items ?? [];
  const openBreaches = openBreachesQuery.data?.items ?? [];
  const openWarnings = openWarningsQuery.data?.items ?? [];
  const recentRecalls = recalledShipmentsQuery.data?.items ?? [];

  const createdCount = summary?.created ?? 0;
  const inTransitCount = summary?.in_transit ?? 0;
  const deliveredCount = summary?.delivered ?? 0;
  const cancelledCount = summary?.cancelled ?? 0;
  const recalledCount = summary?.recalled ?? 0;

  const totalShipments = summary
    ? createdCount +
      inTransitCount +
      deliveredCount +
      cancelledCount +
      recalledCount
    : recentItems.length;

  const openBreachTotal = incidentCounts?.open_count ?? 0;
  const compromisedCount = Math.min(
    totalShipments,
    recalledCount + openBreachTotal,
  );
  const complianceRate =
    totalShipments > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              ((totalShipments - compromisedCount) / totalShipments) * 100,
            ),
          ),
        )
      : 100;

  const pipelineSegments: Array<{
    status: ShipmentStatus;
    count: number;
    barClass: string;
  }> = [
    { status: "CREATED", count: createdCount, barClass: "bg-[#2563EB]" },
    { status: "IN_TRANSIT", count: inTransitCount, barClass: "bg-sky-500" },
    { status: "DELIVERED", count: deliveredCount, barClass: "bg-emerald-500" },
    { status: "CANCELLED", count: cancelledCount, barClass: "bg-slate-300" },
    { status: "RECALLED", count: recalledCount, barClass: "bg-rose-600" },
  ];

  const isRefreshing =
    summaryQuery.isFetching ||
    recentShipmentsQuery.isFetching ||
    openBreachesQuery.isFetching ||
    incidentsSummaryQuery.isFetching ||
    openWarningsQuery.isFetching ||
    performanceQuery.isFetching;

  function refreshAll() {
    void summaryQuery.refetch();
    void recentShipmentsQuery.refetch();
    void recalledShipmentsQuery.refetch();
    void openBreachesQuery.refetch();
    void incidentsSummaryQuery.refetch();
    void openWarningsQuery.refetch();
    void performanceQuery.refetch();
  }

  return (
    <section className="space-y-5 pb-8">
      {/* Control Tower Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <span>{t("title")}</span>
            <span>›</span>
            <span className="text-slate-700">GS1 Control Tower</span>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            {t("title")}
          </h1>
          <p className="mt-0.5 text-sm font-medium text-slate-500">
            {t("subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={refreshAll}
            disabled={isRefreshing}
            className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw
              className={cn("size-3.5", isRefreshing && "animate-spin")}
              aria-hidden="true"
            />
            <span>{t("refresh")}</span>
          </Button>
          {canLot && (
            <Button
              asChild
              variant="outline"
              className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Link href="/lots/new">
                <Layers
                  className="size-3.5 text-[#2563EB]"
                  aria-hidden="true"
                />
                <span>{t("commissionLot")}</span>
              </Link>
            </Button>
          )}
          {createPerm.allowed && (
            <Button
              asChild
              className="h-9 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
            >
              <Link href="/shipments/new">
                <Plus className="size-4" aria-hidden="true" />
                <span>{t("newShipment")}</span>
              </Link>
            </Button>
          )}
        </div>
      </header>

      {/* Control Tower KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-7">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("totalCreated")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-[#2563EB]">
            {formatQuantity(createdCount, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("ofAllShipments", { totalShipments })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("totalInTransit")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-sky-600">
            {formatQuantity(inTransitCount, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("inTransitHint")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("totalDelivered")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-600">
            {formatQuantity(deliveredCount, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("deliveredHint")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("totalRecalled")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-rose-600">
            {formatQuantity(recalledCount, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("recalledHint")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("openBreaches")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-rose-600">
            {formatQuantity(openBreachTotal, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("openBreachesHint")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("breaches24h")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-amber-600">
            {formatQuantity(incidentCounts?.last_24h_count ?? 0, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("breaches24hHint")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("openWarnings")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-amber-700">
            {formatQuantity(openWarnings.length, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("openWarningsHint")}
          </div>
        </div>
      </div>

      {/* Fleet Pipeline Distribution + Cold-Chain Compliance Scorecard */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 7 Cols: Accessible Stacked Pipeline Breakdown */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <BarChart3 className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {t("distributionTitle")}
                </h2>
                <p className="text-xs font-medium text-slate-400">
                  {t("distributionHint", {
                    totalShipments: formatQuantity(totalShipments, locale),
                  })}
                </p>
              </div>
            </div>
            <Link
              href="/shipments"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline"
            >
              {t("openShipments")}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>

          {/* 100% Stacked Bar */}
          <div
            aria-hidden="true"
            className="mt-4 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100 p-0.5"
          >
            {totalShipments === 0 ? (
              <div className="h-full w-full rounded-full bg-slate-200" />
            ) : (
              pipelineSegments.map((seg) => {
                if (seg.count === 0) return null;
                const widthPct = (seg.count / totalShipments) * 100;
                return (
                  <div
                    key={seg.status}
                    style={{ width: `${widthPct}%` }}
                    className={cn(
                      "h-full transition-all first:rounded-l-full last:rounded-r-full",
                      seg.barClass,
                    )}
                  />
                );
              })
            )}
          </div>

          {/* Direct Accessible Label Table */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {pipelineSegments.map((seg) => {
              const pct =
                totalShipments > 0
                  ? Math.round((seg.count / totalShipments) * 100)
                  : 0;
              return (
                <div
                  key={seg.status}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                >
                  <ShipmentStatusBadge
                    status={seg.status}
                    label={tStatus(seg.status)}
                    className="px-2 py-0.5 text-[10px]"
                  />
                  <div className="mt-2 flex items-baseline justify-between gap-1">
                    <span className="font-mono text-lg font-extrabold text-slate-900">
                      {formatQuantity(seg.count, locale)}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-slate-400">
                      {pct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 5 Cols: Dark Cold-Chain Compliance Scorecard */}
        <div className="flex flex-col justify-between rounded-2xl bg-[#0F172A] p-6 text-white shadow-sm lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold tracking-widest text-blue-400 uppercase">
                {t("safeShareTitle")}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold",
                  realtimeStatus === "connected"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-white/10 text-slate-300",
                )}
              >
                <Activity className="size-3" aria-hidden="true" />
                {realtimeStatus === "connected"
                  ? t("liveData")
                  : t("noLiveData")}
              </span>
            </div>

            <div className="mt-3 flex items-end justify-between gap-4">
              <div>
                <p className="font-mono text-3xl font-extrabold tracking-tight text-white">
                  {complianceRate}%
                </p>
                <p className="mt-0.5 text-xs font-medium text-slate-300">
                  {t("safeShareHint")}
                </p>
              </div>
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-emerald-400">
                {complianceRate >= 95 ? (
                  <CheckCircle2 className="size-6" aria-hidden="true" />
                ) : (
                  <ShieldCheck
                    className="size-6 text-amber-400"
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>

            {/* Bullet Target Bar (Target: 95%) */}
            <div className="mt-4 space-y-1.5">
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  style={{ width: `${complianceRate}%` }}
                  className={cn(
                    "h-full rounded-full transition-all",
                    complianceRate >= 95
                      ? "bg-emerald-400"
                      : complianceRate >= 80
                        ? "bg-amber-400"
                        : "bg-rose-500",
                  )}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[10px] font-semibold text-slate-400">
                <span>0%</span>
                <span>{t("safeShareTarget")}</span>
                <span>100%</span>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3.5 text-xs">
            <span className="font-mono text-[11px] text-slate-300">
              {t("tenantLine", {
                tenantCode: user?.tenant.code ?? "—",
                gs1CompanyPrefix: user?.tenant.gs1_company_prefix ?? "—",
              })}
            </span>
            <Link
              href="/alerts"
              className="inline-flex items-center gap-1 font-bold text-blue-300 hover:text-white"
            >
              {t("checkAlerts")}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <OpenWarningsCard warnings={openWarnings} />
        <ForecastQualityCard performance={performanceQuery.data} />
      </div>

      {/* 2-Column Live Breaches & Recent Recalls */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <AlertTriangle className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {t("liveAlertFeed")}
                </h2>
                <p className="text-xs font-medium text-slate-400">
                  {t("openBreachesCount", { count: openBreaches.length })}
                </p>
              </div>
            </div>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-8 rounded-lg border-slate-200 text-xs font-bold text-slate-700"
            >
              <Link href="/alerts">
                <span>{t("viewAllAlerts")}</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <div className="p-5">
            {openBreaches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-8 text-center text-xs font-medium text-slate-400">
                {t("noOpenBreaches")}
              </div>
            ) : (
              <div className="space-y-2.5">
                {openBreaches.map((inc) => (
                  <Link
                    key={inc.id}
                    href={`/shipments/${inc.shipment_id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-rose-200/70 bg-rose-50/30 px-4 py-3 transition hover:bg-rose-50/70"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-[#2563EB]">
                          (00) {formatSscc(inc.sscc)}
                        </span>
                        <BreachStateBadge open label={tStatus("BREACH_OPEN")} />
                      </div>
                      <p className="truncate text-xs font-medium text-slate-600">
                        {inc.product_name} ·{" "}
                        <span className="font-mono font-bold text-slate-800">
                          {inc.lot_number}
                        </span>
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-white px-2.5 py-1 font-mono text-xs font-extrabold text-rose-700 shadow-2xs">
                      {formatTemperature(
                        inc.extreme_temperature_celsius,
                        locale,
                      )}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <ShieldAlert className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {t("recentRecalls")}
                </h2>
                <p className="text-xs font-medium text-slate-400">
                  {t("recallsCount", { count: recentRecalls.length })}
                </p>
              </div>
            </div>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-8 rounded-lg border-slate-200 text-xs font-bold text-slate-700"
            >
              <Link href="/alerts">
                <span>{t("viewAllAlerts")}</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <div className="p-5">
            {recentRecalls.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-8 text-center text-xs font-medium text-slate-400">
                {t("noRecentRecalls")}
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentRecalls.map((s) => (
                  <Link
                    key={s.id}
                    href={`/shipments/${s.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-rose-200/80 bg-rose-50/40 px-4 py-3 transition hover:bg-rose-50/80"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-mono text-xs font-extrabold text-rose-800">
                        (00) {formatSscc(s.sscc)}
                      </div>
                      <p className="truncate text-xs font-medium text-slate-600">
                        {s.product.name} ·{" "}
                        <span className="font-mono font-bold text-slate-800">
                          {s.lot.lot_number}
                        </span>
                      </p>
                    </div>
                    <ShipmentStatusBadge
                      status={s.status}
                      label={tStatus(s.status)}
                    />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Shipments Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
              <Truck className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                {t("recentShipments")}
              </h2>
              <p className="text-xs font-medium text-slate-400">
                {t("recentCount", { count: recentItems.length })}
              </p>
            </div>
          </div>

          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 rounded-lg border-slate-200 text-xs font-bold text-slate-700"
          >
            <Link href="/shipments">
              <span>{t("viewAllShipments")}</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        {recentItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <ThermometerSnowflake className="size-6" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900">
                {tShipments("emptyTitle")}
              </p>
              <p className="text-xs text-slate-500">
                {tShipments("emptyDescription")}
              </p>
            </div>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                <TableHead className="pl-6">{t("columnShipment")}</TableHead>
                <TableHead>{tShipments("columns.product")}</TableHead>
                <TableHead>{tShipments("columns.route")}</TableHead>
                <TableHead>{tShipments("columns.status")}</TableHead>
                <TableHead>{tShipments("columns.createdAt")}</TableHead>
                <TableHead className="pr-6 text-right">
                  {t("columnActions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentItems.map((shipment) => {
                const created = formatDateTime(shipment.created_at, locale);
                const shortCode = formatShipmentCode(shipment);
                return (
                  <TableRow
                    key={shipment.id}
                    className="border-b border-slate-100 hover:bg-slate-50/70"
                  >
                    <TableCell className="py-4 pl-6">
                      <Link
                        href={`/shipments/${shipment.id}`}
                        className="font-mono text-xs font-extrabold text-[#2563EB] hover:underline"
                      >
                        {shortCode}
                      </Link>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                        (00) {formatSscc(shipment.sscc)}
                      </div>
                    </TableCell>
                    <TableCell className="py-4">
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {shipment.lot.lot_number}
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-slate-500">
                        {shipment.product.name}
                      </div>
                    </TableCell>
                    <TableCell className="py-4">
                      <div className="text-xs font-bold text-slate-800">
                        {shipment.origin.name} → {shipment.destination.name}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                        {shipment.origin.gln} → {shipment.destination.gln}
                      </div>
                    </TableCell>
                    <TableCell className="py-4">
                      <ShipmentStatusBadge
                        status={shipment.status}
                        label={tStatus(shipment.status)}
                      />
                    </TableCell>
                    <TableCell
                      className="py-4 text-xs font-medium text-slate-500"
                      title={created.tooltip}
                    >
                      {created.display}
                    </TableCell>
                    <TableCell className="py-4 pr-6 text-right">
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 rounded-lg border-slate-200 px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
                      >
                        <Link href={`/shipments/${shipment.id}`}>
                          <span>{t("details")}</span>
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <p className="text-[11px] font-medium text-slate-400">
        {t("scopeNote", {
          tenantCode: user?.tenant.code ?? "—",
          gs1CompanyPrefix: user?.tenant.gs1_company_prefix ?? "—",
        })}
      </p>
    </section>
  );
}
