(function () {
  "use strict";

  const { normalizeValue, loadDataFromCSV, minutesToLabel, cityClock, getVibeSet } = window.LNVCore;
  const { toNight, areaCenters, nearestArea, lastCall, durationLabel } = window.LNVLastCall;
  const city = window.LNVCities.getCurrentCity();
  const SAVED_KEY = window.LNVCities.getCityKey("lnv_last_call");
  const SHOWN = 6;
  const WANTS = [["food-focused", "Food"], ["dancey", "Dancing"], ["live-music", "Live music"], ["karaoke", "Karaoke"], ["divey", "A dive bar"], ["date-friendly", "A date"], ["chill", "Somewhere chill"]];

  const $ = (id) => document.getElementById(id);
  const areaLabel = (area) => area.replace(/_/g, " / ");
  const clock = (night) => minutesToLabel(night % 1440);
  let venues = [];
  let centers = {};
  let here = null; // set by "Use my location"

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function option(value, label) {
    const o = el("option", "", label);
    o.value = value;
    return o;
  }

  const nowNight = () => toNight(cityClock().minutes);
  /** The list covers places open after 9 PM, so earlier in the day it plans for tonight. */
  const isNight = () => nowNight() >= 21 * 60;

  function fillWhen() {
    const select = $("when");
    const before = select.value;
    select.replaceChildren();
    const now = nowNight();
    if (isNight()) select.append(option("now", `Now (${clock(now)})`));
    const first = Math.max(21 * 60, Math.floor(now / 30) * 30 + 30);
    for (let t = first; t <= 27 * 60; t += 30) select.append(option(String(t), clock(t)));
    select.value = before && [...select.options].some((o) => o.value === before) ? before : (isNight() ? "now" : String(22 * 60));
  }

  function save() {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify({ from: $("from").value, mode: $("mode").value, stay: $("stay").value, want: $("want").value }));
    } catch (_) { /* private browsing */ }
  }

  function restore() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(SAVED_KEY)) || {}; } catch (_) { /* nothing saved */ }
    ["from", "mode", "stay", "want"].forEach((id) => {
      if (saved[id] !== undefined && [...$(id).options].some((o) => o.value === saved[id])) $(id).value = saved[id];
    });
  }

  function placeRow(p, showArea) {
    const li = el("li", "lc-place");
    const info = el("div", "lc-place-info");
    const link = normalizeValue(p.venue["Google Maps Driving Link"]);
    const name = el(/^https:/.test(link) ? "a" : "span", "lc-place-name", p.venue.Name);
    if (name.tagName === "A") { name.href = link; name.target = "_blank"; name.rel = "noopener"; }
    const meta = [normalizeValue(p.venue.Category), showArea ? areaLabel(p.venue.Area) : "", `closes around ${clock(p.closes)}`];
    info.append(name, el("div", "lc-place-meta", meta.filter(Boolean).join(" · ")));
    const time = el("div", "lc-place-time");
    time.append(el("strong", "", durationLabel(p.minutesThere)), el("span", "", `leave by ${clock(p.leaveBy)}`));
    li.append(info, time);
    return li;
  }

  function placeList(places, showArea) {
    const wrap = el("div");
    const ul = el("ul", "lc-places");
    ul.append(...places.slice(0, SHOWN).map((p) => placeRow(p, showArea)));
    wrap.append(ul);
    if (places.length > SHOWN) {
      const more = el("button", "lc-more", `Show ${places.length - SHOWN} more`);
      more.type = "button";
      more.addEventListener("click", () => {
        const added = places.slice(SHOWN).map((p) => placeRow(p, showArea));
        ul.append(...added);
        more.remove();
        const first = added[0].querySelector("a");
        if (first) first.focus();
      });
      wrap.append(more);
    }
    return wrap;
  }

  function render() {
    const results = $("results");
    const openAreas = new Set([...results.querySelectorAll("details[open]")].map((d) => d.dataset.area));
    const isFirst = !results.querySelector("details");
    const from = $("from").value === "here" ? here : centers[$("from").value];
    const leaveAt = $("when").value === "now" ? nowNight() : Number($("when").value);
    const stay = Number($("stay").value);
    const found = lastCall({ venues, centers, from, leaveAt, stay, mode: $("mode").value, tag: $("want").value });
    results.replaceChildren();

    const stayText = $("stay").selectedOptions[0].textContent;
    const summary = el("section", "lc-summary");
    if (!found.count) {
      summary.append(el("h2", "", "Nothing left that fits"), el("p", "", `Leaving at ${clock(leaveAt)}, no listed place gives you ${stayText}. Try a shorter stay, a ride instead of walking, or another neighborhood.`));
      results.append(summary);
    } else {
      const left = found.lastChance - leaveAt;
      summary.append(
        el("h2", "", `${found.count} ${found.count === 1 ? "place gives" : "places give"} you ${stayText} or more`),
        el("p", "", left > 0
          ? `Leave by ${clock(found.lastChance)} at the very latest, ${durationLabel(left)} ${$("when").value === "now" ? "from now" : `after ${clock(leaveAt)}`}. After that, nothing listed fits.`
          : "This is the last moment. Leave now.")
      );
      if (found.tooLate) summary.append(el("p", "lc-note", `${found.tooLate} other ${found.tooLate === 1 ? "place closes" : "places close"} too soon.`));
      results.append(summary);

      if (found.soon.length && found.soon.length < found.count) {
        const soon = el("section", "lc-soon");
        soon.append(el("h2", "", "Go soon or miss it"), placeList(found.soon, true));
        results.append(soon);
      }
      const list = el("section");
      list.append(el("h2", "", "By neighborhood, nearest first"));
      found.areas.forEach((g, i) => {
        const details = el("details", "lc-area");
        details.dataset.area = g.area;
        details.open = isFirst ? i === 0 : openAreas.has(g.area);
        const head = el("summary");
        const title = el("span", "lc-area-name", areaLabel(g.area));
        const sub = el("span", "lc-area-meta", `about ${g.travel} min away · ${g.places.length} ${g.places.length === 1 ? "place" : "places"} · leave by ${clock(g.leaveBy)}`);
        head.append(title, sub);
        details.append(head, placeList(g.places, false));
        list.append(details);
      });
      results.append(list);
    }
    if (found.unknown.length) {
      results.append(el("p", "lc-note", `Closing time not listed, so not counted: ${found.unknown.map((v) => v.Name).slice(0, 8).join(", ")}${found.unknown.length > 8 ? " and others" : ""}.`));
    }
    $("intro").textContent = isNight()
      ? `It's ${clock(nowNight())} in ${city.name}. Here's what you can still get to, and how long you'd have there.`
      : `It's ${clock(nowNight())} in ${city.name}. Plan how late you can leave tonight.`;
  }

  function locate() {
    const note = $("note");
    if (!navigator.geolocation) { note.textContent = "This browser can't share a location. Pick your neighborhood instead."; return; }
    note.textContent = "Finding you...";
    navigator.geolocation.getCurrentPosition((pos) => {
      const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const near = nearestArea(centers, point);
      if (near.miles > 30) { note.textContent = `You're ${Math.round(near.miles)} miles from ${city.name}. Pick a neighborhood instead.`; return; }
      here = point;
      if (!$("from").querySelector('[value="here"]')) $("from").prepend(option("here", ""));
      $("from").querySelector('[value="here"]').textContent = `My location, near ${areaLabel(near.area)}`;
      $("from").value = "here";
      note.textContent = "Your location stays on this device.";
      render();
    }, () => { note.textContent = "Your location isn't available. Pick your neighborhood instead."; }, { timeout: 10000, maximumAge: 300000 });
  }

  async function load() {
    try {
      const resp = await fetch(city.csv);
      if (!resp.ok) throw new Error("Fetch failed");
      venues = loadDataFromCSV(await resp.text());
    } catch (_) {
      const again = el("button", "btn-primary", "Try again");
      again.type = "button";
      again.addEventListener("click", load);
      const note = el("p", "lc-note", "The list of places didn't load. Check your connection.");
      note.setAttribute("role", "alert");
      $("results").replaceChildren(note, again);
      return;
    }
    centers = areaCenters(venues, (area) => window.LNVGeo.getAreaCenter(area, city.slug));
    const size = {};
    venues.forEach((v) => { size[v.Area] = (size[v.Area] || 0) + 1; });
    const areas = Object.keys(centers).sort((a, b) => a.localeCompare(b));
    $("from").replaceChildren(...areas.map((a) => option(a, areaLabel(a))));
    $("from").value = areas.slice().sort((a, b) => size[b] - size[a])[0];
    $("want").append(...WANTS.filter(([tag]) => venues.some((v) => getVibeSet(v).has(tag))).map(([tag, label]) => option(tag, label)));
    restore();
    fillWhen();
    render();
  }

  document.title = `Last Call — Late Night Vibes ${city.name}`;
  $("form").addEventListener("submit", (e) => e.preventDefault());
  $("form").addEventListener("change", () => { save(); render(); });
  $("locate").addEventListener("click", locate);
  // Keep the clock honest while the page stays open.
  setInterval(() => { if (venues.length && !document.hidden) { fillWhen(); render(); } }, 60000);
  document.addEventListener("visibilitychange", () => { if (venues.length && !document.hidden) { fillWhen(); render(); } });
  load();
})();
