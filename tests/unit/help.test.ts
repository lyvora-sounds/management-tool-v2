import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HELP_GUIDES, HELP_IMAGES, isHelpSlug, neighbours } from "@/lib/help";

type Guide = { title: string; summary: string; steps: Record<string, { title: string; body: string }> };
const messages = Object.fromEntries(
  (["en", "es", "tl"] as const).map((locale) => [locale, JSON.parse(readFileSync(new URL(`../../messages/${locale}.json`, import.meta.url), "utf8")).help.guides as Record<string, Guide>]),
);

describe("help center content", () => {
  it.each(["en", "es", "tl"] as const)("has every guide, with every step written, in %s", (locale) => {
    for (const { slug, steps } of HELP_GUIDES) {
      const guide = messages[locale]![slug];
      expect(guide, `${locale}: ${slug}`).toBeDefined();
      expect(guide!.title.trim(), `${locale}: ${slug} title`).not.toBe("");
      expect(guide!.summary.trim(), `${locale}: ${slug} summary`).not.toBe("");
      expect(Object.keys(guide!.steps), `${locale}: ${slug} steps`).toHaveLength(steps);
      for (let n = 1; n <= steps; n++) {
        const step = guide!.steps[String(n)];
        expect(step?.title.trim(), `${locale}: ${slug} step ${n} title`).toBeTruthy();
        expect(step?.body.trim().length, `${locale}: ${slug} step ${n} body`).toBeGreaterThan(40);
      }
    }
  });

  it("every screenshot a step points to exists, and only real steps have one", () => {
    for (const [key, image] of Object.entries(HELP_IMAGES)) {
      const [slug, step] = key.split(":");
      const guide = HELP_GUIDES.find((g) => g.slug === slug);
      expect(guide, key).toBeDefined();
      expect(Number(step)).toBeGreaterThanOrEqual(1);
      expect(Number(step)).toBeLessThanOrEqual(guide!.steps);
      expect(existsSync(new URL(`../../public${image.src}`, import.meta.url)), image.src).toBe(true);
    }
  });

  it("has a video and captions in every language for each guide, and a poster", () => {
    for (const { slug } of HELP_GUIDES) {
      for (const file of [`${slug}.mp4`, `${slug}.jpg`, `${slug}.en.vtt`, `${slug}.es.vtt`, `${slug}.tl.vtt`]) {
        expect(existsSync(new URL(`../../public/help/video/${file}`, import.meta.url)), file).toBe(true);
      }
      const captions = readFileSync(new URL(`../../public/help/video/${slug}.en.vtt`, import.meta.url), "utf8");
      expect(captions.startsWith("WEBVTT")).toBe(true);
      expect(captions.match(/-->/g)?.length, `${slug} cues`).toBeGreaterThan(0);
    }
  });

  it("every guide has a screenshot on at least one step, and every step with a screenshot is a real one", () => {
    for (const { slug, steps } of HELP_GUIDES) {
      const withImage = Array.from({ length: steps }, (_, i) => HELP_IMAGES[`${slug}:${i + 1}`]).filter(Boolean);
      expect(withImage.length, slug).toBeGreaterThan(0);
    }
  });

  it("knows its guides and walks through them in order", () => {
    expect(isHelpSlug("kiki")).toBe(true);
    expect(isHelpSlug("../etc/passwd")).toBe(false);
    expect(neighbours("organizations")).toEqual({ previous: null, next: "first-board" });
    expect(neighbours(HELP_GUIDES[HELP_GUIDES.length - 1]!.slug).next).toBeNull();
  });
});
