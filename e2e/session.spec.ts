import { expect, signIn, test } from "./support/test";

test("a protected page asks for a sign-in", async ({ page }) => {
  await page.goto("/en/shipments");
  await expect(page).toHaveURL(/\/en\/login/);
});

test("a wrong password is refused with an explanation", async ({ page }) => {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill("admin@sgfresh.example");
  await page.getByLabel(/^Password/).fill("wrong-password-1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByText("Invalid email address or password."),
  ).toBeVisible();
});

test("a session survives a reload", async ({ page, context }) => {
  await signIn(page, "/en/shipments");
  await expect(page.getByText("SHP-2026-000001").first()).toBeVisible();

  // The refresh token stays in an encrypted, HttpOnly cookie.
  const cookie = (await context.cookies()).find(
    (item) => item.name === "veritrace_session",
  );
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });

  await page.reload();
  await expect(page.getByText("SHP-2026-000001").first()).toBeVisible();
});

test("the overview reports the forecast quality in both languages", async ({
  page,
}) => {
  await signIn(page, "/en");
  await expect(page.getByText("Forecast quality, last 7 days")).toBeVisible();
  await expect(page.getByText("3 of 4 warnings led to a breach")).toBeVisible();
  await page.goto("/vi");
  await expect(
    page.getByText("Chất lượng dự báo", { exact: false }),
  ).toBeVisible();
});
