// The help center: which guides exist, in which order, and which steps have a screenshot. The words are in
// messages/*.json under "help.guides.<slug>" (title, summary, steps.<n>.title and .body), in every language.

export const HELP_GUIDES = [
  { slug: "getting-started", steps: 5 },
  { slug: "tickets", steps: 5 },
  { slug: "relations-roadmap", steps: 5 },
  { slug: "kiki", steps: 5 },
  { slug: "teams-access", steps: 5 },
  { slug: "personalize", steps: 5 },
] as const;

export type HelpSlug = (typeof HELP_GUIDES)[number]["slug"];

export const isHelpSlug = (value: string): value is HelpSlug => HELP_GUIDES.some((guide) => guide.slug === value);

/** Screenshots, by `slug:step`. A step without one is text only; the text is always enough to follow it. */
const shot = (name: string) => ({ src: `/help/${name}.jpg`, width: 800, height: 500 });

export const HELP_IMAGES: Readonly<Record<string, { src: string; width: number; height: number }>> = {
  "getting-started:1": shot("dashboard"),
  "getting-started:2": shot("board"),
  "getting-started:3": shot("board"),
  "tickets:3": shot("ticket"),
  "relations-roadmap:1": shot("ticket"),
  "relations-roadmap:2": shot("ticket"),
  "relations-roadmap:3": shot("roadmap"),
  "relations-roadmap:4": shot("roadmap"),
  "relations-roadmap:5": shot("roadmap"),
  "kiki:4": shot("roadmap"),
  "personalize:1": shot("appearance"),
  "personalize:2": shot("appearance"),
  "personalize:3": shot("appearance"),
};

export function neighbours(slug: HelpSlug) {
  const index = HELP_GUIDES.findIndex((guide) => guide.slug === slug);
  return { previous: HELP_GUIDES[index - 1]?.slug ?? null, next: HELP_GUIDES[index + 1]?.slug ?? null };
}

/** A guide text by its key (built from the slug and the step, which the typed message keys cannot follow). */
export const guideText = (t: unknown, key: string): string => (t as (key: string) => string)(key);
