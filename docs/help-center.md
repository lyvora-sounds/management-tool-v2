# Help center

A public `/help` area (no sign-in needed; `middleware.ts` lists it as public) with step-by-step guides to what each part of Kikiboard does. A signed-in person finds it in the sidebar, above Settings.

## How it is built

- `lib/help.ts` lists the guides (slug, number of steps), the screenshots by `slug:step`, and the order for previous/next.
- The words live in `messages/{en,es,tl}.json` under `help`: `help.guides.<slug>.title`, `.summary` and `.steps.<n>.title` / `.body`. A guide is one task a person wants to do, not one screen.
- `app/(routes)/(help)/help/`: the layout (header with the language switcher and a link back to the app, a list of guides), the index with search (`components/Help/HelpSearch.tsx`, filters over the whole text of each guide as you type) and `[slug]` (a table of the steps, the steps with their screenshot, previous and next). Pages are static (`generateStaticParams`).
- Screenshots are `public/help/*.jpg` (800 × 500, English interface, light theme, one board with demo data).

## Adding or changing a guide

1. Add the slug and step count to `HELP_GUIDES`.
2. Write `title`, `summary` and every step in the three languages (`pnpm i18n:check` keeps the glossary: "tickets" and "boards" stay in English). `tests/unit/help.test.ts` fails if a guide or a step is missing in a language, if a step has no real text, or if a screenshot does not exist.
3. To give a step a screenshot, put the file in `public/help/` and add it to `HELP_IMAGES`. A step without one is text only; the text must be enough to follow it.

## Known limits

- The screenshots are taken by hand (the built-in browser against a local board), not generated: after a visible change to a screen they have to be taken again. A `pnpm docs:media` command that regenerates them from a seeded demo board (Playwright) is still to do.
- No videos yet, and no "was this helpful" control: it would need somewhere to store the answers.
- The guides cover the first six tasks (first board, tickets, relations and roadmap, Kiki, teams and roles, personalization). Integrations (GitHub, Slack, MCP) and the calendar are still to write.
