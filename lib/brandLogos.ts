/**
 * The official logos of the tools named in the public site's integrations section (public/brands/, served at /brands/).
 * An entry here makes the section draw that file in place of the generic icon; with none, the icons are used.
 *
 * Add a logo only from the owner's own brand kit, unaltered, and read its terms first (see docs/integrations.md,
 * "Brand logos on the public site"). The files are not re-drawn here on purpose: several owners ask for their own files.
 */
export type Brand = "slack" | "discord" | "googleCalendar" | "github" | "chatgpt" | "claude" | "grokBuild";

export const BRAND_LOGOS: Partial<Record<Brand, string>> = {
  // slack: "/brands/slack.svg",
  // discord: "/brands/discord.svg",
  // googleCalendar: "/brands/google-calendar.svg",
  // github: "/brands/github.svg",
  // chatgpt: "/brands/chatgpt.svg",
  // claude: "/brands/claude.svg",
  // grokBuild: "/brands/grok-build.svg",
};
