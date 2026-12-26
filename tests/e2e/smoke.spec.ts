import { expect, test } from "@playwright/test";

test("home page renders and hydrates", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Isomorphic JavaScript" })).toBeVisible();
  await expect(page.getByText("Hello from a server-rendered React app.")).toBeVisible();
});

test("unknown route shows 404 page", async ({ page }) => {
  const response = await page.goto("/missing");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
