"use client";

import {
  ArrowRight,
  Download,
  Filter,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Shield,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useSession } from "@/components/app-shell";
import { ProblemBanner } from "@/components/problem-banner";
import { LotStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useProductsQuery } from "@/features/products";
import { Link } from "@/i18n/navigation";
import { isApiError } from "@/lib/api/errors";
import { canCommissionLot } from "@/lib/auth/permission";
import { formatGtin14 } from "@/lib/gs1/check-digit";
import { cn } from "@/lib/utils";
import { formatQuantity, formatTemperature } from "@/utils/format";
import { useLotsQuery } from "../queries";
import type { LotStatus } from "../types";

export function LotListView() {
  const { user } = useSession();
  const locale = useLocale();
  const t = useTranslations("lots");
  const tStatus = useTranslations("status");
  const tPerm = useTranslations("permissions");

  const [productId, setProductId] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | LotStatus>("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [pageSize, setPageSize] = useState(20);
  const [cursorStack, setCursorStack] = useState<string[]>([]);
  const [cursor, setCursor] = useState<string | undefined>(undefined);

  const allowed = canCommissionLot(user);
  const productsQuery = useProductsQuery({ limit: 100 }, allowed);
  const lotsQuery = useLotsQuery(
    {
      product_id: productId !== "ALL" ? productId : undefined,
      status: statusFilter !== "ALL" ? statusFilter : undefined,
      cursor,
      limit: pageSize,
    },
    allowed,
  );

  const rawItems = lotsQuery.data?.items ?? [];
  const nextCursor = lotsQuery.data?.next_cursor ?? null;
  const queryProblem = isApiError(lotsQuery.error)
    ? lotsQuery.error.problem
    : null;

  const filteredItems = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (!q) return rawItems;
    return rawItems.filter(
      (lot) =>
        lot.lot_number.toLowerCase().includes(q) ||
        lot.product_name.toLowerCase().includes(q) ||
        lot.gtin.includes(q),
    );
  }, [rawItems, searchInput]);

  const activeCount = useMemo(
    () => rawItems.filter((l) => l.status === "ACTIVE").length,
    [rawItems],
  );
  const recalledCount = useMemo(
    () => rawItems.filter((l) => l.status === "RECALLED").length,
    [rawItems],
  );
  const totalCommissioned = useMemo(
    () =>
      filteredItems.reduce((sum, item) => sum + item.quantity_commissioned, 0),
    [filteredItems],
  );

  if (!allowed) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-xs font-bold text-amber-900">
        <Shield className="size-5 text-amber-600" />
        <span>{tPerm("operationalRoleRequired")}</span>
      </div>
    );
  }

  function resetFilters() {
    setProductId("ALL");
    setStatusFilter("ALL");
    setSearchInput("");
    setCursor(undefined);
    setCursorStack([]);
  }

  function handleExportCsv() {
    if (filteredItems.length === 0) return;
    const headers = [
      "Lot Number",
      "Product",
      "GTIN-14",
      "Production Date",
      "Expiration Date",
      "Quantity Commissioned",
      "Status",
    ];
    const rows = filteredItems.map((l) => [
      l.lot_number,
      `"${l.product_name.replace(/"/g, '""')}"`,
      l.gtin,
      l.production_date,
      l.expiration_date,
      String(l.quantity_commissioned),
      l.status,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `lots-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="space-y-5 pb-8">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <span>{t("breadcrumb")}</span>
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

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={handleExportCsv}
            disabled={filteredItems.length === 0}
            className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Download className="size-3.5" />
            <span>{t("exportCsv")}</span>
          </Button>
          <Button
            asChild
            className="h-9 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
          >
            <Link href="/lots/new">
              <Plus className="size-4" />
              <span>{t("newLot")}</span>
            </Link>
          </Button>
        </div>
      </header>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("kpiTotal")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {rawItems.length}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiTotalHint", { count: filteredItems.length })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("kpiActive")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-600">
            {activeCount}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiActiveHint")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("kpiRecalled")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-rose-600">
            {recalledCount}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiRecalledHint")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("kpiQuantity")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-[#2563EB]">
            {formatQuantity(totalCommissioned, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiQuantityHint")}
          </div>
        </div>
      </div>

      {/* Filter & Search Card */}
      <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-72 flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3.5 size-4 text-slate-400" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="h-9 rounded-xl border-slate-200 bg-slate-50/70 pl-9 text-xs font-medium"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  id: "ALL",
                  label: `${t("allStatuses")} (${rawItems.length})`,
                },
                {
                  id: "ACTIVE",
                  label: `${tStatus("ACTIVE")} (${activeCount})`,
                },
                {
                  id: "RECALLED",
                  label: `${tStatus("RECALLED")} (${recalledCount})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setCursor(undefined);
                  setCursorStack([]);
                }}
                className={cn(
                  "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition",
                  statusFilter === tab.id
                    ? "bg-[#0F172A] text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="w-full space-y-1 sm:w-80">
            <span className="text-[11px] font-semibold text-slate-500">
              {t("filterProduct")}
            </span>
            <Select
              value={productId}
              onValueChange={(value) => {
                setProductId(value);
                setCursor(undefined);
                setCursorStack([]);
              }}
            >
              <SelectTrigger className="h-9 w-full rounded-xl text-xs font-semibold">
                <SelectValue placeholder={t("filterProduct")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{t("allProducts")}</SelectItem>
                {(productsQuery.data?.items ?? []).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} ({p.gtin})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={resetFilters}
            className="h-9 rounded-xl border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            {t("clearFilters")}
          </Button>
        </div>
      </div>

      <ProblemBanner problem={queryProblem} />

      {/* Lots Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              {t("tableTitle")}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-400">
              {t("tableSummary", {
                count: filteredItems.length,
                activeCount,
                recalledCount,
              })}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600">
              <Filter className="size-3.5" />
              <span>
                {statusFilter === "ALL" ? t("allStatuses") : statusFilter}
              </span>
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void lotsQuery.refetch()}
              disabled={lotsQuery.isFetching}
              className="h-8 rounded-lg border-slate-200 text-xs font-bold text-slate-700"
            >
              <RefreshCw
                className={cn(
                  "size-3.5",
                  lotsQuery.isFetching && "animate-spin",
                )}
              />
              <span>{t("refresh")}</span>
            </Button>
          </div>
        </div>

        {lotsQuery.isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-16 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <Layers className="size-6" />
            </span>
            <div className="space-y-1">
              <p className="font-bold text-slate-900">{t("emptyTitle")}</p>
              <p className="text-xs text-slate-500">{t("emptyDescription")}</p>
            </div>
            <Button
              asChild
              size="sm"
              className="rounded-xl bg-[#0F172A] text-white hover:bg-[#1E293B]"
            >
              <Link href="/lots/new">
                <Plus className="size-4" />
                <span>{t("newLot")}</span>
              </Link>
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                <TableHead className="pl-6">{t("columns.lotAi")}</TableHead>
                <TableHead>{t("columns.productGtin")}</TableHead>
                <TableHead>{t("columns.tempBounds")}</TableHead>
                <TableHead>{t("columns.dates")}</TableHead>
                <TableHead className="text-right">
                  {t("columns.quantity")}
                </TableHead>
                <TableHead>{t("columns.status")}</TableHead>
                <TableHead className="pr-6 text-right">
                  {t("columns.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredItems.map((lot) => (
                <TableRow
                  key={lot.id}
                  className="border-b border-slate-100 hover:bg-slate-50/70"
                >
                  <TableCell className="py-4 pl-6">
                    <Link
                      href={`/lots/${lot.id}`}
                      className="font-mono text-xs font-extrabold text-[#2563EB] hover:underline"
                    >
                      {lot.lot_number}
                    </Link>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                      (10) {lot.lot_number}
                    </div>
                  </TableCell>
                  <TableCell className="py-4">
                    <div className="text-xs font-bold text-slate-900">
                      {lot.product_name}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                      (01) {formatGtin14(lot.gtin)}
                    </div>
                  </TableCell>
                  <TableCell className="py-4">
                    <span className="inline-flex rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
                      {formatTemperature(lot.min_temp_celsius, locale)} –{" "}
                      {formatTemperature(lot.max_temp_celsius, locale)}
                    </span>
                  </TableCell>
                  <TableCell className="py-4 font-mono text-xs font-semibold text-slate-700">
                    {lot.production_date} → {lot.expiration_date}
                  </TableCell>
                  <TableCell className="py-4 text-right font-mono text-xs font-extrabold text-slate-900">
                    {formatQuantity(lot.quantity_commissioned, locale)}
                  </TableCell>
                  <TableCell className="py-4">
                    <LotStatusBadge status={lot.status} />
                  </TableCell>
                  <TableCell className="py-4 pr-6 text-right">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 rounded-lg border-slate-200 px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <Link href={`/lots/${lot.id}`}>
                        <span>{t("viewDetail")}</span>
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-3.5 text-xs text-slate-500">
          <div>
            {t("showing", {
              from: filteredItems.length === 0 ? 0 : 1,
              to: filteredItems.length,
            })}
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={String(pageSize)}
              onValueChange={(v) => {
                setPageSize(Number(v));
                setCursor(undefined);
                setCursorStack([]);
              }}
            >
              <SelectTrigger className="h-8 w-28 rounded-lg text-xs font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">{t("perPage10")}</SelectItem>
                <SelectItem value="20">{t("perPage20")}</SelectItem>
                <SelectItem value="50">{t("perPage50")}</SelectItem>
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={cursorStack.length === 0 || lotsQuery.isFetching}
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
              disabled={!nextCursor || lotsQuery.isFetching}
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
        </div>
      </div>

      <p className="text-[11px] font-medium text-slate-400">
        {t("scopeNote", { tenantCode: user?.tenant.code ?? "—" })}
      </p>
    </section>
  );
}
