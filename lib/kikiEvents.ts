/**
 * The Kiki menus (on the board and on a ticket) live far from the code that does the work, so they ask for it with
 * a window event, as "Ask Kiki" already does (`ASK_KIKI_EVENT`). Whoever does the work listens while it is mounted.
 */

/** From the ticket's Kiki menu: run "Improve with AI" on the ticket that is open. */
export const IMPROVE_TICKET_EVENT = "kiki:improve-ticket";

/** From the board's Kiki menu: show the roadmap and ask Kiki for dependencies between the open tickets. */
export const SUGGEST_DEPENDENCIES_EVENT = "kiki:suggest-dependencies";
