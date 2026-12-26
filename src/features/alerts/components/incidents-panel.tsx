"use client";

import { BellRing } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { BreachStateBadge } from "@/components/status-badge";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { useCursorPagination } from "@/hooks/use-cursor-pagination";
import { formatDateTime, formatTemperature } from "@/utils/format";
import { useIncidentsQuery } from "../queries";
import {
  AlertPanel,
  AlertTableHeader,
  FilterPills,
  ProductCell,
  ShipmentCell,
  ViewShipmentButton,
} from "./alert-panel";
import { matchesAlertSearch } from "./search";

type StateFilter = "all" | "open" | "resolved";

export function IncidentsPanel({ search }: { search: string }) {
  const locale = useLocale();
  const t = useTranslations("alerts");
  const tStatus = useTranslations("status");
  const [state, setState] = useState<StateFilter>("all");
  const pagination = useCursorPagination();
  const query = useIncidentsQuery({
    state: state === "all" ? undefined : state,
    cursor: pagination.cursor,
    limit: 20,
  });
  const incidents = (query.data?.items ?? []).filter((incident) =>
    matchesAlertSearch(incident, search),
  );

  return (
    <AlertPanel
      title={t("incidentsTitle")}
      subtitle={t("incidentsSubtitle")}
      icon={BellRing}
      tone="red"
      query={query}
      isEmpty={incidents.length === 0}
      emptyText={t("emptyIncidents")}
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
            { value: "resolved", label: t("filters.resolved") },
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
            t("columns.temperature"),
            t("columns.bounds"),
            t("columns.startedAt"),
            t("columns.actions"),
          ]}
        />
        <TableBody>
          {incidents.map((incident) => {
            const isOpen = incident.ended_at === null;
            const started = formatDateTime(incident.started_at, locale);
            return (
              <TableRow
                key={incident.id}
                className="border-b border-slate-100 hover:bg-slate-50/70"
              >
                <TableCell className="py-4 pl-6">
                  <ShipmentCell
                    shipmentId={incident.shipment_id}
                    sscc={incident.sscc}
                    deviceId={incident.device_id}
                  />
                </TableCell>
                <TableCell className="py-4">
                  <ProductCell
                    name={incident.product_name}
                    lotNumber={incident.lot_number}
                  />
                </TableCell>
                <TableCell className="py-4">
                  <BreachStateBadge
                    open={isOpen}
                    label={tStatus(isOpen ? "BREACH_OPEN" : "BREACH_RESOLVED")}
                  />
                </TableCell>
                <TableCell className="py-4 font-mono text-xs font-extrabold text-rose-700">
                  {formatTemperature(
                    incident.extreme_temperature_celsius,
                    locale,
                  )}
                </TableCell>
                <TableCell className="py-4 font-mono text-xs font-semibold text-slate-600">
                  {formatTemperature(incident.min_temp_celsius, locale)} –{" "}
                  {formatTemperature(incident.max_temp_celsius, locale)}
                </TableCell>
                <TableCell
                  className="py-4 text-xs font-medium text-slate-500"
                  title={started.tooltip}
                >
                  {started.display}
                </TableCell>
                <TableCell className="py-4 pr-6 text-right">
                  <ViewShipmentButton shipmentId={incident.shipment_id} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </AlertPanel>
  );
}
