/**
 * "Last call": which places you can still reach, how long you'd have there, and when to leave by.
 *
 * The night runs on one clock, in minutes from midnight at the start of the evening, so 1:30 AM is 1530.
 * Venues are only placed to the neighborhood, so travel is measured between neighborhoods and
 * rounded up to 5 minutes. UMD: window.LNVLastCall in the browser, module.exports in Node.
 */
(function (exports) {
  "use strict";

  var core = typeof require !== "undefined" ? require("./core") : window.LNVCore;

  var SAME_AREA_MILES = 0.6;
  var NEARBY = 20;
  // Streets are longer than a straight line.
  var DETOUR = 1.3;

  /** Early morning belongs to the night before. */
  function toNight(minutes) {
    return minutes < 540 ? minutes + 1440 : minutes;
  }

  function closingMinute(venue) {
    var m = core.parseTimeToMinutes(venue["Typical Closing Time"]);
    return m === null ? null : toNight(m);
  }

  /** The middle of each neighborhood that has venues and a known place on the map. */
  function areaCenters(venues, getAreaCenter) {
    var centers = {};
    venues.forEach(function (v) {
      var area = core.normalizeValue(v.Area);
      if (area in centers) return;
      var at = getAreaCenter(area);
      if (at) centers[area] = { lat: at[0], lng: at[1] };
    });
    return centers;
  }

  function nearestArea(centers, point) {
    var best = null;
    Object.keys(centers).forEach(function (area) {
      var miles = core.haversineMiles(point.lat, point.lng, centers[area].lat, centers[area].lng);
      if (!best || miles < best.miles) best = { area: area, miles: miles };
    });
    return best;
  }

  /** Minutes from one point to another, on foot or by car including a short wait for a ride. */
  function travelMinutes(from, to, mode) {
    var miles = core.haversineMiles(from.lat, from.lng, to.lat, to.lng) * DETOUR;
    if (miles < SAME_AREA_MILES) return 10;
    var minutes = mode === "walk" ? miles * 20 : 6 + miles * 3;
    return Math.max(10, Math.ceil(minutes / 5) * 5);
  }

  /**
   * @param {{venues: object[], centers: object, from: {lat:number,lng:number}, leaveAt: number, stay: number, mode: string, tag: string}} q
   * leaveAt is on the night clock. Returns neighborhoods nearest first, each with its places, latest first.
   */
  function lastCall(q) {
    var centers = q.centers;
    var areas = {};
    var tooLate = 0;
    var unknown = [];
    q.venues.forEach(function (venue) {
      var area = core.normalizeValue(venue.Area);
      if (!centers[area]) return;
      if (q.tag && !core.getVibeSet(venue).has(q.tag)) return;
      var closes = closingMinute(venue);
      if (closes === null) { unknown.push(venue); return; }
      var travel = travelMinutes(q.from, centers[area], q.mode);
      var leaveBy = closes - q.stay - travel;
      if (leaveBy < q.leaveAt) { tooLate++; return; }
      if (!areas[area]) areas[area] = { area: area, travel: travel, places: [] };
      areas[area].places.push({ venue: venue, travel: travel, closes: closes, leaveBy: leaveBy, minutesThere: closes - q.leaveAt - travel });
    });
    var list = Object.keys(areas).map(function (key) {
      var group = areas[key];
      group.places.sort(function (a, b) { return b.closes - a.closes || a.venue.Name.localeCompare(b.venue.Name); });
      group.leaveBy = group.places[0].leaveBy;
      return group;
    }).sort(function (a, b) { return a.travel - b.travel || b.places.length - a.places.length; });
    var places = list.reduce(function (all, g) { return all.concat(g.places); }, []);
    return {
      areas: list,
      count: places.length,
      // Places nearby that drop off the list within half an hour, most urgent first.
      soon: places.filter(function (p) { return p.leaveBy - q.leaveAt <= 30 && p.travel <= NEARBY; })
        .sort(function (a, b) { return a.leaveBy - b.leaveBy || a.travel - b.travel; }),
      // After this, nothing on the list is left.
      lastChance: places.length ? Math.max.apply(null, places.map(function (p) { return p.leaveBy; })) : null,
      tooLate: tooLate,
      unknown: unknown,
    };
  }

  /** "1 h 20 min" */
  function durationLabel(minutes) {
    var h = Math.floor(minutes / 60);
    var m = minutes % 60;
    return [h ? h + " h" : "", m || !h ? m + " min" : ""].filter(Boolean).join(" ");
  }

  exports.toNight = toNight;
  exports.areaCenters = areaCenters;
  exports.nearestArea = nearestArea;
  exports.travelMinutes = travelMinutes;
  exports.lastCall = lastCall;
  exports.durationLabel = durationLabel;
})(typeof module !== "undefined" ? module.exports : (window.LNVLastCall = {}));
