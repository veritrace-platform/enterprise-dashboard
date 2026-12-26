"use client";

import {
  ArrowRight,
  Download,
  Filter,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Shield,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useSession } from "@/components/app-shell";
import { ProblemBanner } from "@/components/problem-banner";
import { ActiveStateBadge } from "@/components/status-badge";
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
import { Link } from "@/i18n/navigation";
import { isApiError } from "@/lib/api/errors";
import { canManageLocations, canManageProducts } from "@/lib/auth/permission";
import { formatGln } from "@/lib/gs1/gln";
import { cn } from "@/lib/utils";
import { useLocationsQuery } from "../queries";

export function LocationListView() {
  const { user } = useSession();
  const t = useTranslations("locations");
  const tPerm = useTranslations("permissions");

  const [activeFilter, setActiveFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [pageSize, setPageSize] = useState(20);
  const [cursorStack, setCursorStack] = useState<string[]>([]);
  const [cursor, setCursor] = useState<string | undefined>(undefined);

  const canView = canManageProducts(user);
  const canEdit = canManageLocations(user);

  const locationsQuery = useLocationsQuery(
    {
      is_active:
        activeFilter === "ACTIVE"
          ? true
          : activeFilter === "INACTIVE"
            ? false
            : undefined,
      cursor,
      limit: pageSize,
    },
    canView,
  );

  const rawItems = locationsQuery.data?.items ?? [];
  const nextCursor = locationsQuery.data?.next_cursor ?? null;
  const queryProblem = isApiError(locationsQuery.error)
    ? locationsQuery.error.problem
    : null;

  const filteredItems = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (!q) return rawItems;
    return rawItems.filter(
      (loc) =>
        loc.gln.includes(q) ||
        loc.name.toLowerCase().includes(q) ||
        loc.city.toLowerCase().includes(q) ||
        loc.address.toLowerCase().includes(q),
    );
  }, [rawItems, searchInput]);

  const activeCount = useMemo(
    () => rawItems.filter((l) => l.is_active).length,
    [rawItems],
  );
  const hqCount = useMemo(
    () => rawItems.filter((l) => l.is_headquarters).length,
    [rawItems],
  );
  const avgRadius = useMemo(() => {
    if (rawItems.length === 0) return 0;
    const sum = rawItems.reduce((acc, l) => acc + l.geo_fence_radius_meters, 0);
    return Math.round(sum / rawItems.length);
  }, [rawItems]);

  if (!canView) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-xs font-bold text-amber-900">
        <Shield className="size-5 text-amber-600" />
        <span>{tPerm("operationalRoleRequired")}</span>
      </div>
    );
  }

  function handleExportCsv() {
    if (filteredItems.length === 0) return;
    const headers = [
      "GLN-13",
      "Name",
      "Address",
      "City",
      "Country",
      "Latitude",
      "Longitude",
      "GeoFence (m)",
      "Status",
    ];
    const rows = filteredItems.map((l) => [
      l.gln,
      `"${l.name.replace(/"/g, '""')}"`,
      `"${l.address.replace(/"/g, '""')}"`,
      `"${l.city.replace(/"/g, '""')}"`,
      l.country_code,
      String(l.latitude),
      String(l.longitude),
      String(l.geo_fence_radius_meters),
      l.is_active ? "ACTIVE" : "INACTIVE",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `locations-${new Date().toISOString().slice(0, 10)}.csv`;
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
          {canEdit && (
            <Button
              asChild
              className="h-9 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
            >
              <Link href="/catalog/locations/new">
                <Plus className="size-4" />
                <span>{t("newLocation")}</span>
              </Link>
            </Button>
          )}
        </div>
      </header>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("kpiTotal")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {rawItems.length}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiTotalHint", {
              gs1CompanyPrefix: user?.tenant.gs1_company_prefix ?? "—",
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("active")}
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
            {t("kpiHq")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-[#2563EB]">
            {hqCount}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiHqHint")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("kpiRadius")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {avgRadius}m
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiRadiusHint")}
          </div>
        </div>
      </div>

      {/* Filter & Search Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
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
              { id: "ALL", label: t("filterAll") },
              { id: "ACTIVE", label: t("active") },
              { id: "INACTIVE", label: t("inactive") },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveFilter(tab.id);
                setCursor(undefined);
                setCursorStack([]);
              }}
              className={cn(
                "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition",
                activeFilter === tab.id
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

      {/* Locations Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              {t("tableTitle")}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-400">
              {t("tableSummary", { count: filteredItems.length, activeCount })}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600">
              <Filter className="size-3.5" />
              <span>
                {activeFilter === "ALL"
                  ? t("filterAll")
                  : activeFilter === "ACTIVE"
                    ? t("active")
                    : t("inactive")}
              </span>
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void locationsQuery.refetch()}
              disabled={locationsQuery.isFetching}
              className="h-8 rounded-lg border-slate-200 text-xs font-bold text-slate-700"
            >
              <RefreshCw
                className={cn(
                  "size-3.5",
                  locationsQuery.isFetching && "animate-spin",
                )}
              />
              <span>{t("refresh")}</span>
            </Button>
          </div>
        </div>

        {locationsQuery.isLoading ? (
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
              <MapPin className="size-6" />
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
                <TableHead className="pl-6">{t("columns.glnAi")}</TableHead>
                <TableHead>{t("columns.name")}</TableHead>
                <TableHead>{t("columns.addressAndPosition")}</TableHead>
                <TableHead>{t("columns.geofence")}</TableHead>
                <TableHead>{t("columns.status")}</TableHead>
                <TableHead className="pr-6 text-right">
                  {t("columns.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredItems.map((loc) => (
                <TableRow
                  key={loc.id}
                  className="border-b border-slate-100 hover:bg-slate-50/70"
                >
                  <TableCell className="py-4 pl-6">
                    <Link
                      href={`/catalog/locations/${loc.id}`}
                      className="font-mono text-xs font-extrabold text-[#2563EB] hover:underline"
                    >
                      {formatGln(loc.gln)}
                    </Link>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                      (414) {loc.gln}
                    </div>
                  </TableCell>
                  <TableCell className="py-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                      <span>{loc.name}</span>
                      {loc.is_headquarters && (
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#2563EB]">
                          {t("hqBadge")}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="py-4">
                    <div className="text-xs font-medium text-slate-700">
                      {loc.address}, {loc.city} ({loc.country_code})
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                      {loc.latitude.toFixed(6)}, {loc.longitude.toFixed(6)}
                    </div>
                  </TableCell>
                  <TableCell className="py-4">
                    <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-700">
                      {loc.geo_fence_radius_meters} m
                    </span>
                  </TableCell>
                  <TableCell className="py-4">
                    <ActiveStateBadge
                      active={loc.is_active}
                      activeLabel={t("active")}
                      inactiveLabel={t("inactive")}
                    />
                  </TableCell>
                  <TableCell className="py-4 pr-6 text-right">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 rounded-lg border-slate-200 px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <Link href={`/catalog/locations/${loc.id}`}>
                        <span>{canEdit ? t("edit") : t("view")}</span>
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
              disabled={cursorStack.length === 0 || locationsQuery.isFetching}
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
              disabled={!nextCursor || locationsQuery.isFetching}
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
    </section>
  );
}
