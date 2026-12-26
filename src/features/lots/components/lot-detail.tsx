"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Boxes,
  Plus,
  Shield,
  ShieldAlert,
  Thermometer,
  Truck,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useSession } from "@/components/app-shell";
import { ProblemBanner } from "@/components/problem-banner";
import { LotStatusBadge, ShipmentStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useInventoryQuery } from "@/features/inventory";
import { RecallLotDialog } from "@/features/recall";
import { useShipmentsQuery } from "@/features/shipments";
import { Link } from "@/i18n/navigation";
import { isApiError } from "@/lib/api/errors";
import {
  canCommissionLot,
  canCreateShipment,
  canRecallLot,
} from "@/lib/auth/permission";
import { formatGtin14 } from "@/lib/gs1/check-digit";
import { formatGln } from "@/lib/gs1/gln";
import { formatSscc } from "@/lib/gs1/sscc";
import {
  formatDateTime,
  formatQuantity,
  formatTemperature,
} from "@/utils/format";
import { useLotDetailQuery } from "../queries";

export function LotDetailView({ lotId }: { lotId: string }) {
  const { user } = useSession();
  const locale = useLocale();
  const t = useTranslations("lots");
  const tPerm = useTranslations("permissions");

  const [recallOpen, setRecallOpen] = useState(false);
  const [recalledCount, setRecalledCount] = useState<number | null>(null);

  const allowed = canCommissionLot(user);
  const lotQuery = useLotDetailQuery(lotId, allowed);
  const inventoryQuery = useInventoryQuery(
    { lot_id: lotId, limit: 50 },
    allowed && Boolean(lotId),
  );
  const shipmentsQuery = useShipmentsQuery(
    { lot_id: lotId, limit: 50 },
    allowed && Boolean(lotId),
  );

  const balances = inventoryQuery.data?.items ?? [];
  const shipments = shipmentsQuery.data?.items ?? [];
  const totalRemaining = useMemo(
    () => balances.reduce((sum, b) => sum + b.quantity_on_hand, 0),
    [balances],
  );

  if (!allowed) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-xs font-bold text-amber-900">
        <Shield className="size-5 text-amber-600" />
        <span>{tPerm("operationalRoleRequired")}</span>
      </div>
    );
  }

  if (lotQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
          <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      </div>
    );
  }

  if (lotQuery.error || !lotQuery.data) {
    return (
      <div className="space-y-4">
        <Link
          href="/lots"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="size-3.5" />
          {t("backToList")}
        </Link>
        <ProblemBanner
          problem={isApiError(lotQuery.error) ? lotQuery.error.problem : null}
        />
      </div>
    );
  }

  const lot = lotQuery.data;
  const recallPerm = canRecallLot(user, lot);
  const shipPerm = canCreateShipment(user, lot);

  return (
    <section className="space-y-5 pb-10">
      {/* Breadcrumb & Top Bar */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <Link href="/lots" className="hover:text-slate-700">
              {t("breadcrumb")}
            </Link>
            <span>›</span>
            <span className="font-mono text-[#2563EB]">{lot.lot_number}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-extrabold tracking-tight text-slate-900">
              {t("detail.title", { lotNumber: lot.lot_number })}
            </h1>
            <LotStatusBadge status={lot.status} />
          </div>
          <p className="mt-0.5 text-sm font-medium text-slate-500">
            {lot.product_name} ·{" "}
            <span className="font-mono text-xs font-bold text-slate-700">
              (01) {formatGtin14(lot.gtin)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {shipPerm.allowed && totalRemaining > 0 && (
            <Button
              asChild
              className="h-9 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
            >
              <Link href="/shipments/new">
                <Plus className="size-4" />
                <span>{t("detail.createShipment")}</span>
              </Link>
            </Button>
          )}
          {recallPerm.allowed && (
            <Button
              type="button"
              onClick={() => setRecallOpen(true)}
              className="h-9 gap-1.5 rounded-xl bg-rose-700 px-4 text-xs font-extrabold text-white hover:bg-rose-800"
            >
              <AlertTriangle className="size-4" />
              <span>{t("recall.button")}</span>
            </Button>
          )}
        </div>
      </header>

      {recalledCount !== null && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs font-bold text-rose-900"
        >
          <ShieldAlert className="size-5 shrink-0 text-rose-700" />
          <span>{t("recall.completedBanner", { count: recalledCount })}</span>
        </div>
      )}

      {lot.status === "RECALLED" && (
        <div className="flex items-center gap-3 rounded-2xl border-2 border-rose-500 bg-rose-950 p-4 text-xs font-bold text-white shadow-xs">
          <ShieldAlert className="size-5 shrink-0 text-rose-300" />
          <span>
            {t("recall.lockedNotice", {
              time: formatDateTime(lot.recalled_at, locale).display,
            })}
          </span>
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("detail.commissionedQty")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {formatQuantity(lot.quantity_commissioned, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("detail.producedOn", { productionDate: lot.production_date })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("detail.onHandNow")}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-600">
            {formatQuantity(totalRemaining, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("detail.atLocations", { count: balances.length })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">
            {t("detail.expirationDate")}
          </div>
          <div className="mt-1.5 font-mono text-xl font-extrabold text-slate-900">
            {lot.expiration_date}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("detail.expirationAi")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Thermometer className="size-3.5 text-[#2563EB]" />
            <span>{t("detail.tempBounds")}</span>
          </div>
          <div className="mt-1.5 font-mono text-xl font-extrabold text-[#2563EB]">
            {formatTemperature(lot.min_temp_celsius, locale)} –{" "}
            {formatTemperature(lot.max_temp_celsius, locale)}
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-400">
            {t("detail.usedByShipments", { count: shipments.length })}
          </div>
        </div>
      </div>

      {/* 2-Column Balances & Shipments Tables */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
            <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
              <Boxes className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                {t("detail.balancesTitle")}
              </h2>
              <p className="text-xs font-medium text-slate-400">
                {t("detail.balancesHint", { count: balances.length })}
              </p>
            </div>
          </div>

          {balances.length === 0 ? (
            <p className="px-6 py-12 text-center text-xs font-medium text-slate-400">
              {t("detail.noBalances")}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  <TableHead className="pl-6">{t("detail.location")}</TableHead>
                  <TableHead>{t("detail.gln")}</TableHead>
                  <TableHead className="pr-6 text-right">
                    {t("detail.onHand")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {balances.map((b) => (
                  <TableRow
                    key={b.location.id}
                    className="border-b border-slate-100 hover:bg-slate-50/70"
                  >
                    <TableCell className="py-3.5 pl-6 text-xs font-bold text-slate-900">
                      {b.location.name}
                    </TableCell>
                    <TableCell className="py-3.5 font-mono text-xs text-slate-500">
                      {formatGln(b.location.gln)}
                    </TableCell>
                    <TableCell className="py-3.5 pr-6 text-right font-mono text-xs font-extrabold text-slate-900">
                      {formatQuantity(b.quantity_on_hand, locale)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
            <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
              <Truck className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                {t("detail.shipmentsTitle")}
              </h2>
              <p className="text-xs font-medium text-slate-400">
                {t("detail.shipmentsHint", { count: shipments.length })}
              </p>
            </div>
          </div>

          {shipments.length === 0 ? (
            <p className="px-6 py-12 text-center text-xs font-medium text-slate-400">
              {t("detail.noShipments")}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  <TableHead className="pl-6">SSCC-18</TableHead>
                  <TableHead>{t("detail.route")}</TableHead>
                  <TableHead className="text-right">
                    {t("detail.qty")}
                  </TableHead>
                  <TableHead>{t("detail.status")}</TableHead>
                  <TableHead className="pr-6 text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {shipments.map((s) => (
                  <TableRow
                    key={s.id}
                    className="border-b border-slate-100 hover:bg-slate-50/70"
                  >
                    <TableCell className="py-3.5 pl-6">
                      <Link
                        href={`/shipments/${s.id}`}
                        className="font-mono text-xs font-extrabold text-[#2563EB] hover:underline"
                      >
                        {formatSscc(s.sscc)}
                      </Link>
                    </TableCell>
                    <TableCell className="py-3.5 text-xs font-semibold text-slate-700">
                      {s.origin.name} → {s.destination.name}
                    </TableCell>
                    <TableCell className="py-3.5 text-right font-mono text-xs font-extrabold text-slate-900">
                      {formatQuantity(s.quantity, locale)}
                    </TableCell>
                    <TableCell className="py-3.5">
                      <ShipmentStatusBadge status={s.status} />
                    </TableCell>
                    <TableCell className="py-3.5 pr-6 text-right">
                      <Link
                        href={`/shipments/${s.id}`}
                        className="inline-flex items-center text-slate-400 hover:text-[#2563EB]"
                      >
                        <ArrowRight className="size-4" />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      <RecallLotDialog
        open={recallOpen}
        lotId={lot.id}
        lotNumber={lot.lot_number}
        onClose={() => setRecallOpen(false)}
        onRecalled={(count) => setRecalledCount(count)}
      />
    </section>
  );
}
