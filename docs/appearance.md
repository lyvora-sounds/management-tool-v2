# Appearance

One palette, three modes. A person chooses **mode** (system, light, dark), **density** (comfortable, compact), **style** (original, soft, sharp) and which fields the board cards show, in Settings > Appearance. Nothing else is configurable: there are no accent colors, no Glass style and no gradient switch (removed in KI-00112). What an older version stored is ignored on read.

The preference is saved in the account (`GET`/`PUT /v1/settings/appearance`, normalised against closed lists) and mirrored in the `kiki_appearance` cookie (functional storage only) so the first paint already has it. `lib/appearance.ts` defines the lists; `components/Appearance/AppearanceProvider.tsx` applies them to `<html>`; `app/layout.tsx` has the script that does it before the first paint.

## The palette

Defined in `app/globals.css` (`.workspace-theme` and `.dark .workspace-theme`; public pages keep the base theme). The rule is **a neutral base and one accent used as a signal, never as a surface**:

- Surfaces are cool greys with a trace of blue (chroma 0.005): enough not to look dead, not enough to read as a color. Text and the primary are pure grey. The primary (buttons) is near-black in light and near-white in dark.
- The accent, `--brand` (a blue, hue 258), appears only where it tells the person something: the focus ring, checked checkboxes and switches, progress bars, the selected calendar day, the active item of the menu (a 3 px bar and a faint wash), ticket-key links, the text selection and the caret, and the hover border of a card. It is not used for buttons, backgrounds or large areas (the indigo this replaced did all of that, and was too invasive).
- The border of a control (`--input`) is at least 3:1 against its surface (WCAG 1.4.11); `--border` stays soft for dividers.

| Pair | Light | Dark | Minimum |
|---|---|---|---|
| Text on the page | 16.6 | 17.3 | 7 |
| Secondary text on the page | 6.5 | 7.8 | 4.5 |
| Primary button text | 17.0 | 16.7 | 7 |
| Selected item text | 14.7 | 12.1 | 7 |
| Border of a control on the page | 3.3 | 4.5 | 3 |
| Focus ring (the accent) on the page | 5.2 | 7.8 | 3 |
| Accent as a link or icon on the page | 5.2 | 7.8 | 4.5 |
| Text on the accent (checked, selected) | 5.5 | 7.5 | 4.5 |
| Card against the page | 1.09 | 1.08 | distinct |
| Divider against the page | 1.28 | 1.53 | quiet but visible |

`tests/unit/palette.test.ts` reads the tokens from the stylesheet and fails if a pair drops below its minimum, a surface gets more than a trace of chroma, or the primary becomes the accent, so a color change cannot lower the contrast unnoticed.

Kiki's own violet (comments, summary card, AI buttons) is an identity color for the agent and is not part of the theme; priority colors live in `TaskPriority.constants`.
