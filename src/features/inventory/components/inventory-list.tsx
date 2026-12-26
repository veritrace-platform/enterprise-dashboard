"use client";

import {
  ArrowRight,
  Boxes,
  Download,
  Filter,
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
import { useLocationsQuery } from "@/features/locations";
import { useLotsQuery } from "@/features/lots";
import { Link } from "@/i18n/navigation";
import { isApiError } from "@/lib/api/errors";
import { canCommissionLot, canCreateShipment } from "@/lib/auth/permission";
import { formatGtin14 } from "@/lib/gs1/check-digit";
import { formatGln } from "@/lib/gs1/gln";
import { cn } from "@/lib/utils";
import { formatDateTime, formatQuantity } from "@/utils/format";
import { useInventoryQuery } from "../queries";

export function InventoryListView() {
  const { user } = useSession();
  const locale = useLocale();
  const t = useTranslations("inventory");
  const tStatus = useTranslations("status");
  const tPerm = useTranslations("permissions");

  const [locationId, setLocationId] = useState("ALL");
  const [lotId, setLotId] = useState("ALL");
  const [statusTab, setStatusTab] = useState<"ALL" | "ACTIVE" | "RECALLED">(
    "ALL",
  );
  const [searchInput, setSearchInput] = useState("");
  const [pageSize, setPageSize] = useState(20);
  const [cursorStack, setCursorStack] = useState<string[]>([]);
  const [cursor, setCursor] = useState<string | undefined>(undefined);

  const allowed = canCommissionLot(user);
  const locationsQuery = useLocationsQuery({ limit: 100 }, allowed);
  const lotsQuery = useLotsQuery({ limit: 100 }, allowed);
  const inventoryQuery = useInventoryQuery(
    {
      location_id: locationId !== "ALL" ? locationId : undefined,
      lot_id: lotId !== "ALL" ? lotId : undefined,
      cursor,
      limit: pageSize,
    },
    allowed,
  );

  const rawItems = inventoryQuery.data?.items ?? [];
  const nextCursor = inventoryQuery.data?.next_cursor ?? null;
  const queryProblem = isApiError(inventoryQuery.error)
    ? inventoryQuery.error.problem
    : null;
  const createShipmentPerm = canCreateShipment(user);

  const filteredItems = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return rawItems.filter((bal) => {
      if (statusTab !== "ALL" && bal.lot.status !== statusTab) {
        return false;
      }
      if (q) {
        return (
          bal.lot.lot_number.toLowerCase().includes(q) ||
          bal.lot.product_name.toLowerCase().includes(q) ||
          bal.lot.gtin.includes(q) ||
          bal.location.name.toLowerCase().includes(q) ||
          bal.location.gln.includes(q)
        );
      }
      return true;
    });
  }, [rawItems, searchInput, statusTab]);

  const totalOnHand = useMemo(
    () => filteredItems.reduce((sum, b) => sum + b.quantity_on_hand, 0),
    [filteredItems],
  );
  const uniqueLocationsCount = useMemo(
    () => new Set(rawItems.map((b) => b.location.id)).size,
    [rawItems],
  );
  const activeBalancesCount = useMemo(
    () => rawItems.filter((b) => b.lot.status === "ACTIVE").length,
    [rawItems],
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
    setLocationId("ALL");
    setLotId("ALL");
    setStatusTab("ALL");
    setSearchInput("");
    setCursor(undefined);
    setCursorStack([]);
  }

  function handleExportCsv() {
    if (filteredItems.length === 0) return;
    const headers = [
      "Location Name",
      "Location GLN",
      "Lot Number",
      "Product",
      "GTIN-14",
      "Expiration Date",
      "Status",
      "Quantity On Hand",
    ];
    const rows = filteredItems.map((b) => [
      `"${b.location.name.replace(/"/g, '""')}"`,
      b.location.gln,
      b.lot.lot_number,
      `"${b.lot.product_name.replace(/"/g, '""')}"`,
      b.lot.gtin,
      b.lot.expiration_date,
      b.lot.status,
      String(b.quantity_on_hand),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `inventory-${new Date().toISOString().slice(0, 10)}.csv`;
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
          {createShipmentPerm.allowed && (
            <Button
              asChild
              className="h-9 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
            >
              <Link href="/shipments/new">
                <Plus className="size-4" />
                <span>{t("createShipment")}</span>
              </Link>
            </Button>
          )}
        </div>
      </header>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("kpiRows")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {rawItems.length}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiRowsHint", { count: filteredItems.length })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("kpiTotal")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-[#2563EB]">
            {formatQuantity(totalOnHand, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiTotalHint")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("kpiLocations")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {uniqueLocationsCount}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiLocationsHint")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("kpiShippable")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-600">
            {activeBalancesCount}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiShippableHint")}
          </div>
        </div>
      </div>

      {/* Filter & Search Box */}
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
                { id: "ALL", label: t("tabAll", { count: rawItems.length }) },
                {
                  id: "ACTIVE",
                  label: `${tStatus("ACTIVE")} (${activeBalancesCount})`,
                },
                {
                  id: "RECALLED",
                  label: `${tStatus("RECALLED")} (${rawItems.length - activeBalancesCount})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                className={cn(
                  "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition",
                  statusTab === tab.id
                    ? "bg-[#0F172A] text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-500">
              {t("filterLocation")}
            </span>
            <Select
              value={locationId}
              onValueChange={(value) => {
                setLocationId(value);
                setCursor(undefined);
                setCursorStack([]);
              }}
            >
              <SelectTrigger className="h-9 w-full rounded-xl text-xs font-semibold">
                <SelectValue placeholder={t("filterLocation")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{t("allLocations")}</SelectItem>
                {(locationsQuery.data?.items ?? []).map((loc) => (
                  <SelectItem key={loc.id} value={loc.id}>
                    {loc.name} ({loc.gln})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-500">
              {t("filterLot")}
            </span>
            <Select
              value={lotId}
              onValueChange={(value) => {
                setLotId(value);
                setCursor(undefined);
                setCursorStack([]);
              }}
            >
              <SelectTrigger className="h-9 w-full rounded-xl text-xs font-semibold">
                <SelectValue placeholder={t("filterLot")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{t("allLots")}</SelectItem>
                {(lotsQuery.data?.items ?? []).map((lot) => (
                  <SelectItem key={lot.id} value={lot.id}>
                    {lot.lot_number} — {lot.product_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-end justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={resetFilters}
              className="h-9 w-full rounded-xl border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 sm:w-auto"
            >
              {t("clearFilters")}
            </Button>
          </div>
        </div>
      </div>

      <ProblemBanner problem={queryProblem} />

      {/* Inventory Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              {t("tableTitle")}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-400">
              {t("tableSummary", {
                count: filteredItems.length,
                totalOnHand: formatQuantity(totalOnHand, locale),
              })}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600">
              <Filter className="size-3.5" />
              <span>{statusTab === "ALL" ? t("allStatuses") : statusTab}</span>
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void inventoryQuery.refetch()}
              disabled={inventoryQuery.isFetching}
              className="h-8 rounded-lg border-slate-200 text-xs font-bold text-slate-700"
            >
              <RefreshCw
                className={cn(
                  "size-3.5",
                  inventoryQuery.isFetching && "animate-spin",
                )}
              />
              <span>{t("refresh")}</span>
            </Button>
          </div>
        </div>

        {inventoryQuery.isLoading ? (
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
              <Boxes className="size-6" />
            </span>
            <div className="space-y-1">
              <p className="font-bold text-slate-900">{t("emptyTitle")}</p>
              <p className="text-xs text-slate-500">{t("emptyDescription")}</p>
            </div>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                <TableHead className="pl-6">
                  {t("columns.locationGln")}
                </TableHead>
                <TableHead>{t("columns.lotAi")}</TableHead>
                <TableHead>{t("columns.productGtin")}</TableHead>
                <TableHead>{t("columns.expiration")}</TableHead>
                <TableHead>{t("columns.status")}</TableHead>
                <TableHead className="text-right">
                  {t("columns.onHand")}
                </TableHead>
                <TableHead className="pr-6 text-right">
                  {t("columns.updatedAt")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredItems.map((bal) => {
                const updated = formatDateTime(bal.updated_at, locale);
                return (
                  <TableRow
                    key={`${bal.location.id}-${bal.lot.id}`}
                    className="border-b border-slate-100 hover:bg-slate-50/70"
                  >
                    <TableCell className="py-4 pl-6">
                      <div className="text-xs font-bold text-slate-900">
                        {bal.location.name}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                        GLN: {formatGln(bal.location.gln)}
                      </div>
                    </TableCell>
                    <TableCell className="py-4">
                      <Link
                        href={`/lots/${bal.lot.id}`}
                        className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-[#2563EB] hover:underline"
                      >
                        <span>{bal.lot.lot_number}</span>
                        <ArrowRight className="size-3" />
                      </Link>
                    </TableCell>
                    <TableCell className="py-4">
                      <div className="text-xs font-bold text-slate-900">
                        {bal.lot.product_name}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                        (01) {formatGtin14(bal.lot.gtin)}
                      </div>
                    </TableCell>
                    <TableCell className="py-4 font-mono text-xs font-semibold text-slate-700">
                      {bal.lot.expiration_date}
                    </TableCell>
                    <TableCell className="py-4">
                      <LotStatusBadge status={bal.lot.status} />
                    </TableCell>
                    <TableCell className="py-4 text-right font-mono text-xs font-extrabold text-slate-900">
                      {formatQuantity(bal.quantity_on_hand, locale)}
                    </TableCell>
                    <TableCell
                      className="py-4 pr-6 text-right text-xs font-medium text-slate-500"
                      title={updated.tooltip}
                    >
                      {updated.display}
                    </TableCell>
                  </TableRow>
                );
              })}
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
              disabled={cursorStack.length === 0 || inventoryQuery.isFetching}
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
              disabled={!nextCursor || inventoryQuery.isFetching}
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
