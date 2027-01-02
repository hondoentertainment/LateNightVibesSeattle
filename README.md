# Late Night Vibes

Find somewhere good that is still open. Late Night Vibes lists bars, restaurants and venues with late closing times, sorted by vibe and neighborhood, and helps a group turn them into a plan for the night.

Live site: https://late-night-vibes-seattle.vercel.app

## What it does

| Page | Purpose |
| --- | --- |
| `index.html` | Browse venues as a grid or map, filter by area, vibe and closing time, save favorites |
| `last-call.html` | Say where you are and how long you want to stay, and see what you can still reach, how long you'd have there and when to leave by |
| `recommend.html` | Pick a place you like and get similar ones nearby |
| `planner.html` | Build a multi-stop night and share it as a link |
| `neighborhoods.html` | Compare two areas side by side |
| `mood.html`, `squad.html`, `replay.html`, `safety.html` | Search by mood, vote as a group, look back on a night, safety tools |
| `submit.html` | Suggest a venue. The form prepares a GitHub issue, which the visitor sends |

It is a static site with no framework, build step or server. It also installs as an app and works offline after the first visit.

## Run it

```bash
npm install
cp config.example.js config.js   # optional settings, safe to leave empty
npx serve .
```

## Test it

```bash
npm test              # unit tests
npm run lint
npm run validate      # checks every venue file
npx playwright install chromium
npm run test:e2e:chromium
```

These run on every pull request, and again before a deploy.

## Cities and venue data

Each city is a CSV in `data/`, registered in `lib/cities.js`.

- **Seattle** is the main dataset, with 325 venues. It has closing times but no street addresses.
- **20 other cities** list venues with street addresses.
- **10 cities are held back** as "coming soon" (`COMING_SOON` in `lib/cities.js`), because their files contain generic placeholder names without addresses: Chicago, Dallas, Houston, Los Angeles, New York, Philadelphia, Phoenix, San Antonio, San Diego and San Jose.

To launch a held-back city, replace its CSV with real venues and addresses, then remove it from `COMING_SOON`. `tests/live-cities.test.js` fails if a live city other than Seattle has a venue without an address.

The coordinates in the CSVs were generated and many are miles out, so the site ignores them. Maps, distances and Last Call place each venue near the middle of its neighborhood (`lib/geo.js`), and the map says so. Real coordinates would need a geocoding service.

"Open now" and the other time features use the clock of the city being browsed (`timeZone` in `lib/cities.js`), not the visitor's.

Closing times are typed in by hand and are not refreshed automatically, so visitors should check with the venue.

## Optional settings

`config.js` takes a Google Places key for venue photos and a Plausible domain for analytics. Both are off when empty. The Places key is visible to visitors, so restrict it to your domain.

## Things to know

- Favorites, plans and history live in the visitor's browser. There are no accounts.
- `admin.html` edits data in your own browser only. Its token is in the public code, so it is not a security control.
- See `agents.md` for the code map.
