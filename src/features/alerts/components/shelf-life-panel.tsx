"use client";

import { CalendarClock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import {
  ShelfLifeBadge,
  useColdChainFormat,
  useShelfLifeAlertsQuery,
} from "@/features/cold-chain";
import { useCursorPagination } from "@/hooks/use-cursor-pagination";
import { formatDateTime } from "@/utils/format";
import {
  AlertPanel,
  AlertTableHeader,
  FilterPills,
  ProductCell,
  ShipmentCell,
  ViewShipmentButton,
} from "./alert-panel";
import { matchesAlertSearch } from "./search";

type StatusFilter = "all" | "REDUCED" | "EXPIRED";

export function ShelfLifePanel({ search }: { search: string }) {
  const locale = useLocale();
  const t = useTranslations("alerts");
  const tShelfLife = useTranslations("coldChain.shelfLifeStatus");
  const tExposure = useTranslations("coldChain.exposure");
  const format = useColdChainFormat();
  const [status, setStatus] = useState<StatusFilter>("all");
  const pagination = useCursorPagination();
  const query = useShelfLifeAlertsQuery({
    status: status === "all" ? undefined : status,
    cursor: pagination.cursor,
    limit: 20,
  });
  const alerts = (query.data?.items ?? []).filter((alert) =>
    matchesAlertSearch(alert, search),
  );

  return (
    <AlertPanel
      title={t("shelfLifeTitle")}
      subtitle={t("shelfLifeSubtitle")}
      icon={CalendarClock}
      tone="amber"
      query={query}
      isEmpty={alerts.length === 0}
      emptyText={t("emptyShelfLife")}
      pagination={pagination}
      nextCursor={query.data?.next_cursor}
      filters={
        <FilterPills
          label={t("columns.state")}
          value={status}
          onChange={(value) => {
            setStatus(value);
            pagination.reset();
          }}
          options={[
            { value: "all", label: t("filters.all") },
            { value: "REDUCED", label: tShelfLife("REDUCED") },
            { value: "EXPIRED", label: tShelfLife("EXPIRED") },
          ]}
        />
      }
    >
      <Table>
        <AlertTableHeader
          columns={[
            t("columns.shipment"),
            t("columns.productLot"),
            t("columns.state"),
            t("columns.shelfLifeLoss"),
            t("columns.expiration"),
            t("columns.assessedAt"),
            t("columns.actions"),
          ]}
        />
        <TableBody>
          {alerts.map((alert) => {
            const assessed = formatDateTime(alert.assessed_at, locale);
            return (
              <TableRow
                key={alert.id}
                className="border-b border-slate-100 hover:bg-slate-50/70"
              >
                <TableCell className="py-4 pl-6">
                  <ShipmentCell
                    shipmentId={alert.shipment_id}
                    sscc={alert.sscc}
                  />
                </TableCell>
                <TableCell className="py-4">
                  <ProductCell
                    name={alert.product_name}
                    lotNumber={alert.lot_number}
                  />
                </TableCell>
                <TableCell className="py-4">
                  <ShelfLifeBadge status={alert.status} />
                </TableCell>
                <TableCell className="py-4 text-xs font-bold text-slate-900">
                  {tExposure("lossValue", {
                    hours: format.number(alert.shelf_life_loss_hours, 2),
                    percent: format.number(alert.shelf_life_loss_percent, 2),
                  })}
                </TableCell>
                <TableCell className="py-4 text-xs font-bold text-slate-900">
                  {format.calendarDate(alert.estimated_expiration_date)}
                  <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                    {tExposure("labelExpiration", {
                      date: format.calendarDate(alert.label_expiration_date),
                    })}
                  </div>
                </TableCell>
                <TableCell
                  className="py-4 text-xs font-medium text-slate-500"
                  title={assessed.tooltip}
                >
                  {assessed.display}
                </TableCell>
                <TableCell className="py-4 pr-6 text-right">
                  <ViewShipmentButton shipmentId={alert.shipment_id} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </AlertPanel>
  );
}
