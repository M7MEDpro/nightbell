# Nightbell

A chat receptionist for a hotel. It answers questions, shows the rooms that are really free, books one, and fetches a person when it should. React, TypeScript, Supabase and Claude.

[![Watch the promo](media/preview.webp)](media/promo.mp4)

[Watch the full promo, with sound](media/promo.mp4)

![Nightbell](media/cover.png)

## What's in it

- A chat that goes on any website with one line. The hotel page in this repo is plain HTML and uses that same line.
- Rooms, prices and dates that come from the room book. The assistant can't write a price of its own.
- A ten-minute hold while the guest fills in three fields. The room key hangs pale until the stay is booked, then takes its colour.
- An honest "I don't know". A question with no written answer goes to the team instead of being guessed.
- A desk for the team: step into any chat while it is happening, hand it back, see every stay on one chart, and write the missing answers.
- Works by keyboard, at 320 pixels wide, with storage blocked, and calmly for people who ask for less motion.

## Running it

```
npm install
npm run dev
```

Then open the hotel at `/`, and the team's desk at `/desk.html` in a second tab. The two talk to each other, so you can be the guest and the receptionist.

That is the demo. It keeps everything in the browser and uses a small scripted assistant, so it needs no account and no key. To try the assistant from a terminal, run `node scripts/ask.mjs "a room for Friday, two of us"`.

## Putting it on a site

```html
<script type="module" src="https://your-nightbell.example/nightbell.js"></script>
```

That draws the bell. Any button can open the chat as well, and can ask something straight away:

```html
<button data-nightbell="Can we bring a dog?">Bringing a dog?</button>
```

## With a real backend

1. Create a Supabase project, run `supabase/migrations`, then `supabase/seed.sql`.
2. Fill in the two values from `.env.example`. The key is the publishable one.
3. Deploy the function that talks to Claude with `supabase functions deploy porter --no-verify-jwt`, and give it a key with `supabase secrets set ANTHROPIC_API_KEY=...`. The key stays in Supabase and never reaches a browser.
4. Add the people who may open the desk to the `team` table.

The function uses Claude Opus 5.6, which needs 30-day data retention on your Anthropic account. To try Claude on your own machine first: `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`

## What the assistant may do

Claude reads the message and chooses. It never decides what is true.

It has tools to look up free rooms, show the calendar, find a stay and fetch a person. The cards with rooms and prices are drawn from the database's answer, not from the model's words. Before a reply is shown, the code checks its text: a reply with a price the hotel never gave, or a claim that something is booked, never reaches the guest. Claude gets one more try, and then a person is called.

Booking isn't one of its tools. The guest presses the button, and Postgres checks the dates, the guests and the dog, and works out the price itself. Two stays can't share a room, because an exclusion constraint on the table refuses the second one, even when both arrive in the same moment.

When someone from the team steps in, the assistant stops. If it was halfway through an answer, that answer is dropped.

Browsers can't read any table. They can call a short list of functions, and a guest needs the chat's own id to see it.

## Tests

```
npm test
npm run test:db
```

The first covers the reading of dates and people, the scripted assistant, the check on Claude's replies, and the function with a stand-in for Claude. The second runs the real migration on PGlite, with six guests racing for three rooms. `film/check.mjs` walks the running app through eight widths, the keyboard, a hold that runs out, a full house, two tabs at once, broken storage and reduced motion.

## Good to know

- The Marram, its rooms, its guests and its prices are invented.
- The Supabase and Claude side is covered by tests with stand-ins. It has not been run against a hosted project or a real key.
- The scripted assistant in the demo understands ordinary questions in English. It is much simpler than Claude.
- No email is sent and no payment is taken. Guests pay when they leave.
- Checked in Chrome, on a desktop and at phone sizes. Not yet in Safari or on a real phone.

## Credits

The typeface is Albert Sans, under the Open Font License. Photos from Unsplash, by [@antonioaaaraujo](https://unsplash.com/@antonioaaaraujo), [@danielcgold](https://unsplash.com/@danielcgold), [@ikhbale](https://unsplash.com/@ikhbale), [@ilpadre](https://unsplash.com/@ilpadre), [@grantritchie](https://unsplash.com/@grantritchie), [@walesoutdoors](https://unsplash.com/@walesoutdoors), [@freshseteyes](https://unsplash.com/@freshseteyes), [@ruben_aster](https://unsplash.com/@ruben_aster), [@roel](https://unsplash.com/@roel) and [@hovansang18](https://unsplash.com/@hovansang18).

`film/` holds the scripts that recorded the promo from the real app, frame by frame.
