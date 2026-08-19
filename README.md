# Skillpath — Junior Developer Assignment

A Framer landing page for a fake learning platform ("Skillpath"), with a
live-data courses section built as a React code component.

**Live page:** https://bulky-brand-492490.framer.app/
**Note / retro:** [`NOTE.md`](NOTE.md)

## What's in this repo

- [`src/CoursesSection.tsx`](src/CoursesSection.tsx) — the code component. This is the whole assignment's actual test: it fetches `GET /assignment/course-data` and `GET /assignment/country-code` from `https://syncsphere-hiv6.onrender.com`, handles the ~1-in-3 failure rate on both endpoints, formats price in the right currency, and exposes two property controls (accent color, max courses shown).

## API

```
Base URL: https://syncsphere-hiv6.onrender.com

GET /assignment/course-data    -> Course[]   (5–10 items, count varies)
GET /assignment/country-code   -> { country_code: "IN" | "US" }
```

Both endpoints are unauthenticated GET-only, and both return a 404 or 500
roughly 1 in 3 calls on purpose — that failure rate is what the courses
section is actually built to survive.

## Setting this up in Framer (do this yourself, in the Framer app)

1. Create a new Framer project, name the page "Skillpath."
2. **Hero section** — plain Framer layers, no code needed:
   - Headline (e.g. "Learn skills that actually pay off")
   - One subhead line
   - One button (link it wherever — doesn't need to go anywhere real)
3. **Courses section** — this is the code component:
   - In Framer, go to Assets → Code → **New Code File**, paste in `CoursesSection.tsx`.
   - Drag the component onto the canvas from the Assets panel.
   - Set width to `100%` / fill, and give it a fixed position under the hero.
   - You should see two property controls in the right-hand panel: **Accent Color** and **Max Courses** — confirm changing them updates the canvas without touching code.
4. **Footer section** — plain Framer layers:
   - Three text links (e.g. "About", "Courses", "Contact") — don't need real destinations.
   - One copyright line, e.g. "© 2026 Skillpath."
5. Publish the page (free plan is fine) and grab the published URL.

## Why the component is built the way it is

- **Retries before erroring.** Both endpoints fail ~1/3 of the time *on purpose*. A single failed request isn't a real outage, so `fetchWithRetry` tries up to 3 times (with a short backoff) before surfacing an error. This isn't hiding the flakiness — the four required states (loading / error / empty / success) are all still real and reachable, it just means a genuinely broken API (not just a lucky bad roll) is what triggers the error state, which is closer to how you'd want this to behave in production.
- **The two endpoints are fetched independently, in parallel**, using `Promise.allSettled`, because they're unrelated data with unrelated failure rates. If courses load but country-code fails, the section still renders with a "showing USD" note instead of going blank — losing the country doesn't lose the content. If courses fail, that's the actual error state, because there's nothing to show without them.
- **Currency math**: `pricePaise / 100` for INR, `priceUsdCents / 100` for USD, formatted with `Intl.NumberFormat`. `199900` paise is ₹1,999, not ₹1,99,900 — the assignment calls this out explicitly as an instant fail if gotten wrong.
- **Grid** uses CSS `grid-template-columns` with media queries (3 / 2 / 1 columns) rather than assuming a fixed card count, since the API returns 5–10 courses at random.
- **Fourth field shown per card**: `mainCategory`, as a small tag above the title — a learner deciding whether to click into a course cares what subject it's in more than, say, the internal `courseCode` or `mangoId`.
- **Only GET, no custom headers** — avoids CORS preflight requests entirely and satisfies the "every other method returns 405" rule by construction (there's no code path that could send anything else).

## Known limitations / what I'd fix with more time

See [`NOTE.md`](NOTE.md) for the honest, ≤200-word version required by the assignment.
