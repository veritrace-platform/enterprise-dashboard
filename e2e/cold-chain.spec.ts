import { list, problem } from "./support/api";
import {
  readings,
  reducedExposure,
  shipment,
  warning,
  warningIssued,
} from "./support/fixtures";
import { expect, signIn, test } from "./support/test";

const goods = shipment();
const page$ = `/en/shipments/${goods.id}`;

test.beforeEach(({ api }) => {
  api
    .on(`GET /shipments/${goods.id}`, goods)
    .on(`GET /shipments/${goods.id}/events`, list())
    .on(`GET /shipments/${goods.id}/integrity`, {
      valid: true,
      event_count: 3,
      head_hash: "a".repeat(64),
      first_invalid_sequence: null,
    })
    .on(`GET /telemetry/shipments/${goods.sscc}/readings`, readings(6.2))
    .on(`GET /telemetry/shipments/${goods.sscc}/incidents`, list())
    .on(`GET /telemetry/shipments/${goods.sscc}/warnings`, list())
    .handle(`GET /telemetry/shipments/${goods.sscc}/thermal-exposure`, () => ({
      status: 404,
      body: problem(404, "NOT_FOUND"),
    }));
});

test("a warning appears without a reload and clears again", async ({
  page,
  api,
}) => {
  await signIn(page, page$);
  await expect(page.getByText("Cargo temperature")).toBeVisible();
  await expect.poll(() => api.connected).toBe(true);
  await expect(page.getByText("Early warning open")).toHaveCount(0);

  const open = warning();
  api
    .on("GET /telemetry/warnings", list(open))
    .on(`GET /telemetry/shipments/${goods.sscc}/warnings`, list(open));
  api.notify("cold_chain.warning_issued", warningIssued(open));

  await expect(
    page.getByText(/Early warning: .*8.* expected in/),
  ).toBeVisible();
  await expect(page.getByText("Early warning open")).toBeVisible();

  const cleared = warning({
    closed_at: new Date().toISOString(),
    outcome: "CLEARED",
  });
  api
    .on("GET /telemetry/warnings", list())
    .on(`GET /telemetry/shipments/${goods.sscc}/warnings`, list(cleared));
  api.notify("cold_chain.warning_closed", {
    warning_id: cleared.id,
    sscc: cleared.sscc,
    closed_at: cleared.closed_at as string,
    outcome: "CLEARED",
    incident_id: null,
    lead_time_seconds: null,
  });

  await expect(page.getByText("Excursion risk cleared")).toBeVisible();
  await expect(page.getByText("Early warning open")).toHaveCount(0);
  await expect(page.getByText("Closed early warnings (1)")).toBeVisible();
});

test("an open door is shown and named as the cause of a warning", async ({
  page,
  api,
}) => {
  const series = readings(6.2);
  const open = warning({ door_open: true });
  api
    .on(`GET /telemetry/shipments/${goods.sscc}/readings`, {
      ...series,
      items: series.items.map((item, index) => ({
        ...item,
        door_open: index > series.items.length - 40,
      })),
    })
    .on(`GET /telemetry/shipments/${goods.sscc}/warnings`, list(open));
  await signIn(page, page$);
  await expect(page.getByText("Cargo door")).toBeVisible();
  await expect(page.getByText(/Close it now/)).toBeVisible();
  await expect(page.getByText(/Check the reefer/)).toHaveCount(0);
});

test("shelf life follows the temperature history", async ({ page, api }) => {
  api.on(
    `GET /telemetry/shipments/${goods.sscc}/thermal-exposure`,
    reducedExposure(),
  );
  await signIn(page, page$);
  await expect(page.getByText("Shortened")).toBeVisible();
  await expect(page.getByText("12.08 h (3.36%)")).toBeVisible();
  await expect(page.getByText("3 h 49 min")).toBeVisible();
});
