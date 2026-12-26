"use client";

import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { ShipmentStatusBadge } from "@/components/status-badge";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { useShipmentsQuery } from "@/features/shipments";
import { useCursorPagination } from "@/hooks/use-cursor-pagination";
import {
  AlertPanel,
  AlertTableHeader,
  ProductCell,
  ShipmentCell,
  ViewShipmentButton,
} from "./alert-panel";
import { matchesAlertSearch } from "./search";

export function RecallsPanel({ search }: { search: string }) {
  const t = useTranslations("alerts");
  const tStatus = useTranslations("status");
  const pagination = useCursorPagination();
  const query = useShipmentsQuery({
    status: "RECALLED",
    cursor: pagination.cursor,
    limit: 20,
  });
  const shipments = (query.data?.items ?? []).filter((shipment) =>
    matchesAlertSearch(
      {
        sscc: shipment.sscc,
        lot_number: shipment.lot.lot_number,
        product_name: shipment.product.name,
      },
      search,
    ),
  );

  return (
    <AlertPanel
      title={t("recallsTitle")}
      subtitle={t("recallsSubtitle")}
      icon={ShieldAlert}
      tone="red"
      query={query}
      isEmpty={shipments.length === 0}
      emptyText={t("emptyRecalls")}
      pagination={pagination}
      nextCursor={query.data?.next_cursor}
    >
      <Table>
        <AlertTableHeader
          columns={[
            t("columns.shipment"),
            t("columns.productLot"),
            t("columns.route"),
            t("columns.state"),
            t("columns.actions"),
          ]}
        />
        <TableBody>
          {shipments.map((shipment) => (
            <TableRow
              key={shipment.id}
              className="border-b border-slate-100 hover:bg-slate-50/70"
            >
              <TableCell className="py-4 pl-6">
                <ShipmentCell shipmentId={shipment.id} sscc={shipment.sscc} />
              </TableCell>
              <TableCell className="py-4">
                <ProductCell
                  name={shipment.product.name}
                  lotNumber={shipment.lot.lot_number}
                />
              </TableCell>
              <TableCell className="py-4 text-xs font-semibold text-slate-700">
                {shipment.origin.name} → {shipment.destination.name}
              </TableCell>
              <TableCell className="py-4">
                <ShipmentStatusBadge
                  status={shipment.status}
                  label={tStatus(shipment.status)}
                />
              </TableCell>
              <TableCell className="py-4 pr-6 text-right">
                <ViewShipmentButton shipmentId={shipment.id} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </AlertPanel>
  );
}
