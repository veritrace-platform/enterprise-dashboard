"use client";

import {
  ArrowRight,
  Download,
  Filter,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useSession } from "@/components/app-shell";
import { ProblemBanner } from "@/components/problem-banner";
import { ActiveStateBadge, RoleBadge } from "@/components/status-badge";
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
import { canManageUsers } from "@/lib/auth/permission";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/utils/format";
import { useUsersQuery } from "../queries";
import type { Role } from "../types";

const ROLE_OPTIONS: readonly Role[] = [
  "ADMIN",
  "WAREHOUSE_MANAGER",
  "DRIVER",
  "INSPECTOR",
];

export function UserListView() {
  const { user } = useSession();
  const locale = useLocale();
  const t = useTranslations("users");
  const tRole = useTranslations("role");
  const tPerm = useTranslations("permissions");

  const [searchInput, setSearchInput] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | Role>("ALL");
  const [activeFilter, setActiveFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");
  const [pageSize, setPageSize] = useState(20);
  const [cursorStack, setCursorStack] = useState<string[]>([]);
  const [cursor, setCursor] = useState<string | undefined>(undefined);

  const allowed = canManageUsers(user);
  const queryFilters = {
    role: roleFilter !== "ALL" ? roleFilter : undefined,
    is_active:
      activeFilter === "ACTIVE"
        ? true
        : activeFilter === "INACTIVE"
          ? false
          : undefined,
    cursor,
    limit: pageSize,
  };

  const usersQuery = useUsersQuery(queryFilters, allowed);
  const rawItems = usersQuery.data?.items ?? [];
  const nextCursor = usersQuery.data?.next_cursor ?? null;
  const queryProblem = isApiError(usersQuery.error)
    ? usersQuery.error.problem
    : null;

  const items = useMemo(() => {
    const keyword = searchInput.trim().toLowerCase();
    if (!keyword) {
      return rawItems;
    }
    return rawItems.filter(
      (item) =>
        item.full_name.toLowerCase().includes(keyword) ||
        item.email.toLowerCase().includes(keyword) ||
        (item.phone ?? "").toLowerCase().includes(keyword),
    );
  }, [rawItems, searchInput]);

  const activeCount = useMemo(
    () => items.filter((u) => u.is_active).length,
    [items],
  );
  const opsCount = useMemo(
    () =>
      items.filter((u) => u.role === "ADMIN" || u.role === "WAREHOUSE_MANAGER")
        .length,
    [items],
  );
  const driverCount = useMemo(
    () => items.filter((u) => u.role === "DRIVER").length,
    [items],
  );

  if (!allowed) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-xs font-bold text-amber-900">
        <Shield className="size-5 text-amber-600" />
        <span>{tPerm("adminRequired")}</span>
      </div>
    );
  }

  function resetPaging() {
    setCursor(undefined);
    setCursorStack([]);
  }

  function handleResetFilters() {
    setSearchInput("");
    setRoleFilter("ALL");
    setActiveFilter("ALL");
    resetPaging();
  }

  function handleNextPage() {
    if (!nextCursor) {
      return;
    }
    setCursorStack((prev) => [...prev, cursor ?? ""]);
    setCursor(nextCursor);
  }

  function handlePrevPage() {
    if (cursorStack.length === 0) {
      return;
    }
    const nextStack = [...cursorStack];
    const prevCursor = nextStack.pop();
    setCursorStack(nextStack);
    setCursor(prevCursor || undefined);
  }

  function handleExportCsv() {
    if (items.length === 0) {
      return;
    }
    const headers = [
      "Full Name",
      "Email",
      "Phone",
      "Role",
      "Status",
      "Last Login",
    ];
    const rows = items.map((u) => [
      `"${u.full_name.replace(/"/g, '""')}"`,
      u.email,
      u.phone ?? "",
      u.role,
      u.is_active ? "ACTIVE" : "INACTIVE",
      u.last_login_at ?? "",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `veritrace-users-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const currentPageNumber = cursorStack.length + 1;
  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    roleFilter !== "ALL" ||
    activeFilter !== "ALL";

  return (
    <section className="space-y-5 pb-8">
      {/* Breadcrumb + Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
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

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={handleExportCsv}
            disabled={items.length === 0}
            className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Download className="size-3.5" />
            {t("exportCsv")}
          </Button>
          <Button
            asChild
            className="h-9 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
          >
            <Link href="/users/new">
              <Plus className="size-3.5" />
              {t("newUser")}
            </Link>
          </Button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">
            {t("kpiTotal")}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {items.length}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiTotalHint")}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">{t("active")}</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-600">
            {activeCount}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiActiveHint")}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">
            {t("kpiManagers")}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#2563EB]">
            {opsCount}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiManagersHint")}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">
            {t("kpiDrivers")}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-sky-600">
            {driverCount}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-400">
            {t("kpiDriversHint")}
          </p>
        </div>
      </div>

      <ProblemBanner problem={queryProblem} />

      {/* Filter & Pill Tabs Bar */}
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[240px] flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchLabel")}
              className="h-9 rounded-xl border-slate-200 bg-slate-50/70 pl-9 text-xs font-medium"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44">
              <Select
                value={activeFilter}
                onValueChange={(value) => {
                  setActiveFilter(value as "ALL" | "ACTIVE" | "INACTIVE");
                  resetPaging();
                }}
              >
                <SelectTrigger className="h-9 rounded-xl border-slate-200 text-xs font-semibold">
                  <SelectValue placeholder={t("filterStatus")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{t("filterAllStatuses")}</SelectItem>
                  <SelectItem value="ACTIVE">{t("active")}</SelectItem>
                  <SelectItem value="INACTIVE">{t("inactive")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
                className="h-9 rounded-xl border-slate-200 px-3 text-xs font-bold text-slate-600"
              >
                <Filter className="size-3.5" />
                {t("clearFilters")}
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void usersQuery.refetch()}
              disabled={usersQuery.isFetching}
              className="h-9 rounded-xl border-slate-200 px-3 text-xs font-bold text-slate-700"
            >
              <RefreshCw
                className={cn(
                  "size-3.5",
                  usersQuery.isFetching && "animate-spin",
                )}
              />
              {t("refresh")}
            </Button>
          </div>
        </div>

        {/* Role Pill Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setRoleFilter("ALL");
              resetPaging();
            }}
            className={cn(
              "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition",
              roleFilter === "ALL"
                ? "bg-[#0F172A] text-white shadow-xs"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
            )}
          >
            {t("filterAllRoles")}
          </button>
          {ROLE_OPTIONS.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => {
                setRoleFilter(role);
                resetPaging();
              }}
              className={cn(
                "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition",
                roleFilter === role
                  ? "bg-[#0F172A] text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
              )}
            >
              {tRole(role)}
            </button>
          ))}
        </div>
      </div>

      {/* Data Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold text-slate-900">
              {t("tableTitle")}
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-600">
              {items.length}
            </span>
          </div>
          <p className="text-xs font-medium text-slate-400">
            {t("tableScope", { tenantCode: user?.tenant.code ?? "—" })}
          </p>
        </div>

        {usersQuery.isLoading ? (
          <div className="space-y-3 p-6">
            <div className="h-11 animate-pulse rounded-xl bg-slate-100" />
            <div className="h-11 animate-pulse rounded-xl bg-slate-100" />
            <div className="h-11 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Users className="size-6" />
            </div>
            <p className="mt-1 text-sm font-bold text-slate-800">
              {t("emptyTitle")}
            </p>
            <p className="max-w-sm text-xs font-medium text-slate-500">
              {t("emptyDescription")}
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-500 uppercase hover:bg-slate-50/80">
                <TableHead className="pl-6">{t("columns.name")}</TableHead>
                <TableHead>{t("columns.email")}</TableHead>
                <TableHead>{t("columns.phone")}</TableHead>
                <TableHead>{t("columns.role")}</TableHead>
                <TableHead>{t("columns.status")}</TableHead>
                <TableHead>{t("columns.lastLogin")}</TableHead>
                <TableHead className="pr-6 text-right">
                  {t("columns.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const lastLogin = formatDateTime(item.last_login_at, locale);
                const initials = item.full_name
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0]?.toUpperCase() ?? "")
                  .join("");
                return (
                  <TableRow
                    key={item.id}
                    className="border-b border-slate-100 hover:bg-slate-50/70"
                  >
                    <TableCell className="pl-6">
                      <div className="flex items-center gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-extrabold text-slate-700">
                          {initials || "U"}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            {item.full_name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-400">
                            ID: {item.id.slice(0, 8)}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-slate-700">
                      {item.email}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-500">
                      {item.phone ?? "—"}
                    </TableCell>
                    <TableCell>
                      <RoleBadge role={item.role} label={tRole(item.role)} />
                    </TableCell>
                    <TableCell>
                      <ActiveStateBadge
                        active={item.is_active}
                        activeLabel={t("active")}
                        inactiveLabel={t("inactive")}
                      />
                    </TableCell>
                    <TableCell
                      className="text-xs font-medium text-slate-500"
                      title={lastLogin.tooltip}
                    >
                      {lastLogin.display}
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-lg border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Link href={`/users/${item.id}`}>
                          {t("edit")}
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

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>{t("rowsPerPage")}</span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => {
                setPageSize(Number(val));
                resetPaging();
              }}
            >
              <SelectTrigger className="h-8 w-[84px] rounded-lg border-slate-200 text-xs font-bold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">{t("perPage10")}</SelectItem>
                <SelectItem value="20">{t("perPage20")}</SelectItem>
                <SelectItem value="50">{t("perPage50")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrevPage}
              disabled={cursorStack.length === 0}
              className="h-8 rounded-lg border-slate-200 px-3 text-xs font-bold"
            >
              {t("previous")}
            </Button>
            <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 px-2.5 font-mono text-xs font-extrabold text-[#2563EB]">
              {currentPageNumber}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleNextPage}
              disabled={!nextCursor}
              className="h-8 rounded-lg border-slate-200 px-3 text-xs font-bold"
            >
              {t("next")}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
