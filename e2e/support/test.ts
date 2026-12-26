import { test as base, expect, type Page } from "@playwright/test";
import type { components as Telemetry } from "@/lib/api/telemetry";
import { FakeApi, list } from "./api";
import { shipment } from "./fixtures";

/** A fake API that already answers what the shell and the overview ask for. */
export const test = base.extend<{ api: FakeApi }>({
  api: [
    async ({ page }, use) => {
      const api = await FakeApi.install(page);
      api
        .on("GET /telemetry/incidents/summary", {
          open_count: 0,
          last_24h_count: 0,
        })
        .on("GET /telemetry/incidents", list())
        .on("GET /telemetry/warnings", list())
        .on("GET /telemetry/warnings/performance", {
          from: "2026-12-19T00:00:00Z",
          to: "2026-12-26T00:00:00Z",
          sscc: null,
          warnings: {
            issued: 4,
            open: 0,
            breached: 3,
            cleared: 1,
            inconclusive: 0,
          },
          incidents: { count: 4, warned: 3 },
          precision: 0.75,
          recall: 0.75,
          lead_time_seconds: { median: 225, min: 210, mean: 245 },
          mean_excursion_time_error_seconds: 194.4,
        } satisfies Telemetry["schemas"]["WarningPerformance"])
        .on("GET /shipments", list(shipment()))
        .on("GET /shipments/summary", {
          created: 1,
          in_transit: 2,
          delivered: 3,
          cancelled: 0,
          recalled: 0,
        });
      await use(api);
      expect(api.unexpected, "requests without a fixture").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function signIn(page: Page, path: string) {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill("admin@sgfresh.example");
  await page.getByLabel(/^Password/).fill("correct-horse-battery");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
  await page.goto(path);
}
