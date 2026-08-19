# Note

With two more days I'd add a real skeleton loader shaped like the actual
card layout instead of grey pulsing blocks, add a search box and price
sort since they're cheap once the data's already in state, and write a
couple of tests around the currency formatting and the retry logic,
since those are the two places a silent bug would be easiest to miss.

Where I got stuck: deciding what "error" should mean when the API fails
on the first try roughly a third of the time. A hard error on every
third load felt wrong, so I added retries — a judgment call the
assignment doesn't specify, and I picked 3 attempts / 500ms backoff
somewhat arbitrarily rather than from any real signal about the API's
actual failure pattern.

What I'm not happy with: the loading and error states are visually
generic (borders + grey boxes) rather than designed to match the rest
of the page — I prioritized correctness of the four required states
over polish there. Also, the "detect currency" fallback silently
assumes USD when the country call fails, which is a guess, not a
detection — a real version would probably ask the user instead.

## AI usage
[Fill in honestly: what you asked for, what you kept, what you rewrote,
and paste the actual shared chat link — not a summary.]
