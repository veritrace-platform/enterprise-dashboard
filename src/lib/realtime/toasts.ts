import type {
  NotificationBreachConfirmed,
  NotificationShelfLifeReduced,
  NotificationWarningClosed,
  NotificationWarningIssued,
} from "./events";

export type RealtimeToast =
  | { kind: "breach"; id: string; data: NotificationBreachConfirmed }
  | { kind: "warning"; id: string; data: NotificationWarningIssued }
  | { kind: "cleared"; id: string; data: NotificationWarningClosed }
  | { kind: "shelfLife"; id: string; data: NotificationShelfLifeReduced };

export type RealtimeToastAction =
  | { type: "breachConfirmed"; data: NotificationBreachConfirmed }
  | { type: "warningIssued"; data: NotificationWarningIssued }
  | { type: "warningClosed"; data: NotificationWarningClosed }
  | { type: "shelfLifeReduced"; data: NotificationShelfLifeReduced }
  | { type: "dismiss"; id: string };

const MAX_TOASTS = 4;

function push(toasts: RealtimeToast[], toast: RealtimeToast): RealtimeToast[] {
  return [toast, ...toasts.filter((item) => item.id !== toast.id)].slice(
    0,
    MAX_TOASTS,
  );
}

/**
 * The toasts on screen, newest first. A warning leaves with its outcome: a breach has a toast of its own, a cleared
 * warning is replaced by the good news, and an inconclusive one just goes away.
 */
export function realtimeToastReducer(
  toasts: RealtimeToast[],
  action: RealtimeToastAction,
): RealtimeToast[] {
  switch (action.type) {
    case "breachConfirmed":
      return push(toasts, {
        kind: "breach",
        id: `breach:${action.data.incident_id}`,
        data: action.data,
      });
    case "warningIssued":
      return push(toasts, {
        kind: "warning",
        id: `warning:${action.data.warning_id}`,
        data: action.data,
      });
    case "warningClosed": {
      const remaining = toasts.filter(
        (item) => item.id !== `warning:${action.data.warning_id}`,
      );
      return action.data.outcome === "CLEARED"
        ? push(remaining, {
            kind: "cleared",
            id: `cleared:${action.data.warning_id}`,
            data: action.data,
          })
        : remaining;
    }
    case "shelfLifeReduced":
      return push(toasts, {
        kind: "shelfLife",
        id: `shelfLife:${action.data.sscc}:${action.data.status}`,
        data: action.data,
      });
    case "dismiss":
      return toasts.filter((item) => item.id !== action.id);
  }
}
