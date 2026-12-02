"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { components } from "@/lib/api/telemetry";
import { cn } from "@/lib/utils";
import { formatTemperature } from "@/utils/format";

const ReactECharts = dynamic(() => import("echarts-for-react"), {
  ssr: false,
  loading: () => (
    <div className="h-52 w-full animate-pulse rounded-xl bg-slate-100" />
  ),
});

export interface TemperaturePoint {
  recorded_at: string;
  temperature_celsius: number;
  device_id?: string;
}

type Incident = components["schemas"]["Incident"];

export function TemperatureChart({
  readings,
  minTemp,
  maxTemp,
  incidents = [],
  height = 200,
}: {
  readings: TemperaturePoint[];
  minTemp: number;
  maxTemp: number;
  incidents?: Incident[];
  height?: number;
}) {
  const stats = useMemo(() => {
    if (readings.length === 0) return null;
    const vals = readings.map((r) => r.temperature_celsius);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const avg = vals.reduce((acc, v) => acc + v, 0) / vals.length;
    const outOfRange = vals.filter((v) => v < minTemp || v > maxTemp).length;
    return { min, max, avg, outOfRange };
  }, [readings, minTemp, maxTemp]);

  const option = useMemo(() => {
    const timestamps = readings.map((r) =>
      new Date(r.recorded_at).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    );
    const values = readings.map((r) =>
      Number(r.temperature_celsius.toFixed(2)),
    );
    const anomalyPoints = values
      .map((val, idx) => (val < minTemp || val > maxTemp ? [idx, val] : null))
      .filter((pt): pt is [number, number] => pt !== null);

    const allTemps = [...values, minTemp, maxTemp];
    const dataMin = Math.floor(Math.min(...allTemps) - 2);
    const dataMax = Math.ceil(Math.max(...allTemps) + 2);

    const breachArea =
      incidents.length > 0
        ? incidents.map((inc) => [
            {
              xAxis: new Date(inc.started_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              }),
              itemStyle: { color: "rgba(225, 29, 72, 0.12)" },
            },
            {
              xAxis: inc.ended_at
                ? new Date(inc.ended_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })
                : timestamps[timestamps.length - 1],
            },
          ])
        : [];

    return {
      grid: { top: 18, right: 18, bottom: 24, left: 42 },
      tooltip: {
        trigger: "axis",
        valueFormatter: (value: number) => `${Number(value).toFixed(1)} °C`,
      },
      xAxis: {
        type: "category",
        data: timestamps,
        axisLabel: { fontSize: 10, color: "#475569" },
        axisLine: { lineStyle: { color: "#cbd5e1" } },
      },
      yAxis: {
        type: "value",
        min: dataMin,
        max: dataMax,
        axisLabel: {
          fontSize: 10,
          color: "#475569",
          formatter: "{value}°C",
        },
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          type: "line",
          data: values,
          smooth: true,
          showSymbol: values.length <= 20,
          symbolSize: 5,
          lineStyle: { color: "#2563eb", width: 2.5 },
          itemStyle: { color: "#2563eb" },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "rgba(37, 99, 235, 0.16)" },
                { offset: 1, color: "rgba(37, 99, 235, 0.01)" },
              ],
            },
          },
          markArea: {
            silent: true,
            data: [
              [
                {
                  yAxis: minTemp,
                  itemStyle: { color: "rgba(16, 185, 129, 0.1)" },
                },
                { yAxis: maxTemp },
              ],
              ...breachArea,
            ],
          },
          markLine: {
            silent: true,
            symbol: "none",
            label: { fontSize: 10, formatter: "{c}°C", color: "#047857" },
            lineStyle: { type: "dashed", color: "#059669", width: 1.2 },
            data: [{ yAxis: minTemp }, { yAxis: maxTemp }],
          },
        },
        {
          type: "scatter",
          data: anomalyPoints,
          symbolSize: 8,
          itemStyle: {
            color: "#dc2626",
            borderColor: "#ffffff",
            borderWidth: 1.5,
          },
          z: 5,
        },
      ],
    };
  }, [readings, minTemp, maxTemp, incidents]);

  return (
    <div className="space-y-3">
      {stats && (
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 text-center sm:grid-cols-4">
          <div>
            <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              MIN
            </p>
            <p className="mt-0.5 font-mono text-xs font-extrabold text-slate-900">
              {formatTemperature(stats.min)}
            </p>
          </div>
          <div className="sm:border-l sm:border-slate-200/80">
            <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              AVG
            </p>
            <p className="mt-0.5 font-mono text-xs font-extrabold text-[#2563EB]">
              {formatTemperature(stats.avg)}
            </p>
          </div>
          <div className="sm:border-l sm:border-slate-200/80">
            <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              MAX
            </p>
            <p className="mt-0.5 font-mono text-xs font-extrabold text-slate-900">
              {formatTemperature(stats.max)}
            </p>
          </div>
          <div className="sm:border-l sm:border-slate-200/80">
            <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              OUTLIERS
            </p>
            <p
              className={cn(
                "mt-0.5 font-mono text-xs font-extrabold",
                stats.outOfRange > 0 ? "text-rose-600" : "text-emerald-700",
              )}
            >
              {stats.outOfRange} pts
            </p>
          </div>
        </div>
      )}

      <ReactECharts
        option={option}
        style={{ height, width: "100%" }}
        notMerge
        lazyUpdate
      />
    </div>
  );
}
