"use client";

import bwipjs from "bwip-js";
import { ArrowLeft, Printer, QrCode } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { useSession } from "@/components/app-shell";
import { ProblemBanner } from "@/components/problem-banner";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { isApiError } from "@/lib/api/errors";
import { formatGtin14 } from "@/lib/gs1/check-digit";
import { formatGln } from "@/lib/gs1/gln";
import { formatSscc } from "@/lib/gs1/sscc";
import { formatQuantity, formatTemperature } from "@/utils/format";
import { useShipmentDetailQuery } from "../queries/queries";

export function ShipmentLabelView({ shipmentId }: { shipmentId: string }) {
  const { user } = useSession();
  const locale = useLocale();
  const t = useTranslations("shipments.label");
  const tDetail = useTranslations("shipments.detail");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const detailQuery = useShipmentDetailQuery(shipmentId, Boolean(user));
  const shipment = detailQuery.data;

  useEffect(() => {
    if (!shipment || !canvasRef.current) {
      return;
    }
    try {
      bwipjs.toCanvas(canvasRef.current, {
        bcid: "gs1-128",
        text: `(00)${shipment.sscc}`,
        scale: 3,
        height: 22,
        includetext: true,
        textxalign: "center",
      });
    } catch {
      // Canvas rendering error is ignored in non-canvas environments
    }
  }, [shipment]);

  if (detailQuery.isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-96 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    );
  }

  if (detailQuery.error || !shipment) {
    const problem = isApiError(detailQuery.error)
      ? detailQuery.error.problem
      : null;
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Link
          href={`/shipments/${shipmentId}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="size-3.5" />
          {tDetail("backToList")}
        </Link>
        <ProblemBanner problem={problem} />
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-2xl space-y-5 pb-10">
      <header className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <Link href="/shipments" className="hover:text-slate-700">
              {t("breadcrumb")}
            </Link>
            <span>›</span>
            <Link
              href={`/shipments/${shipment.id}`}
              className="font-mono hover:text-slate-700"
            >
              {shipment.sscc}
            </Link>
            <span>›</span>
            <span className="text-[#2563EB]">{t("breadcrumbCurrent")}</span>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            {t("title")}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <Button
            asChild
            variant="outline"
            className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700"
          >
            <Link href={`/shipments/${shipment.id}`}>
              <ArrowLeft className="size-3.5" />
              <span>{t("backToShipment")}</span>
            </Link>
          </Button>
          <Button
            onClick={() => window.print()}
            className="h-9 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
          >
            <Printer className="size-4" />
            <span>{t("print")}</span>
          </Button>
        </div>
      </header>

      <div className="rounded-2xl border-2 border-slate-900 bg-white p-6 text-slate-950 shadow-xs print:rounded-none print:border print:shadow-none">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 border-b border-slate-900 pb-3 text-xs">
            <div>
              <p className="font-bold tracking-wider text-slate-500 uppercase">
                {t("from")}
              </p>
              <p className="mt-0.5 text-sm font-extrabold">
                {shipment.origin.name}
              </p>
              <p className="font-mono text-[11px] font-semibold text-slate-600">
                GLN: {formatGln(shipment.origin.gln)}
              </p>
            </div>
            <div>
              <p className="font-bold tracking-wider text-slate-500 uppercase">
                {t("to")}
              </p>
              <p className="mt-0.5 text-sm font-extrabold">
                {shipment.destination.name}
              </p>
              <p className="font-mono text-[11px] font-semibold text-slate-600">
                GLN: {formatGln(shipment.destination.gln)}
              </p>
            </div>
          </div>

          <div className="space-y-2 border-b border-slate-900 pb-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-bold tracking-wider text-slate-500 uppercase">
                  {t("product")}
                </p>
                <p className="mt-0.5 text-base font-extrabold">
                  {shipment.product.name}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-700 print:hidden">
                <QrCode className="size-3.5 text-[#2563EB]" />
                GS1-128 A6
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <p className="font-bold text-slate-500 uppercase">
                  {t("gtin")}
                </p>
                <p className="font-mono font-bold">
                  {formatGtin14(shipment.product.gtin)}
                </p>
              </div>
              <div>
                <p className="font-bold text-slate-500 uppercase">{t("lot")}</p>
                <p className="font-mono font-bold">{shipment.lot.lot_number}</p>
              </div>
              <div>
                <p className="font-bold text-slate-500 uppercase">
                  {t("expiration")}
                </p>
                <p className="font-mono font-bold">
                  {shipment.lot.expiration_date}
                </p>
              </div>
              <div>
                <p className="font-bold text-slate-500 uppercase">
                  {t("quantity")}
                </p>
                <p className="font-mono font-bold">
                  {formatQuantity(shipment.quantity, locale)}
                </p>
              </div>
            </div>
            <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-center font-mono text-xs font-extrabold">
              {t("tempRange")}:{" "}
              {formatTemperature(shipment.product.min_temp_celsius, locale)} –{" "}
              {formatTemperature(shipment.product.max_temp_celsius, locale)}
            </div>
          </div>

          <div className="space-y-2 pt-1 text-center">
            <p className="text-[11px] font-bold tracking-widest text-slate-600 uppercase">
              {t("ssccAi")}
            </p>
            <p className="font-mono text-lg font-extrabold tracking-wider">
              (00) {formatSscc(shipment.sscc)}
            </p>
            <div className="flex justify-center overflow-x-auto py-2">
              <canvas ref={canvasRef} className="max-w-full" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
