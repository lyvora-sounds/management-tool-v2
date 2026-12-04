# Appearance

One palette, three modes. A person chooses **mode** (system, light, dark), **density** (comfortable, compact), **style** (original, soft, sharp) and which fields the board cards show, in Settings > Appearance. Nothing else is configurable: there are no accent colors, no Glass style and no gradient switch (removed in KI-00112). What an older version stored is ignored on read.

The preference is saved in the account (`GET`/`PUT /v1/settings/appearance`, normalised against closed lists) and mirrored in the `kiki_appearance` cookie (functional storage only) so the first paint already has it. `lib/appearance.ts` defines the lists; `components/Appearance/AppearanceProvider.tsx` applies them to `<html>`; `app/layout.tsx` has the script that does it before the first paint.

## The palette

Defined in `app/globals.css` (`.workspace-theme` and `.dark .workspace-theme`; public pages keep the base theme). Greys only, no hue: surfaces are told apart by a quiet step in lightness, the primary is near-black in light and near-white in dark, and the border of a control (`--input`) is at least 3:1 against its surface (WCAG 1.4.11) while `--border` stays soft for dividers.

| Pair | Light | Dark | Minimum |
|---|---|---|---|
| Text on the page | 16.6 | 17.3 | 7 |
| Secondary text on the page | 6.5 | 7.8 | 4.5 |
| Primary button text | 17.0 | 16.7 | 7 |
| Primary as a link or icon | 16.2 | 17.3 | 7 |
| Selected item text | 14.7 | 12.1 | 7 |
| Border of a control on the page | 3.3 | 4.5 | 3 |
| Focus ring on the page | 6.8 | 8.7 | 3 |
| Card against the page | 1.09 | 1.08 | distinct |
| Divider against the page | 1.28 | 1.53 | quiet but visible |

`tests/unit/palette.test.ts` reads the tokens from the stylesheet and fails if a pair drops below its minimum or a surface gets a hue, so a color change cannot lower the contrast unnoticed.

Kiki's own violet (comments, summary card, AI buttons) is an identity color for the agent and is not part of the theme; priority colors live in `TaskPriority.constants`.
