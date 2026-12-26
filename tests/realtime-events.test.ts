import { describe, expect, it } from "vitest";
import { parseNotificationMessage } from "@/lib/realtime/events";
import {
  type RealtimeToast,
  realtimeToastReducer,
} from "@/lib/realtime/toasts";

const issued = {
  warning_id: "w1",
  shipment_id: "s1",
  sscc: "089300010000000018",
  device_id: "D1",
  issued_at: "2026-12-01T08:00:00Z",
  bound: "MAX" as const,
  bound_celsius: 8,
  temperature_celsius: 6,
  slope_celsius_per_minute: 0.5,
  predicted_excursion_at: "2026-12-01T08:04:00Z",
  door_open: true,
  product_name: "Fresh milk",
  gtin: "08930001000011",
};

const closed = {
  warning_id: "w1",
  sscc: issued.sscc,
  closed_at: "2026-12-01T08:03:00Z",
  outcome: "CLEARED" as const,
  incident_id: null,
  lead_time_seconds: null,
};

describe("parseNotificationMessage", () => {
  const message = (type: string, data: unknown) =>
    JSON.stringify({ id: "1", sent_at: "2026-12-01T08:00:00Z", type, data });

  it("reads the forecasting messages", () => {
    expect(
      parseNotificationMessage(message("cold_chain.warning_issued", issued)),
    ).toMatchObject({ type: "cold_chain.warning_issued", data: issued });
    expect(
      parseNotificationMessage(message("cold_chain.warning_closed", closed)),
    ).toMatchObject({ data: { outcome: "CLEARED" } });
  });

  it("drops malformed and unknown messages", () => {
    expect(parseNotificationMessage("{")).toBeNull();
    expect(parseNotificationMessage(message("something.new", {}))).toBeNull();
    expect(
      parseNotificationMessage(
        message("cold_chain.warning_issued", { ...issued, bound: "UP" }),
      ),
    ).toBeNull();
  });
});

describe("realtimeToastReducer", () => {
  const warningToast = realtimeToastReducer([], {
    type: "warningIssued",
    data: issued,
  });

  it("shows a repeated delivery once", () => {
    expect(
      realtimeToastReducer(warningToast, {
        type: "warningIssued",
        data: issued,
      }),
    ).toHaveLength(1);
  });

  it("replaces a warning that came to nothing with the good news", () => {
    const toasts = realtimeToastReducer(warningToast, {
      type: "warningClosed",
      data: closed,
    });
    expect(toasts.map((toast) => toast.kind)).toEqual(["cleared"]);
  });

  it("removes a warning whose breach has a toast of its own", () => {
    expect(
      realtimeToastReducer(warningToast, {
        type: "warningClosed",
        data: { ...closed, outcome: "BREACHED" },
      }),
    ).toEqual([]);
  });

  it("keeps the four newest and dismisses by id", () => {
    const toasts = ["a", "b", "c", "d", "e"].reduce<RealtimeToast[]>(
      (current, id) =>
        realtimeToastReducer(current, {
          type: "warningIssued",
          data: { ...issued, warning_id: id },
        }),
      [],
    );
    expect(toasts.map((toast) => toast.id)).toEqual([
      "warning:e",
      "warning:d",
      "warning:c",
      "warning:b",
    ]);
    expect(
      realtimeToastReducer(toasts, { type: "dismiss", id: "warning:c" }),
    ).toHaveLength(3);
  });
});
