"use client";

import {
  AlertTriangle,
  CalendarClock,
  CircleCheck,
  DoorOpen,
  TrendingUp,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useColdChainFormat, useNow } from "@/features/cold-chain";
import { Link } from "@/i18n/navigation";
import { formatSscc } from "@/lib/gs1/sscc";
import type { RealtimeToast } from "@/lib/realtime/toasts";
import { cn } from "@/lib/utils";

const CLEARED_TOAST_MS = 12_000;

const TONES = {
  red: {
    card: "border-rose-200 ring-rose-500/10",
    icon: "bg-rose-50 text-rose-700",
    title: "text-rose-800",
  },
  amber: {
    card: "border-amber-300 ring-amber-500/10",
    icon: "bg-amber-50 text-amber-700",
    title: "text-amber-900",
  },
  green: {
    card: "border-emerald-200 ring-emerald-500/10",
    icon: "bg-emerald-50 text-emerald-700",
    title: "text-emerald-900",
  },
} as const;

function useToastContent(toast: RealtimeToast) {
  const t = useTranslations("coldChain.toast");
  const tRealtime = useTranslations("realtime");
  const format = useColdChainFormat();
  const now = useNow(15_000);
  const sscc = formatSscc(toast.data.sscc);

  switch (toast.kind) {
    case "breach":
      return {
        tone: "red" as const,
        Icon: AlertTriangle,
        href: `/shipments/${toast.data.shipment_id}?step=4`,
        title: tRealtime("breachToastTitle"),
        body: tRealtime("breachToastBody", {
          product: toast.data.product_name,
          sscc,
          temp: toast.data.temperature_celsius.toFixed(1),
        }),
      };
    case "warning":
      return {
        tone: "amber" as const,
        Icon: toast.data.door_open ? DoorOpen : TrendingUp,
        href: `/shipments/${toast.data.shipment_id}?step=4`,
        title: t("warningTitle", {
          expectation: format.expectation(toast.data, now),
        }),
        body: t("warningBody", {
          product: toast.data.product_name,
          sscc,
          temperature: format.celsius(toast.data.temperature_celsius),
          trend: format.trend(toast.data),
          advice: format.advice(toast.data),
        }),
      };
    case "cleared":
      return {
        tone: "green" as const,
        Icon: CircleCheck,
        href: "/alerts?tab=warnings",
        title: t("clearedTitle"),
        body: t("clearedBody", { sscc }),
      };
    case "shelfLife": {
      const expired = toast.data.status === "EXPIRED";
      return {
        tone: expired ? ("red" as const) : ("amber" as const),
        Icon: CalendarClock,
        href: `/shipments/${toast.data.shipment_id}?step=4`,
        title: t(expired ? "expiredTitle" : "reducedTitle"),
        body: expired
          ? t("expiredBody", { sscc })
          : t("reducedBody", {
              sscc,
              hours: format.number(toast.data.shelf_life_loss_hours, 1),
              date: format.calendarDate(toast.data.estimated_expiration_date),
            }),
      };
    }
  }
}

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: RealtimeToast;
  onDismiss: (id: string) => void;
}) {
  const tApp = useTranslations("app");
  const { tone, Icon, href, title, body } = useToastContent(toast);
  const styles = TONES[tone];
  const { id, kind } = toast;

  useEffect(() => {
    if (kind !== "cleared") {
      return;
    }
    const timer = setTimeout(() => onDismiss(id), CLEARED_TOAST_MS);
    return () => clearTimeout(timer);
  }, [id, kind, onDismiss]);

  return (
    <output
      className={cn(
        "flex items-start justify-between gap-3 rounded-2xl border bg-white p-4 text-xs text-slate-900 shadow-xl ring-1",
        styles.card,
      )}
    >
      <Link href={href} className="flex min-w-0 flex-1 items-start gap-3">
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-xl",
            styles.icon,
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 space-y-1">
          <span className={cn("block font-extrabold", styles.title)}>
            {title}
          </span>
          <span className="block leading-relaxed font-medium text-slate-600">
            {body}
          </span>
        </span>
      </Link>
      <button
        type="button"
        onClick={() => onDismiss(id)}
        className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
        aria-label={tApp("close")}
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </output>
  );
}

export function RealtimeToasts({
  toasts,
  onDismiss,
}: {
  toasts: RealtimeToast[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) {
    return null;
  }
  return (
    <div className="fixed right-4 bottom-4 z-40 flex w-full max-w-sm flex-col gap-2.5">
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
