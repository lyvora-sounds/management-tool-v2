# Help center

A public `/help` area (no sign-in needed; `middleware.ts` lists it as public) with step-by-step guides to what each part of Kikiboard does. A signed-in person finds it in the sidebar, above Settings.

## What is in it

Eleven guides, each a task a person wants to do (not one page per screen), in English, Spanish and Tagalog: organizations, creating a first board from scratch, views and the board menu, everything inside a ticket, relations and the roadmap, working with Kiki, access and roles, Slack/Discord/MCP integrations, the person's own day (dashboard, My tickets, calendar, search), personalization, and board-admin impersonation (Settings → Admin, not a sidebar item). Every step has a numbered explanation and a screenshot with orange numbered pointers that say where to click.

## How it is built

- `lib/help.ts` lists the guides (slug, number of steps), which screenshot each step uses (`slug:step`) and the order for previous/next.
- The words live in `messages/{en,es,tl}.json` under `help`: `help.guides.<slug>.title`, `.summary` and `.steps.<n>.title` / `.body`.
- `app/(routes)/(help)/help/`: the layout (header with the language switcher and a link back to the app, the list of guides), the index with search (`components/Help/HelpSearch.tsx`, filters over the whole text of each guide as you type) and `[slug]` (a table of the steps, the steps with their screenshot, previous and next).
- Screenshots are `public/help/*.jpg`, English interface, light theme, taken from the real app at twice the pixel density (a 1024-pixel-wide window gives 2048-pixel images, so they stay sharp on retina screens and when zoomed). Dialogs are cropped to the dialog. Each image's real size is in `SIZES` in `lib/help.ts`; the guide page serves them through `next/image` at quality 90 (`images.qualities` in `next.config.ts`).

## The demo workspace behind the screenshots

They were taken from a workspace created from scratch for this: an organization (Acme Studio), a board (Website Relaunch, key WR) with four lists, eleven tickets in three epics, six relations, comments, and three demo teammates (Ana Torres, Luis Pérez, Sofía Reyes, `@acme.test`). The person taking the screenshots appears as Maya Rivera (`maya@acme.test`): the capture masks the real name, email and initials in the page, so no real data is in an image.

## Taking a screenshot with a pointer

The pointer is drawn on the real page, not edited onto the image. The capture (Playwright, headless, a window of 1024 × 640 to 1800 pixels at device scale factor 2, English, light theme) opens the page signed in as the demo person, hides the Next.js dev badge and freezes animations, masks the real name, email and initials in the page text (Maya Rivera, `maya@acme.test`, "MR"), and calls a small `mark()` that draws a numbered orange ring around an element with a short dark label. Keep labels short, mark one to three things per image and use the order of the steps as the numbers. Nothing is submitted while capturing: forms are filled and left open, and dialogs are closed without saving.

The December 2026 retake was done with scripts kept out of the repository (they depend on a signed-in browser profile and on the local demo data). If you retake an image, keep the same window size, density and style so the guide stays uniform, then update `SIZES` if the size changed.

## Adding or changing a guide

1. Add the slug and step count to `HELP_GUIDES`, and which screenshot each step uses to `HELP_IMAGES`.
2. Write `title`, `summary` and every step in the three languages (`pnpm i18n:check` keeps the glossary: "tickets", "boards", "story points" and "custom fields" stay in English). `tests/unit/help.test.ts` fails if a guide or a step is missing in a language, if a step has no real text, if a screenshot does not exist, or if a guide has no screenshot at all.

## Known limits

- The screenshots are retaken by a script that is not in the repository: after a visible change to a screen they have to be taken again. A committed command that retakes them from a seeded demo board is still to do.
- Three screenshots are still old, low-resolution mock-ups because the real screen cannot be shown without a side effect: `availability-book` (the public booking page needs an enabled share link and an open slot), `board-impersonation-banner` and `board-impersonation-exit` (they need an active impersonation session, which emails the member). `scripts/capture-*-help.mjs` draw mock-ups and would overwrite the real screenshots of the same name: do not run them.
- **Videos are suspended** (decision 2026-12-04, to think of a better method). A first attempt turned each guide's screenshots into a captioned slideshow with ffmpeg (`scripts/help-videos.mjs`, `pnpm help:videos`); it is not run and nothing is served, so the guides are text and screenshots only. The script is kept as a starting point; it expects a `help.watch`/`help.videoHint` string and a `<video>` in the guide page, which were removed.
- No "was this helpful" control: it would need somewhere to store the answers.
- GitHub (connecting an organization to its repositories) has text but no screenshot: it needs the GitHub App configured on the server.
