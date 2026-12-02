"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { components } from "@/lib/api/telemetry";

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
              itemStyle: { color: "rgba(239, 68, 68, 0.14)" },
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
      grid: { top: 20, right: 16, bottom: 24, left: 40 },
      tooltip: {
        trigger: "axis",
        valueFormatter: (value: number) => `${Number(value).toFixed(1)} °C`,
      },
      xAxis: {
        type: "category",
        data: timestamps,
        axisLabel: { fontSize: 10, color: "#64748b" },
        axisLine: { lineStyle: { color: "#e2e8f0" } },
      },
      yAxis: {
        type: "value",
        min: dataMin,
        max: dataMax,
        axisLabel: {
          fontSize: 10,
          color: "#64748b",
          formatter: "{value}°C",
        },
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          type: "line",
          data: values,
          smooth: true,
          showSymbol: values.length <= 25,
          symbolSize: 5,
          lineStyle: { color: "#2563eb", width: 2.5 },
          itemStyle: { color: "#2563eb" },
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
            label: { fontSize: 10, formatter: "{c}°C" },
            lineStyle: { type: "dashed", color: "#059669", width: 1 },
            data: [{ yAxis: minTemp }, { yAxis: maxTemp }],
          },
        },
      ],
    };
  }, [readings, minTemp, maxTemp, incidents]);

  return (
    <ReactECharts
      option={option}
      style={{ height, width: "100%" }}
      notMerge
      lazyUpdate
    />
  );
}
