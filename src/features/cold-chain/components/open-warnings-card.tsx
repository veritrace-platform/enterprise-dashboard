"use client";

import { ArrowRight, DoorOpen, TrendingDown, TrendingUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatSscc } from "@/lib/gs1/sscc";
import type { Warning } from "../forecast";
import { useColdChainFormat } from "../use-cold-chain-format";
import { useNow } from "../use-now";

const SHOWN = 4;

export function OpenWarningsCard({ warnings }: { warnings: Warning[] }) {
  const t = useTranslations("coldChain.openWarnings");
  const format = useColdChainFormat();
  const now = useNow(15_000);

  return (
    <section
      aria-labelledby="open-warnings-title"
      className="rounded-2xl border border-slate-200/90 bg-white shadow-xs"
    >
      <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <TrendingUp className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="open-warnings-title"
              className="text-sm font-extrabold text-slate-900"
            >
              {t("title")}
            </h2>
            <p className="text-xs font-medium text-slate-500">
              {t("subtitle", { count: warnings.length })}
            </p>
          </div>
        </div>
        <Link
          href="/alerts?tab=warnings"
          className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline"
        >
          {t("viewAll")}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </header>
      <div className="p-5">
        {warnings.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-8 text-center text-xs font-medium text-slate-500">
            {t("empty")}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {warnings.slice(0, SHOWN).map((warning) => {
              const Trend = warning.door_open
                ? DoorOpen
                : warning.bound === "MAX"
                  ? TrendingUp
                  : TrendingDown;
              return (
                <li key={warning.id}>
                  <Link
                    href={`/shipments/${warning.shipment_id}?step=4`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/50 px-4 py-3 transition hover:bg-amber-50"
                  >
                    <span className="min-w-0 space-y-0.5 text-xs">
                      <span className="block font-extrabold text-amber-950">
                        {format.expectation(warning, now)}
                      </span>
                      <span className="block truncate font-medium text-slate-600">
                        {warning.product_name} · (00) {formatSscc(warning.sscc)}
                      </span>
                      {warning.door_open && (
                        <span className="block font-bold text-amber-950">
                          {format.advice(warning)}
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-slate-800 shadow-2xs">
                      <Trend
                        className="size-3.5 text-amber-700"
                        aria-hidden="true"
                      />
                      {format.trend(warning)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
