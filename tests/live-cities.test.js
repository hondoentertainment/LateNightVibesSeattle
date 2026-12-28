import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CITIES, getLiveCities, isCityLive } from "../lib/cities.js";
import { loadDataFromCSV, directionsLink, venueMapLink } from "../lib/core.js";

const root = path.resolve(__dirname, "..");

describe("live cities", () => {
  it("always includes Seattle", () => {
    expect(isCityLive("seattle")).toBe(true);
  });

  it("rejects unknown cities", () => {
    expect(isCityLive("tokyo")).toBe(false);
  });

  it("keeps cities with placeholder venues out of the menu", () => {
    const live = getLiveCities().map((c) => c.slug);
    expect(live).not.toContain("new-york");
    expect(live).not.toContain("los-angeles");
    expect(live.length).toBeLessThan(Object.keys(CITIES).length);
  });

  it.each(getLiveCities().filter((c) => c.slug !== "seattle").map((c) => [c.slug, c.csv]))(
    "%s lists a street address for every venue",
    (_slug, csv) => {
      const venues = loadDataFromCSV(fs.readFileSync(path.join(root, csv), "utf8"));
      expect(venues.filter((v) => !v.Address).map((v) => v.Name)).toEqual([]);
    }
  );
});

describe("directions", () => {
  it("drops the fixed starting point so directions start where the visitor is", () => {
    expect(directionsLink(
      "https://www.google.com/maps/dir/?api=1&origin=Little+Red+Hen+Seattle&destination=Canon+Seattle&travelmode=driving"
    )).toBe("https://www.google.com/maps/dir/?api=1&destination=Canon+Seattle");
  });

  it("leaves other links alone", () => {
    expect(directionsLink("https://example.com/?origin=x")).toBe("https://example.com/?origin=x");
    expect(directionsLink("")).toBe("");
  });

  it("builds a link from the address when a city has none", () => {
    expect(venueMapLink({ Name: "Mohawk", Address: "912 Red River St" }, "Austin, TX"))
      .toBe("https://www.google.com/maps/dir/?api=1&destination=Mohawk%2C%20912%20Red%20River%20St%2C%20Austin%2C%20TX");
  });

  it("gives every Seattle venue directions without a starting point", () => {
    const venues = loadDataFromCSV(fs.readFileSync(path.join(root, "data/seattle.csv"), "utf8"));
    expect(venues.length).toBeGreaterThan(300);
    expect(venues.every((v) => /destination=/.test(v["Google Maps Driving Link"]))).toBe(true);
    expect(venues.some((v) => /origin=/.test(v["Google Maps Driving Link"]))).toBe(false);
  });
});
