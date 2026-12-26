"use client";

import { CalendarClock, ThermometerSun } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ThermalExposure } from "../forecast";
import { useColdChainFormat } from "../use-cold-chain-format";
import { ShelfLifeBadge } from "./badges";

const METER_COLORS = {
  INTACT: "bg-emerald-600",
  REDUCED: "bg-amber-600",
  EXPIRED: "bg-rose-600",
} as const;

const TRACK_COLORS = {
  INTACT: "bg-emerald-100",
  REDUCED: "bg-amber-100",
  EXPIRED: "bg-rose-100",
} as const;

export function ThermalExposureCard({
  exposure,
}: {
  exposure: ThermalExposure;
}) {
  const t = useTranslations("coldChain.exposure");
  const format = useColdChainFormat();
  const shelfLife = exposure.shelf_life;

  const optionalCelsius = (value: number | null) =>
    value === null ? "—" : format.celsius(value, 2);

  const rows = [
    {
      label: t("mean"),
      value: optionalCelsius(exposure.mean_temperature_celsius),
    },
    {
      label: t("meanKinetic"),
      hint: t("meanKineticHint"),
      value: optionalCelsius(exposure.mean_kinetic_temperature_celsius),
    },
    {
      label: t("range"),
      value:
        exposure.lowest_temperature_celsius === null ||
        exposure.highest_temperature_celsius === null
          ? "—"
          : `${format.celsius(exposure.lowest_temperature_celsius, 2)} – ${format.celsius(exposure.highest_temperature_celsius, 2)}`,
    },
    {
      label: t("aboveMax", {
        bound: format.celsius(exposure.max_temp_celsius),
      }),
      value: format.duration(exposure.time_above_max_seconds),
      detail:
        exposure.degree_minutes_above_max > 0
          ? t("degreeMinutes", {
              value: format.number(exposure.degree_minutes_above_max, 1),
            })
          : undefined,
    },
    {
      label: t("belowMin", {
        bound: format.celsius(exposure.min_temp_celsius),
      }),
      value: format.duration(exposure.time_below_min_seconds),
      detail:
        exposure.degree_minutes_below_min > 0
          ? t("degreeMinutes", {
              value: format.number(exposure.degree_minutes_below_min, 1),
            })
          : undefined,
    },
    {
      label: t("covered"),
      value: format.duration(exposure.covered_seconds),
      detail:
        exposure.uncovered_seconds > 0
          ? t("uncovered", {
              duration: format.duration(exposure.uncovered_seconds),
            })
          : undefined,
    },
  ];

  return (
    <section
      aria-labelledby="thermal-exposure-title"
      className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <ThermometerSun
            className="size-4 text-[#2563EB]"
            aria-hidden="true"
          />
          <h3
            id="thermal-exposure-title"
            className="text-sm font-extrabold text-slate-900"
          >
            {t("title")}
          </h3>
        </div>
        <span className="text-[11px] font-semibold text-slate-500">
          {exposure.monitoring_ended
            ? t("monitoringEnded")
            : t("assessedAt", {
                time: format.time(Date.parse(exposure.assessed_at), false),
              })}
        </span>
      </header>

      {shelfLife && (
        <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <CalendarClock className="size-3.5" aria-hidden="true" />
              {t("estimatedExpiration")}
            </span>
            <ShelfLifeBadge status={shelfLife.status} />
          </div>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900">
              {format.calendarDate(shelfLife.estimated_expiration_date)}
            </p>
            <p className="text-xs font-semibold text-slate-600">
              {t("labelExpiration", {
                date: format.calendarDate(shelfLife.label_expiration_date),
              })}
            </p>
          </div>
          <div
            className={`h-2 overflow-hidden rounded-full ${TRACK_COLORS[shelfLife.status]}`}
            aria-hidden="true"
          >
            <div
              className={`h-full rounded-full ${METER_COLORS[shelfLife.status]}`}
              style={{
                width: `${Math.max(0, Math.min(100, 100 - shelfLife.shelf_life_loss_percent))}%`,
              }}
            />
          </div>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="font-medium text-slate-500">{t("loss")}</dt>
              <dd className="mt-0.5 font-bold text-slate-900">
                {t("lossValue", {
                  hours: format.number(shelfLife.shelf_life_loss_hours, 2),
                  percent: format.number(shelfLife.shelf_life_loss_percent, 2),
                })}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">{t("remaining")}</dt>
              <dd className="mt-0.5 font-bold text-slate-900">
                {shelfLife.remaining_shelf_life_hours > 0
                  ? t("remainingValue", {
                      days: Math.floor(
                        shelfLife.remaining_shelf_life_hours / 24,
                      ),
                      hours: Math.floor(
                        shelfLife.remaining_shelf_life_hours % 24,
                      ),
                    })
                  : t("remainingNone")}
              </dd>
            </div>
          </dl>
          <p className="text-[11px] leading-relaxed text-slate-500">
            {t("q10Note", {
              q10: format.number(shelfLife.shelf_life_q10, 2),
              bound: format.celsius(exposure.max_temp_celsius),
            })}
          </p>
        </div>
      )}

      <dl className="divide-y divide-slate-100 text-xs">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-3 py-2"
          >
            <dt className="font-medium text-slate-600" title={row.hint}>
              {row.label}
            </dt>
            <dd className="text-right font-bold text-slate-900">
              {row.value}
              {row.detail && (
                <span className="block text-[11px] font-medium text-slate-500">
                  {row.detail}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
