"use client";

import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useSession } from "@/components/app-shell";
import { ProblemBanner } from "@/components/problem-banner";
import {
  BreachStateBadge,
  ShipmentStatusBadge,
} from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useShipmentsQuery } from "@/features/shipments";
import { Link } from "@/i18n/navigation";
import { isApiError } from "@/lib/api/errors";
import { formatSscc } from "@/lib/gs1/sscc";
import { cn } from "@/lib/utils";
import { formatDateTime, formatTemperature } from "@/utils/format";
import { useIncidentsQuery, useIncidentsSummaryQuery } from "../queries";

export function AlertCenterView() {
  const { user } = useSession();
  const locale = useLocale();
  const t = useTranslations("alerts");
  const tStatus = useTranslations("status");

  const [stateTab, setStateTab] = useState<"all" | "open" | "resolved">("all");
  const [searchInput, setSearchInput] = useState("");
  const [cursorStack, setCursorStack] = useState<string[]>([]);
  const [cursor, setCursor] = useState<string | undefined>(undefined);

  const summaryQuery = useIncidentsSummaryQuery(Boolean(user));
  const incidentsQuery = useIncidentsQuery(
    {
      state: stateTab === "all" ? undefined : stateTab,
      cursor,
      limit: 20,
    },
    Boolean(user),
  );
  const recallsQuery = useShipmentsQuery(
    { status: "RECALLED", limit: 20 },
    Boolean(user),
  );

  const rawIncidents = incidentsQuery.data?.items ?? [];
  const nextCursor = incidentsQuery.data?.next_cursor ?? null;
  const recalledShipments = recallsQuery.data?.items ?? [];
  const queryProblem = isApiError(incidentsQuery.error)
    ? incidentsQuery.error.problem
    : null;

  const incidents = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (!q) return rawIncidents;
    return rawIncidents.filter(
      (inc) =>
        inc.sscc.includes(q) ||
        inc.lot_number.toLowerCase().includes(q) ||
        inc.product_name.toLowerCase().includes(q),
    );
  }, [rawIncidents, searchInput]);

  const resolvedInView = useMemo(
    () => rawIncidents.filter((inc) => inc.ended_at !== null).length,
    [rawIncidents],
  );

  return (
    <section className="space-y-5 pb-8">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <span>Kho bãi &amp; Chuỗi lạnh</span>
            <span>›</span>
            <span className="text-slate-700">{t("title")}</span>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            {t("title")}
          </h1>
          <p className="mt-0.5 text-sm font-medium text-slate-500">
            {t("subtitle")}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => {
            void incidentsQuery.refetch();
            void summaryQuery.refetch();
            void recallsQuery.refetch();
          }}
          disabled={incidentsQuery.isFetching}
          className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw
            className={cn(
              "size-3.5",
              incidentsQuery.isFetching && "animate-spin",
            )}
          />
          <span>Làm mới trực tiếp</span>
        </Button>
      </header>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("openCount")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-rose-600">
            {summaryQuery.data?.open_count ?? 0}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            Vượt ngưỡng &gt; 30s chưa hạ nhiệt
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("last24hCount")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-amber-600">
            {summaryQuery.data?.last_24h_count ?? 0}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            Sự cố xác nhận trong 24h qua
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            Đã kết thúc (Resolved)
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {resolvedInView}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            Trở về dải nhiệt độ an toàn
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("recalledCount")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-rose-700">
            {recalledShipments.length}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            Khóa toàn cục RECALLED
          </div>
        </div>
      </div>

      {/* Filter & Pill Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="relative min-w-72 flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3.5 size-4 text-slate-400" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo SSCC-18, mã lô hoặc tên sản phẩm..."
            className="h-9 rounded-xl border-slate-200 bg-slate-50/70 pl-9 text-xs font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: t("tabs.all") },
              {
                id: "open",
                label: `${t("tabs.open")} (${summaryQuery.data?.open_count ?? 0})`,
              },
              { id: "resolved", label: t("tabs.resolved") },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStateTab(tab.id);
                setCursor(undefined);
                setCursorStack([]);
              }}
              className={cn(
                "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition",
                stateTab === tab.id
                  ? "bg-[#0F172A] text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <ProblemBanner problem={queryProblem} />

      {/* Incidents Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <BellRing className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                {t("incidentsTitle")}
              </h2>
              <p className="text-xs font-medium text-slate-400">
                {incidents.length} bản ghi vi phạm chuỗi lạnh kèm mã băm xác
                thực
              </p>
            </div>
          </div>
        </div>

        {incidentsQuery.isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-14 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : incidents.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <AlertTriangle className="size-6" />
            </span>
            <p className="text-xs font-semibold text-slate-500">
              {t("emptyIncidents")}
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                <TableHead className="pl-6">SSCC-18 / THIẾT BỊ</TableHead>
                <TableHead>SẢN PHẨM &amp; LÔ</TableHead>
                <TableHead>TRẠNG THÁI</TableHead>
                <TableHead>CỰC TRỊ</TableHead>
                <TableHead>NGƯỠNG AN TOÀN</TableHead>
                <TableHead>THỜI ĐIỂM BẮT ĐẦU</TableHead>
                <TableHead className="pr-6 text-right">THAO TÁC</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {incidents.map((inc) => {
                const isOpen = inc.ended_at === null;
                const started = formatDateTime(inc.started_at, locale);
                return (
                  <TableRow
                    key={inc.id}
                    className="border-b border-slate-100 hover:bg-slate-50/70"
                  >
                    <TableCell className="py-4 pl-6">
                      <Link
                        href={`/shipments/${inc.shipment_id}`}
                        className="font-mono text-xs font-extrabold text-[#2563EB] hover:underline"
                      >
                        (00) {formatSscc(inc.sscc)}
                      </Link>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                        Sensor: {inc.device_id}
                      </div>
                    </TableCell>
                    <TableCell className="py-4">
                      <div className="text-xs font-bold text-slate-900">
                        {inc.product_name}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                        (10) {inc.lot_number}
                      </div>
                    </TableCell>
                    <TableCell className="py-4">
                      <BreachStateBadge
                        open={isOpen}
                        label={
                          isOpen
                            ? tStatus("BREACH_OPEN")
                            : tStatus("BREACH_RESOLVED")
                        }
                      />
                    </TableCell>
                    <TableCell className="py-4 font-mono text-xs font-extrabold text-rose-700">
                      {formatTemperature(inc.extreme_temperature_celsius)}
                    </TableCell>
                    <TableCell className="py-4 font-mono text-xs font-semibold text-slate-600">
                      {formatTemperature(inc.min_temp_celsius)} –{" "}
                      {formatTemperature(inc.max_temp_celsius)}
                    </TableCell>
                    <TableCell
                      className="py-4 text-xs font-medium text-slate-500"
                      title={started.tooltip}
                    >
                      {started.display}
                    </TableCell>
                    <TableCell className="py-4 pr-6 text-right">
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 rounded-lg border-slate-200 px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
                      >
                        <Link href={`/shipments/${inc.shipment_id}`}>
                          <span>{t("viewShipment")}</span>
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

        {(cursorStack.length > 0 || nextCursor) && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-6 py-3.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={cursorStack.length === 0 || incidentsQuery.isFetching}
              onClick={() => {
                const stack = [...cursorStack];
                const prev = stack.pop();
                setCursorStack(stack);
                setCursor(prev === "__FIRST__" ? undefined : prev);
              }}
              className="h-8 rounded-lg text-xs font-semibold"
            >
              {t("previous")}
            </Button>
            <span className="inline-flex size-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 font-mono text-xs font-bold text-[#2563EB]">
              {cursorStack.length + 1}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!nextCursor || incidentsQuery.isFetching}
              onClick={() => {
                if (!nextCursor) return;
                setCursorStack((prev) => [...prev, cursor ?? "__FIRST__"]);
                setCursor(nextCursor);
              }}
              className="h-8 rounded-lg text-xs font-semibold"
            >
              {t("next")}
            </Button>
          </div>
        )}
      </div>

      {/* Recalled Shipments Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
          <span className="flex size-8 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
            <ShieldAlert className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              {t("recallsTitle")}
            </h2>
            <p className="text-xs font-medium text-slate-400">
              {recalledShipments.length} vận đơn bị thu hồi và khóa toàn bộ thao
              tác
            </p>
          </div>
        </div>

        {recalledShipments.length === 0 ? (
          <p className="px-6 py-10 text-center text-xs font-medium text-slate-400">
            {t("emptyRecalls")}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                <TableHead className="pl-6">SSCC-18</TableHead>
                <TableHead>SẢN PHẨM &amp; LÔ</TableHead>
                <TableHead>HÀNH TRÌNH</TableHead>
                <TableHead>TRẠNG THÁI</TableHead>
                <TableHead className="pr-6 text-right">THAO TÁC</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recalledShipments.map((s) => (
                <TableRow
                  key={s.id}
                  className="border-b border-slate-100 hover:bg-rose-50/30"
                >
                  <TableCell className="py-4 pl-6 font-mono text-xs font-extrabold text-rose-800">
                    (00) {formatSscc(s.sscc)}
                  </TableCell>
                  <TableCell className="py-4">
                    <div className="text-xs font-bold text-slate-900">
                      {s.product.name}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                      (10) {s.lot.lot_number}
                    </div>
                  </TableCell>
                  <TableCell className="py-4 text-xs font-semibold text-slate-700">
                    {s.origin.name} → {s.destination.name}
                  </TableCell>
                  <TableCell className="py-4">
                    <ShipmentStatusBadge status={s.status} />
                  </TableCell>
                  <TableCell className="py-4 pr-6 text-right">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 rounded-lg border-slate-200 px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <Link href={`/shipments/${s.id}`}>
                        <span>{t("viewShipment")}</span>
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </section>
  );
}
