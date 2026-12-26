"use client";

import { TrendingUp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import {
  DoorOpenTag,
  useColdChainFormat,
  useNow,
  useWarningsQuery,
  WarningOutcomeBadge,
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

type StateFilter = "all" | "open" | "closed";

export function WarningsPanel({ search }: { search: string }) {
  const locale = useLocale();
  const t = useTranslations("alerts");
  const format = useColdChainFormat();
  const now = useNow(15_000);
  const [state, setState] = useState<StateFilter>("all");
  const pagination = useCursorPagination();
  const query = useWarningsQuery({
    state: state === "all" ? undefined : state,
    cursor: pagination.cursor,
    limit: 20,
  });
  const warnings = (query.data?.items ?? []).filter((warning) =>
    matchesAlertSearch(warning, search),
  );

  return (
    <AlertPanel
      title={t("warningsTitle")}
      subtitle={t("warningsSubtitle")}
      icon={TrendingUp}
      tone="amber"
      query={query}
      isEmpty={warnings.length === 0}
      emptyText={t("emptyWarnings")}
      pagination={pagination}
      nextCursor={query.data?.next_cursor}
      filters={
        <FilterPills
          label={t("columns.state")}
          value={state}
          onChange={(value) => {
            setState(value);
            pagination.reset();
          }}
          options={[
            { value: "all", label: t("filters.all") },
            { value: "open", label: t("filters.open") },
            { value: "closed", label: t("filters.closed") },
          ]}
        />
      }
    >
      <Table>
        <AlertTableHeader
          columns={[
            t("columns.shipment"),
            t("columns.productLot"),
            t("columns.outcome"),
            t("columns.forecast"),
            t("columns.leadTime"),
            t("columns.issuedAt"),
            t("columns.actions"),
          ]}
        />
        <TableBody>
          {warnings.map((warning) => {
            const issued = formatDateTime(warning.issued_at, locale);
            return (
              <TableRow
                key={warning.id}
                className="border-b border-slate-100 hover:bg-slate-50/70"
              >
                <TableCell className="py-4 pl-6">
                  <ShipmentCell
                    shipmentId={warning.shipment_id}
                    sscc={warning.sscc}
                    deviceId={warning.device_id}
                  />
                </TableCell>
                <TableCell className="py-4">
                  <ProductCell
                    name={warning.product_name}
                    lotNumber={warning.lot_number}
                  />
                </TableCell>
                <TableCell className="py-4">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <WarningOutcomeBadge outcome={warning.outcome} />
                    {warning.door_open && <DoorOpenTag />}
                  </span>
                </TableCell>
                <TableCell className="py-4 text-xs font-semibold text-slate-700">
                  {warning.outcome === null
                    ? format.expectation(warning, now)
                    : t("forecastBound", {
                        bound: format.celsius(warning.bound_celsius),
                      })}
                  <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                    {format.celsius(warning.temperature_celsius)},{" "}
                    {format.trend(warning)}
                  </div>
                </TableCell>
                <TableCell className="py-4 text-xs font-bold text-slate-900">
                  {warning.lead_time_seconds === null
                    ? "—"
                    : format.duration(warning.lead_time_seconds)}
                </TableCell>
                <TableCell
                  className="py-4 text-xs font-medium text-slate-500"
                  title={issued.tooltip}
                >
                  {issued.display}
                </TableCell>
                <TableCell className="py-4 pr-6 text-right">
                  <ViewShipmentButton shipmentId={warning.shipment_id} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </AlertPanel>
  );
}
