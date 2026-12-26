import { describe, expect, it } from "vitest";
import {
  defaultResolution,
  durationParts,
  findOpenWarning,
  forecastLine,
  isLiveJourney,
  minutesToExcursion,
  readingWindow,
  type ThermalExposure,
  trackWindows,
  type Warning,
} from "@/features/cold-chain/forecast";

const NOW = Date.parse("2026-12-01T08:00:00Z");
const at = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();

const warning = (overrides: Partial<Warning> = {}) =>
  ({
    id: "w1",
    bound: "MAX",
    bound_celsius: 8,
    temperature_celsius: 6,
    slope_celsius_per_minute: 0.5,
    issued_at: at(0),
    predicted_excursion_at: at(4),
    outcome: null,
    ...overrides,
  }) as Warning;

const exposure = (overrides: Partial<ThermalExposure> = {}) =>
  ({
    monitoring_ended: false,
    first_reading_at: at(-30),
    last_reading_at: at(0),
    ...overrides,
  }) as ThermalExposure;

describe("minutesToExcursion", () => {
  it("rounds up, so the driver never sees less time than is left", () => {
    expect(minutesToExcursion(warning(), NOW)).toBe(4);
    expect(minutesToExcursion(warning(), NOW + 61_000)).toBe(3);
  });

  it("stays at zero once the predicted moment has passed", () => {
    expect(minutesToExcursion(warning(), NOW + 10 * 60_000)).toBe(0);
  });
});

describe("forecastLine", () => {
  it("reaches the bound at the predicted moment along the fitted slope", () => {
    const [start, end] = forecastLine(warning());
    expect(start).toEqual({ at: NOW, celsius: 6 });
    expect(end).toEqual({ at: NOW + 4 * 60_000, celsius: 8 });
  });

  it("falls towards the minimum when the goods are getting too cold", () => {
    const [start, end] = forecastLine(
      warning({
        bound: "MIN",
        bound_celsius: 2,
        slope_celsius_per_minute: -0.5,
      }),
    );
    expect(start.celsius).toBe(4);
    expect(end.celsius).toBe(2);
  });
});

describe("findOpenWarning", () => {
  it("returns the warning without an outcome", () => {
    const open = warning({ id: "open" });
    expect(findOpenWarning([warning({ outcome: "CLEARED" }), open])).toBe(open);
    expect(findOpenWarning([warning({ outcome: "BREACHED" })])).toBeNull();
  });
});

describe("durationParts", () => {
  it.each([
    [45, "seconds", [0, 0, 45]],
    [300, "minutes", [0, 5, 0]],
    [255, "minutesSeconds", [0, 4, 15]],
    [7200, "hours", [2, 0, 0]],
    [43_524, "hoursMinutes", [12, 5, 0]],
    [3599.6, "hours", [1, 0, 0]],
    [-5, "seconds", [0, 0, 0]],
  ] as const)(
    "splits %d s into %s",
    (total, unit, [hours, minutes, seconds]) => {
      expect(durationParts(total)).toEqual({ unit, hours, minutes, seconds });
    },
  );
});

describe("isLiveJourney", () => {
  it("is live while readings are recent and monitoring runs", () => {
    expect(isLiveJourney(exposure(), NOW)).toBe(true);
    expect(isLiveJourney(exposure({ last_reading_at: at(-6) }), NOW)).toBe(
      false,
    );
    expect(isLiveJourney(exposure({ monitoring_ended: true }), NOW)).toBe(
      false,
    );
  });

  it("waits for the first reading of a shipment that has none", () => {
    expect(isLiveJourney(null, NOW)).toBe(true);
    expect(isLiveJourney(exposure({ last_reading_at: null }), NOW)).toBe(true);
  });
});

describe("defaultResolution", () => {
  const finished = (minutes: number) =>
    exposure({
      monitoring_ended: true,
      first_reading_at: at(-minutes),
      last_reading_at: at(0),
    });

  it("opens a live journey on its latest hour", () => {
    expect(
      defaultResolution(exposure({ first_reading_at: at(-600) }), NOW),
    ).toBe("raw");
  });

  it("picks the finest resolution that holds a finished journey", () => {
    expect(defaultResolution(finished(45), NOW)).toBe("raw");
    expect(defaultResolution(finished(5 * 60), NOW)).toBe("1m");
    expect(defaultResolution(finished(50 * 60), NOW)).toBe("15m");
  });
});

describe("readingWindow", () => {
  it("leaves a live journey to the API's default window", () => {
    expect(readingWindow(exposure(), "raw", NOW)).toEqual({});
  });

  it("anchors a finished journey at its last reading", () => {
    const last = at(-3 * 24 * 60);
    expect(
      readingWindow(
        exposure({ monitoring_ended: true, last_reading_at: last }),
        "raw",
        NOW,
      ),
    ).toEqual({
      from: new Date(Date.parse(last) + 1_000 - 60 * 60_000).toISOString(),
      to: new Date(Date.parse(last) + 1_000).toISOString(),
    });
  });
});

describe("trackWindows", () => {
  const HOUR = 60;

  it("covers a finished journey from its first to its last reading", () => {
    const { windows, isWhole } = trackWindows(
      exposure({
        monitoring_ended: true,
        first_reading_at: at(-10 * HOUR),
        last_reading_at: at(0),
      }),
      NOW + 24 * HOUR * 60_000,
    );
    expect(windows).toEqual([
      { from: at(-10 * HOUR), to: at(-4 * HOUR) },
      { from: at(-4 * HOUR), to: at(2 * HOUR) },
    ]);
    expect(isWhole).toBe(true);
  });

  it("keeps the windows of a live journey until it needs another one", () => {
    const start = trackWindows(exposure(), NOW).windows;
    const minutesLater = trackWindows(
      exposure({ last_reading_at: at(5) }),
      NOW + 5 * 60_000,
    ).windows;
    const hoursLater = trackWindows(
      exposure({ last_reading_at: at(6 * HOUR) }),
      NOW + 6 * HOUR * 60_000,
    ).windows;
    expect(start).toHaveLength(1);
    expect(minutesLater).toEqual(start);
    expect(hoursLater).toHaveLength(2);
    expect(hoursLater[0]).toEqual(start[0]);
  });

  it("keeps to the latest part of a journey of days, and says so", () => {
    const { windows, isWhole } = trackWindows(
      exposure({ first_reading_at: at(-49 * HOUR) }),
      NOW,
    );
    expect(windows).toHaveLength(4);
    expect(windows.at(-1)).toEqual({ from: at(-HOUR), to: at(5 * HOUR) });
    expect(isWhole).toBe(false);
  });

  it("loads nothing before the first reading, and the default window without an exposure", () => {
    expect(
      trackWindows(
        exposure({ first_reading_at: null, last_reading_at: null }),
        NOW,
      ).windows,
    ).toEqual([]);
    expect(trackWindows(null, NOW).windows).toEqual([{}]);
  });
});
