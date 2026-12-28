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

test("client navigation works for file-based routes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { name: "About" })).toBeVisible();
  await expect(page.getByText("About this app.")).toBeVisible();
});

test("nested layout and dynamic route render", async ({ page }) => {
  const response = await page.goto("/users/42");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "User" })).toBeVisible();
  await expect(page.getByText("User: 42")).toBeVisible();
});

test("client navigation runs loader for dynamic route", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "User 42" }).click();
  await expect(page).toHaveURL(/\/users\/42$/);
  await expect(page.getByRole("heading", { name: "User" })).toBeVisible();
  await expect(page.getByText("User: 42")).toBeVisible();
});

test("no recoverable hydration errors on home page", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(String(err)));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Isomorphic JavaScript" })).toBeVisible();
  expect(errors.filter((m) => m.includes("[hydration]") || m.includes("Hydration failed"))).toEqual([]);
});

test("contact form action works via client navigation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Contact" }).click();
  await expect(page).toHaveURL(/\/contact$/);
  await page.getByLabel("Name").fill("Sean");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Thanks, Sean!")).toBeVisible();
});
