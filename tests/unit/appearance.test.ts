import { describe, it, expect } from "vitest";
import {
  DEFAULT_APPEARANCE,
  isDarkResolved,
  sanitizeAppearance,
} from "@/lib/appearance";

describe("sanitizeAppearance", () => {
  it("devuelve el tema original cuando no hay nada guardado", () => {
    expect(sanitizeAppearance(null)).toEqual(DEFAULT_APPEARANCE);
    expect(sanitizeAppearance(undefined)).toEqual(DEFAULT_APPEARANCE);
    expect(sanitizeAppearance("basura")).toEqual(DEFAULT_APPEARANCE);
  });

  it("el tema por defecto es claro, neutro y cómodo", () => {
    expect(DEFAULT_APPEARANCE.mode).toBe("light");
    expect(DEFAULT_APPEARANCE.density).toBe("comfortable");
    expect(Object.values(DEFAULT_APPEARANCE.card).every(Boolean)).toBe(true);
  });

  it("el estilo por defecto es original y rechaza valores desconocidos", () => {
    expect(DEFAULT_APPEARANCE.style).toBe("original");
    // Glass was removed: whoever had it saved goes back to the original style.
    expect(sanitizeAppearance({ style: "glass" }).style).toBe("original");
    expect(sanitizeAppearance({ style: "soft" }).style).toBe("soft");
    expect(sanitizeAppearance({ style: "sharp" }).style).toBe("sharp");
    expect(sanitizeAppearance({ style: "cristal" }).style).toBe("original");
  });

  it("ignora lo que versiones anteriores guardaron: acento y degradados", () => {
    const result = sanitizeAppearance({ accent: "rose", gradients: false, style: "soft" });
    expect(result).not.toHaveProperty("accent");
    expect(result).not.toHaveProperty("gradients");
    expect(result.style).toBe("soft");
  });

  it("rechaza valores fuera de las listas cerradas", () => {
    const result = sanitizeAppearance({
      mode: "neon",
      density: "enorme",
    });
    expect(result.mode).toBe(DEFAULT_APPEARANCE.mode);
    expect(result.density).toBe(DEFAULT_APPEARANCE.density);
  });

  it("conserva los interruptores válidos y rellena los que faltan", () => {
    const result = sanitizeAppearance({
      mode: "dark",
      card: { priority: false, tags: "si", inventado: false },
    });
    expect(result.mode).toBe("dark");
    expect(result.card.priority).toBe(false);
    expect(result.card.tags).toBe(true); // no era booleano: vuelve al defecto
    expect(result.card.dueDate).toBe(true); // faltaba: defecto
    expect("inventado" in result.card).toBe(false);
  });

  it("no comparte referencias con el objeto por defecto", () => {
    const result = sanitizeAppearance({});
    result.card.priority = false;
    expect(DEFAULT_APPEARANCE.card.priority).toBe(true);
  });
});

describe("isDarkResolved", () => {
  it("resuelve el modo sistema según la preferencia del navegador", () => {
    expect(isDarkResolved("system", true)).toBe(true);
    expect(isDarkResolved("system", false)).toBe(false);
    expect(isDarkResolved("dark", false)).toBe(true);
    expect(isDarkResolved("light", true)).toBe(false);
  });
});
