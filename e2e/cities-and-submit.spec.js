// @ts-check
const { test, expect } = require("@playwright/test");
const { skipOnboarding, waitForBrowseReady } = require("./fixtures");

test.describe("Cities", () => {
  test("live cities open and placeholder cities do not", async ({ page }) => {
    await page.goto("/cities.html");
    await expect(page.getByRole("link", { name: /Austin/ })).toBeVisible();
    await expect(page.getByText("New York City", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /New York City/ })).toHaveCount(0);

    await skipOnboarding(page);
    await page.getByRole("link", { name: /Austin/ }).click();
    await waitForBrowseReady(page);
    await expect(page).toHaveTitle(/Austin/);
  });

  test("a link to a placeholder city falls back to Seattle", async ({ page }) => {
    await skipOnboarding(page);
    await page.goto("/index.html?city=new-york");
    await waitForBrowseReady(page);
    await expect(page).toHaveTitle(/Seattle/);
  });
});

test.describe("Submit a venue", () => {
  test("offers neighborhoods straight away and prepares a suggestion to send", async ({ page }) => {
    await page.goto("/submit.html");
    await expect(page.locator("#neighborhoodSelect")).toBeEnabled();
    await page.locator("#neighborhoodSelect").selectOption("Ballard");
    await page.locator("#venueName").fill("Test Tavern");
    await page.locator("#venueCategory").selectOption({ index: 1 });
    await page.locator("#venueClosing").fill("2:00 AM");
    await page.getByRole("button", { name: "chill" }).click();
    await page.locator("#submitForm button[type=submit]").click();
    await expect(page.getByRole("heading", { name: "One more step" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Send suggestion" }))
      .toHaveAttribute("href", /issues\/new\?title=Venue%20suggestion%3A%20Test%20Tavern/);
  });
});
