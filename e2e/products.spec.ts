import { problem } from "./support/api";
import { expect, signIn, test } from "./support/test";

test("a product is registered with its shelf-life factor", async ({
  page,
  api,
}) => {
  api.handle("POST /products", () => ({
    status: 409,
    body: problem(409, "GTIN_ALREADY_EXISTS"),
  }));
  await signIn(page, "/en/catalog/products/new");

  await page.getByLabel(/^GTIN-14/).fill("08930001000018");
  await page.getByLabel("Product name").fill("Pasteurized fresh milk 1 L");
  await page.getByLabel(/^Min temperature/).fill("2");
  await page.getByLabel(/^Max temperature/).fill("8");
  const q10 = page.getByLabel("Shelf-life Q10");
  const save = page.getByRole("button", { name: "Create product" });

  await q10.fill("11");
  await save.click();
  await expect(
    page.getByText("Enter a number from 1 to 10 with at most two decimals."),
  ).toBeVisible();
  expect(api.bodyOf("POST /products")).toBeUndefined();

  await q10.fill("2.5");
  await save.click();
  await expect
    .poll(() => api.bodyOf("POST /products"))
    .toMatchObject({
      gtin: "08930001000018",
      min_temp_celsius: 2,
      max_temp_celsius: 8,
      shelf_life_q10: 2.5,
    });
});
