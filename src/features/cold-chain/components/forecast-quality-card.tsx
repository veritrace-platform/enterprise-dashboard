"use client";

import { Gauge } from "lucide-react";
import { useTranslations } from "next-intl";
import type { WarningPerformance } from "../forecast";
import { useColdChainFormat } from "../use-cold-chain-format";

const SEGMENTS = [
  { key: "breached", color: "bg-[#2563EB]" },
  { key: "cleared", color: "bg-teal-600" },
  { key: "inconclusive", color: "bg-slate-400" },
  { key: "open", color: "bg-amber-600" },
] as const;

export function ForecastQualityCard({
  performance,
}: {
  performance: WarningPerformance | undefined;
}) {
  const t = useTranslations("coldChain.quality");
  const format = useColdChainFormat();

  const percent = (ratio: number | null | undefined) =>
    ratio == null ? "—" : `${format.number(ratio * 100, 1)}%`;

  const warnings = performance?.warnings;
  const issued = warnings?.issued ?? 0;

  const figures = [
    {
      label: t("precision"),
      value: percent(performance?.precision),
      hint:
        warnings &&
        t("precisionHint", {
          breached: warnings.breached,
          concluded: warnings.breached + warnings.cleared,
        }),
    },
    {
      label: t("recall"),
      value: percent(performance?.recall),
      hint: performance && t("recallHint", performance.incidents),
    },
    {
      label: t("leadTime"),
      value: performance?.lead_time_seconds
        ? format.duration(performance.lead_time_seconds.median)
        : "—",
      hint: t("leadTimeHint"),
    },
  ];

  return (
    <section
      aria-labelledby="forecast-quality-title"
      className="rounded-2xl border border-slate-200/90 bg-white shadow-xs"
    >
      <header className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
        <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
          <Gauge className="size-4" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="forecast-quality-title"
            className="text-sm font-extrabold text-slate-900"
          >
            {t("title")}
          </h2>
          <p className="text-xs font-medium text-slate-500">
            {warnings ? t("subtitle", { count: issued }) : "—"}
          </p>
        </div>
      </header>
      <div className="space-y-4 p-5">
        <dl className="grid grid-cols-3 gap-3">
          {figures.map((figure) => (
            <div
              key={figure.label}
              className="flex flex-col rounded-xl border border-slate-100 bg-slate-50/70 p-3"
            >
              <dt className="text-xs font-semibold text-slate-600">
                {figure.label}
              </dt>
              <dd className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">
                {figure.value}
              </dd>
              {figure.hint && (
                <dd className="mt-1 text-[11px] leading-snug font-medium text-slate-500">
                  {figure.hint}
                </dd>
              )}
            </div>
          ))}
        </dl>
        {warnings && issued > 0 && (
          <div className="space-y-2">
            <div className="flex h-2 gap-0.5" aria-hidden="true">
              {SEGMENTS.filter(({ key }) => warnings[key] > 0).map(
                ({ key, color }) => (
                  <div
                    key={key}
                    className={`rounded-full ${color}`}
                    style={{ flexGrow: warnings[key], flexBasis: 0 }}
                  />
                ),
              )}
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600">
              {SEGMENTS.map(({ key, color }) => (
                <li key={key} className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`size-2 rounded-sm ${color}`}
                  />
                  {t(`segments.${key}`, { count: warnings[key] })}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="text-[11px] leading-relaxed text-slate-500">
          {t("note")}
        </p>
      </div>
    </section>
  );
}
