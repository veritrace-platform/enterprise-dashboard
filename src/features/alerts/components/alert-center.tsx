"use client";

import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useState } from "react";
import { useSession } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useOpenWarningsQuery } from "@/features/cold-chain";
import { useShipmentSummaryQuery } from "@/features/shipments";
import { usePathname, useRouter } from "@/i18n/navigation";
import { queryKeys } from "@/lib/api/query-client";
import { cn } from "@/lib/utils";
import { useIncidentsSummaryQuery } from "../queries";
import { IncidentsPanel } from "./incidents-panel";
import { RecallsPanel } from "./recalls-panel";
import { ShelfLifePanel } from "./shelf-life-panel";
import { WarningsPanel } from "./warnings-panel";

const TABS = ["incidents", "warnings", "shelfLife", "recalls"] as const;
type AlertTab = (typeof TABS)[number];

function parseTab(value: string | null): AlertTab {
  return TABS.find((tab) => tab === value) ?? "incidents";
}

export function AlertCenterView() {
  return (
    <Suspense
      fallback={<div className="h-80 animate-pulse rounded-2xl bg-slate-100" />}
    >
      <AlertCenter />
    </Suspense>
  );
}

function AlertCenter() {
  const { user } = useSession();
  const t = useTranslations("alerts");
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const tab = parseTab(useSearchParams().get("tab"));
  const [search, setSearch] = useState("");

  const incidentsSummary = useIncidentsSummaryQuery(Boolean(user));
  const openWarnings = useOpenWarningsQuery(Boolean(user));
  const shipmentSummary = useShipmentSummaryQuery(Boolean(user));
  const isRefreshing =
    incidentsSummary.isFetching ||
    openWarnings.isFetching ||
    shipmentSummary.isFetching;

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.telemetry.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.shipments.all });
  }

  const figures = [
    {
      label: t("openCount"),
      hint: t("openCountHint"),
      value: incidentsSummary.data?.open_count,
      color: "text-rose-700",
    },
    {
      label: t("last24hCount"),
      hint: t("last24hCountHint"),
      value: incidentsSummary.data?.last_24h_count,
      color: "text-slate-900",
    },
    {
      label: t("openWarningCount"),
      hint: t("openWarningCountHint"),
      value: openWarnings.data?.items.length,
      color: "text-amber-700",
    },
    {
      label: t("recalledCount"),
      hint: t("recalledCountHint"),
      value: shipmentSummary.data?.recalled,
      color: "text-slate-900",
    },
  ];

  return (
    <section className="space-y-5 pb-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {t("title")}
          </h1>
          <p className="mt-0.5 text-sm font-medium text-slate-500">
            {t("subtitle")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={refresh}
          disabled={isRefreshing}
          className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw
            className={cn("size-3.5", isRefreshing && "animate-spin")}
            aria-hidden="true"
          />
          <span>{t("refresh")}</span>
        </Button>
      </header>

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {figures.map((figure) => (
          <div
            key={figure.label}
            className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs"
          >
            <dt className="text-xs font-semibold text-slate-600">
              {figure.label}
            </dt>
            <dd className={cn("mt-1.5 text-2xl font-extrabold", figure.color)}>
              {figure.value ?? "—"}
            </dd>
            <dd className="mt-1 text-[11px] font-medium text-slate-500">
              {figure.hint}
            </dd>
          </div>
        ))}
      </dl>

      <Tabs
        value={tab}
        onValueChange={(value) =>
          router.replace(`${pathname}?tab=${value}`, { scroll: false })
        }
        className="gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="h-10 rounded-xl bg-slate-200/60 p-1">
            {TABS.map((value) => (
              <TabsTrigger
                key={value}
                value={value}
                className="cursor-pointer rounded-lg px-3.5 text-xs font-bold"
              >
                {t(`tabs.${value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="relative w-full max-w-sm">
            <Search
              className="pointer-events-none absolute top-2.5 left-3.5 size-4 text-slate-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
              className="h-9 rounded-xl border-slate-200 bg-white pl-9 text-xs font-medium"
            />
          </div>
        </div>

        <TabsContent value="incidents">
          <IncidentsPanel search={search} />
        </TabsContent>
        <TabsContent value="warnings">
          <WarningsPanel search={search} />
        </TabsContent>
        <TabsContent value="shelfLife">
          <ShelfLifePanel search={search} />
        </TabsContent>
        <TabsContent value="recalls">
          <RecallsPanel search={search} />
        </TabsContent>
      </Tabs>
    </section>
  );
}
