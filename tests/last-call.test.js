import { describe, it, expect } from "vitest";
import { cityClock } from "../lib/core.js";
import { CITIES } from "../lib/cities.js";
import { areaCenters, durationLabel, lastCall, nearestArea, toNight, travelMinutes } from "../lib/last-call.js";

const place = (Name, Area, closing, tags = "") => ({ Name, Area, "Typical Closing Time": closing, "Vibe Tags": tags });
// Five miles apart, north to south.
const venues = [
  place("Early", "North", "11:00 PM", "chill"),
  place("Late", "North", "2:00 AM", "dancey"),
  place("Far", "South", "2:00 AM", "dancey, food-focused"),
  place("Mystery", "South", "Late"),
  place("Nowhere", "Strip Clubs", "4:00 AM"),
];
const spots = { North: [47.67, -122.38], South: [47.6, -122.38] };
const centers = areaCenters(venues, (area) => spots[area]);
const north = { lat: 47.67, lng: -122.38 };
const ask = (over) => lastCall({ venues, centers, from: north, leaveAt: 22 * 60, stay: 60, mode: "ride", tag: "", ...over });
const names = (r) => r.areas.flatMap((g) => g.places.map((p) => p.venue.Name));

describe("city time", () => {
  const moment = new Date("2027-01-16T07:40:00Z");
  it("is the time in the city being browsed", () => {
    expect(cityClock(moment, CITIES.seattle.timeZone)).toEqual({ hour: 23, minutes: 23 * 60 + 40, day: 5 });
    expect(cityClock(moment, CITIES.baltimore.timeZone)).toEqual({ hour: 2, minutes: 160, day: 6 });
  });
  it("is known for every city", () => {
    Object.values(CITIES).forEach((c) => expect(() => cityClock(moment, c.timeZone), c.slug).not.toThrow());
    expect(Object.values(CITIES).filter((c) => !c.timeZone)).toEqual([]);
  });
});

describe("lastCall", () => {
  it("counts back from closing: travel plus the time you want there", () => {
    const r = ask();
    expect(names(r)).toEqual(["Late", "Far"]);
    const late = r.areas[0].places[0];
    expect(late).toMatchObject({ travel: 10, closes: 26 * 60, leaveBy: 26 * 60 - 70, minutesThere: 230 });
    expect(r.tooLate).toBe(1);
    expect(r.unknown.map((v) => v.Name)).toEqual(["Mystery"]);
    expect(r.lastChance).toBe(late.leaveBy);
  });
  it("still offers the early closer if you leave in time, and marks it as urgent", () => {
    const r = ask({ leaveAt: 21 * 60 + 30 });
    expect(r.soon.map((p) => p.venue.Name)).toEqual(["Early"]);
  });
  it("includes a place at the exact last minute and drops it a minute later", () => {
    const by = ask().lastChance;
    expect(names(ask({ leaveAt: by }))).toEqual(["Late"]);
    expect(ask({ leaveAt: by + 1 })).toMatchObject({ count: 0, lastChance: null, soon: [] });
  });
  it("walking rules out what a ride can reach", () => {
    expect(names(ask({ leaveAt: 24 * 60, mode: "ride" }))).toContain("Far");
    expect(names(ask({ leaveAt: 24 * 60, mode: "walk" }))).toEqual(["Late"]);
  });
  it("filters by what you want", () => {
    expect(names(ask({ tag: "food-focused" }))).toEqual(["Far"]);
  });
  it("leaves out groups with no place on the map", () => {
    expect(Object.keys(centers)).toEqual(["North", "South"]);
  });
});

describe("helpers", () => {
  it("early morning belongs to the night before", () => {
    expect([toNight(90), toNight(23 * 60), toNight(0)]).toEqual([1530, 1380, 1440]);
  });
  it("travel is rounded up to 5 minutes and never under 10", () => {
    expect(travelMinutes(north, north, "walk")).toBe(10);
    expect(travelMinutes(north, { lat: 47.6, lng: -122.38 }, "ride") % 5).toBe(0);
  });
  it("finds the nearest neighborhood", () => {
    expect(nearestArea(centers, { lat: 47.61, lng: -122.38 }).area).toBe("South");
  });
  it("writes durations plainly", () => {
    expect([5, 60, 95, 0].map(durationLabel)).toEqual(["5 min", "1 h", "1 h 35 min", "0 min"]);
  });
});
