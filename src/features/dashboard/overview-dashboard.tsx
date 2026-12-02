"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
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
  useShipmentSummaryQuery,
  useShipmentsQuery,
} from "@/features/shipments";
import { Link } from "@/i18n/navigation";
import { apiClient } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import { queryKeys } from "@/lib/api/query-client";
import { canCommissionLot, canCreateShipment } from "@/lib/auth/permission";
import { formatSscc } from "@/lib/gs1/sscc";
import { cn } from "@/lib/utils";
import {
  formatDateTime,
  formatQuantity,
  formatTemperature,
} from "@/utils/format";

export function OverviewDashboard() {
  const { user } = useSession();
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

  const createPerm = canCreateShipment(user);
  const canLot = canCommissionLot(user);
  const summary = summaryQuery.data;
  const incidentCounts = incidentsSummaryQuery.data;
  const recentItems = recentShipmentsQuery.data?.items ?? [];
  const openBreaches = openBreachesQuery.data?.items ?? [];
  const recentRecalls = recalledShipmentsQuery.data?.items ?? [];

  const totalShipments = summary
    ? summary.created +
      summary.in_transit +
      summary.delivered +
      summary.cancelled +
      summary.recalled
    : recentItems.length;

  const isRefreshing =
    summaryQuery.isFetching ||
    recentShipmentsQuery.isFetching ||
    openBreachesQuery.isFetching ||
    incidentsSummaryQuery.isFetching;

  function refreshAll() {
    void summaryQuery.refetch();
    void recentShipmentsQuery.refetch();
    void recalledShipmentsQuery.refetch();
    void openBreachesQuery.refetch();
    void incidentsSummaryQuery.refetch();
  }

  return (
    <section className="space-y-5 pb-8">
      {/* Control Tower Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <span>Tổng quan vận hành</span>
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
            />
            <span>Làm mới</span>
          </Button>
          {canLot && (
            <Button
              asChild
              variant="outline"
              className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Link href="/lots/new">
                <Layers className="size-3.5 text-[#2563EB]" />
                <span>Khởi tạo lô</span>
              </Link>
            </Button>
          )}
          {createPerm.allowed && (
            <Button
              asChild
              className="h-9 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
            >
              <Link href="/shipments/new">
                <Plus className="size-4" />
                <span>{t("newShipment")}</span>
              </Link>
            </Button>
          )}
        </div>
      </header>

      {/* 6 Control Tower KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("totalCreated")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-[#2563EB]">
            {formatQuantity(summary?.created ?? 0, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            Trên tổng {totalShipments} vận đơn
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("totalInTransit")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-sky-600">
            {formatQuantity(summary?.in_transit ?? 0, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            Đang phát sóng IoT
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("totalDelivered")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-600">
            {formatQuantity(summary?.delivered ?? 0, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            Hoàn tất ePOD
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("totalRecalled")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-rose-600">
            {formatQuantity(summary?.recalled ?? 0, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            Khóa vận hành khẩn cấp
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("openBreaches")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-rose-600">
            {formatQuantity(incidentCounts?.open_count ?? 0, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            Vượt ngưỡng nhiệt độ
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
            Xác nhận trong 24h qua
          </div>
        </div>
      </div>

      {/* 2-Column Live Breaches & Recent Recalls */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <AlertTriangle className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {t("liveAlertFeed")}
                </h2>
                <p className="text-xs font-medium text-slate-400">
                  {openBreaches.length} sự cố đang mở trên mạng lưới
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
                <ArrowRight className="size-3.5" />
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
                      {formatTemperature(inc.extreme_temperature_celsius)}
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
                <ShieldAlert className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {t("recentRecalls")}
                </h2>
                <p className="text-xs font-medium text-slate-400">
                  {recentRecalls.length} vận đơn đang khóa thu hồi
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
                <ArrowRight className="size-3.5" />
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
              <Truck className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                {t("recentShipments")}
              </h2>
              <p className="text-xs font-medium text-slate-400">
                {recentItems.length} vận đơn cập nhật mới nhất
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
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </div>

        {recentItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <ThermometerSnowflake className="size-6" />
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
                <TableHead className="pl-6">MÃ VẬN ĐƠN / SSCC-18</TableHead>
                <TableHead>{tShipments("columns.product")}</TableHead>
                <TableHead>{tShipments("columns.route")}</TableHead>
                <TableHead>{tShipments("columns.status")}</TableHead>
                <TableHead>{tShipments("columns.createdAt")}</TableHead>
                <TableHead className="pr-6 text-right">THAO TÁC</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentItems.map((shipment) => {
                const created = formatDateTime(shipment.created_at, locale);
                const year =
                  new Date(shipment.created_at).getUTCFullYear() || 2026;
                const shortCode = `SHP-${year}-${shipment.sscc.slice(-4)}`;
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
                      <ShipmentStatusBadge status={shipment.status} />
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
                          <span>Chi tiết</span>
                          <ArrowRight className="size-3.5" />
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
        Dữ liệu giám sát trực tiếp theo tenant {user?.tenant.code} (GCP{" "}
        {user?.tenant.gs1_company_prefix}) · Chuẩn EPCIS 2.0 &amp; GS1.
      </p>
    </section>
  );
}
