// Preferencias de apariencia por usuario.
//
// Todo lo personalizable sale de listas cerradas (modo, densidad, estilo) y de
// interruptores. No hay colores libres ni acentos a propósito: la paleta es una
// sola, calibrada en globals.css para claro y oscuro, de modo que ninguna
// combinación rompa el contraste. Lo que una versión anterior guardó (acento,
// degradados, estilo Glass) se ignora al leer.

export const APPEARANCE_COOKIE = "kiki_appearance";

export const THEME_MODES = ["system", "light", "dark"] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const DENSITIES = ["comfortable", "compact"] as const;
export type Density = (typeof DENSITIES)[number];

// Estilo de superficies: cambia radios, sombras, bordes y translucidez, no los
// colores. Se combina con el modo y la densidad.
export const STYLES = ["original", "soft", "sharp"] as const;
export type Style = (typeof STYLES)[number];

export const CARD_FIELDS = [
  "priority",
  "dueDate",
  "subtasks",
  "activity",
  "people",
  "tags",
] as const;
export type CardField = (typeof CARD_FIELDS)[number];

export type Appearance = {
  mode: ThemeMode;
  density: Density;
  style: Style;
  card: Record<CardField, boolean>;
};

export const DEFAULT_APPEARANCE: Appearance = {
  mode: "light",
  density: "comfortable",
  style: "original",
  card: {
    priority: true,
    dueDate: true,
    subtasks: true,
    activity: true,
    people: true,
    tags: true,
  },
};

function pick<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

// Acepta cualquier cosa (JSON de la base, cookie, cuerpo de petición) y
// devuelve siempre un Appearance válido. Lo desconocido cae al valor por
// defecto, así una cookie vieja o manipulada nunca rompe el render.
export function sanitizeAppearance(input: unknown): Appearance {
  const raw =
    input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const rawCard =
    raw.card && typeof raw.card === "object"
      ? (raw.card as Record<string, unknown>)
      : {};

  const card = { ...DEFAULT_APPEARANCE.card };
  for (const field of CARD_FIELDS) {
    if (typeof rawCard[field] === "boolean") card[field] = rawCard[field] as boolean;
  }

  return {
    mode: pick(raw.mode, THEME_MODES, DEFAULT_APPEARANCE.mode),
    density: pick(raw.density, DENSITIES, DEFAULT_APPEARANCE.density),
    // "glass" ya no existe: quien lo tenía guardado vuelve al estilo original.
    style: pick(raw.style, STYLES, DEFAULT_APPEARANCE.style),
    card,
  };
}

export function isDarkResolved(mode: ThemeMode, systemDark: boolean): boolean {
  return mode === "dark" || (mode === "system" && systemDark);
}
