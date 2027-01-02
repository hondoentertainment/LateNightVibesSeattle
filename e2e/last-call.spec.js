// @ts-check
const { test, expect } = require("@playwright/test");

// 11:40 PM on a Friday in Seattle, seen by someone whose phone is on New York time.
const LATE = new Date("2027-01-16T07:40:00Z");
test.use({ timezoneId: "America/New_York" });

test.describe("Last call", () => {
  test("says what you can still reach and when to leave by, on the city's clock", async ({ page }) => {
    await page.clock.setFixedTime(LATE);
    await page.goto("/last-call.html");
    await expect(page.getByText("It's 11:40 PM in Seattle.")).toBeVisible();
    await expect(page.getByLabel("I'm in")).toHaveValue("Capitol Hill");
    await expect(page.getByRole("heading", { name: /^\d+ places give you 1 hour or more$/ })).toBeVisible();
    await expect(page.locator("details[open] summary")).toContainText("Capitol Hill");
    await expect(page.locator("details[open] .lc-place").first()).toContainText("leave by");

    const count = async () => parseInt(await page.locator(".lc-summary h2").innerText(), 10);
    const byRide = await count();
    await page.getByLabel("Getting there").selectOption("walk");
    expect(await count()).toBeLessThan(byRide);
    await page.getByLabel("Leaving").selectOption("1620");
    await expect(page.getByRole("heading", { name: "Nothing left that fits" })).toBeVisible();

    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(wide).toBeLessThanOrEqual(0);

    // Choices are kept for next time, but not the hour.
    await page.reload();
    await expect(page.getByLabel("Getting there")).toHaveValue("walk");
    await expect(page.getByLabel("Leaving")).toHaveValue("now");
  });

  test("in the afternoon it plans for tonight", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2027-01-15T23:00:00Z"));
    await page.goto("/last-call.html");
    await expect(page.getByText("It's 3:00 PM in Seattle. Plan how late you can leave tonight.")).toBeVisible();
    await expect(page.getByLabel("Leaving")).toHaveValue("1320");
  });

  test("uses your location, and says so when you're somewhere else", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 47.668, longitude: -122.384 });
    await page.clock.setFixedTime(LATE);
    await page.goto("/last-call.html");
    await expect(page.locator("details").first()).toBeVisible();
    await page.getByRole("button", { name: "Use my location" }).click();
    await expect(page.getByLabel("I'm in").locator("option:checked")).toHaveText("My location, near Ballard");
    await expect(page.locator("details summary").first()).toContainText("Ballard");
  });
});
