// The help center: which guides exist, in which order, and which steps have a screenshot. The words are in
// messages/*.json under "help.guides.<slug>" (title, summary, steps.<n>.title and .body), in every language.

export const HELP_GUIDES = [
  { slug: "organizations", steps: 6 },
  { slug: "first-board", steps: 6 },
  { slug: "board-views", steps: 4 },
  { slug: "tickets", steps: 7 },
  { slug: "relations-roadmap", steps: 5 },
  { slug: "kiki", steps: 6 },
  { slug: "access", steps: 4 },
  { slug: "integrations", steps: 3 },
  { slug: "my-work", steps: 4 },
  { slug: "task-calendar", steps: 4 },
  { slug: "personalize", steps: 4 },
  { slug: "availability-booking", steps: 4 },
  { slug: "support-impersonation", steps: 5 },
] as const;

export type HelpSlug = (typeof HELP_GUIDES)[number]["slug"];

export const isHelpSlug = (value: string): value is HelpSlug => HELP_GUIDES.some((guide) => guide.slug === value);

/** Screenshots, by `slug:step`. A step without one is text only; the text is always enough to follow it. */
const shot = (name: string) => ({ src: `/help/${name}.jpg`, width: 800, height: 500 });

export const HELP_IMAGES: Readonly<Record<string, { src: string; width: number; height: number }>> = {
  "organizations:1": shot("org-list"),
  "organizations:2": shot("org-create"),
  "organizations:3": shot("org-form"),
  "organizations:4": shot("org-members"),
  "organizations:5": shot("org-teams"),
  "organizations:6": shot("org-create-board"),
  "first-board:1": shot("wizard-info"),
  "first-board:2": shot("wizard-color"),
  "first-board:3": shot("wizard-lists"),
  "first-board:4": shot("board-overview"),
  "first-board:5": shot("board-add-ticket"),
  "first-board:6": shot("ticket-overview"),
  "board-views:1": shot("board-views"),
  "board-views:2": shot("board-list"),
  "board-views:3": shot("board-observability"),
  "board-views:4": shot("board-menu"),
  "tickets:1": shot("ticket-overview"),
  "tickets:2": shot("ticket-add-property"),
  "tickets:3": shot("ticket-slash"),
  "tickets:4": shot("ticket-subtasks"),
  "tickets:5": shot("ticket-overview"),
  "tickets:6": shot("ticket-share"),
  "tickets:7": shot("search"),
  "relations-roadmap:1": shot("ticket-relations"),
  "relations-roadmap:2": shot("ticket-overview"),
  "relations-roadmap:3": shot("board-views"),
  "relations-roadmap:4": shot("board-roadmap"),
  "relations-roadmap:5": shot("board-roadmap"),
  "kiki:1": shot("settings-ai"),
  "kiki:2": shot("ticket-kiki-comment"),
  "kiki:3": shot("ticket-overview"),
  "kiki:4": shot("board-brain-dump"),
  "kiki:5": shot("board-roadmap"),
  "kiki:6": shot("board-permissions"),
  "access:1": shot("board-members"),
  "access:2": shot("board-permissions"),
  "access:3": shot("org-members"),
  "access:4": shot("ticket-share"),
  "integrations:1": shot("board-integrations"),
  "integrations:2": shot("board-integrations"),
  "integrations:3": shot("settings-mcp"),
  "my-work:1": shot("dashboard"),
  "my-work:2": shot("my-tickets"),
  "my-work:3": shot("calendar"),
  "my-work:4": shot("search"),
  "task-calendar:1": shot("calendar-month"),
  "task-calendar:2": shot("calendar-week"),
  "task-calendar:3": shot("ticket-timeline"),
  "task-calendar:4": shot("ticket-deadline-eoq"),
  "personalize:1": shot("settings-appearance"),
  "personalize:2": shot("settings-appearance"),
  "personalize:3": shot("settings-appearance"),
  "personalize:4": shot("dashboard"),
  "availability-booking:1": shot("availability-settings"),
  "availability-booking:2": shot("availability-slots"),
  "availability-booking:3": shot("availability-book"),
  "availability-booking:4": shot("availability-notify"),
  "support-impersonation:1": shot("settings-admin-tab"),
  "support-impersonation:2": shot("settings-admin-impersonate"),
  "support-impersonation:3": shot("board-impersonation-banner"),
  "support-impersonation:4": shot("board-impersonation-audit"),
  "support-impersonation:5": shot("board-impersonation-exit"),
};

export function neighbours(slug: HelpSlug) {
  const index = HELP_GUIDES.findIndex((guide) => guide.slug === slug);
  return { previous: HELP_GUIDES[index - 1]?.slug ?? null, next: HELP_GUIDES[index + 1]?.slug ?? null };
}

/** A guide text by its key (built from the slug and the step, which the typed message keys cannot follow). */
export const guideText = (t: unknown, key: string): string => (t as (key: string) => string)(key);
