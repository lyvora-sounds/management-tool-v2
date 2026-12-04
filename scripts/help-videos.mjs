#!/usr/bin/env node
// Builds one short walkthrough video per help guide from its screenshots (the ones with the orange pointers), and the
// WebVTT captions in every language from the guide texts. Needs ffmpeg on the PATH.
//
//   pnpm help:videos            every guide
//   pnpm help:videos kiki       one guide
//
// Output: public/help/video/<slug>.mp4, <slug>.jpg (the poster) and <slug>.<locale>.vtt. Each step is shown for
// STEP seconds with a slow zoom and a cross-fade into the next. Nothing autoplays on the page; the captions are the
// step titles, so the video is never the only place a step is explained.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { HELP_GUIDES, HELP_IMAGES } from "../lib/help.ts";

const STEP = 5.6; // seconds per step, including the cross-fade
const FADE = 0.6;
const FPS = 20;
const LOCALES = ["en", "es", "tl"];
const root = new URL("../", import.meta.url).pathname;
const out = `${root}public/help/video`;
mkdirSync(out, { recursive: true });

const stamp = (seconds) => {
  const ms = Math.round(seconds * 1000);
  const p = (n, w = 2) => String(n).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`;
};

const only = process.argv[2];
const messages = Object.fromEntries(LOCALES.map((l) => [l, JSON.parse(readFileSync(`${root}messages/${l}.json`, "utf8")).help.guides]));

for (const { slug, steps } of HELP_GUIDES) {
  if (only && only !== slug) continue;
  const frames = [];
  for (let n = 1; n <= steps; n++) {
    const image = HELP_IMAGES[`${slug}:${n}`];
    if (image) frames.push({ n, file: `${root}public${image.src}` });
  }
  if (frames.length === 0) continue;

  const args = ["-y", "-hide_banner", "-loglevel", "error"];
  for (const f of frames) args.push("-i", f.file);
  const frameCount = Math.round(STEP * FPS);
  const chains = frames.map(
    (_, i) =>
      `[${i}:v]scale=2560:1600:flags=lanczos,zoompan=z='min(1+0.0005*on,1.05)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frameCount}:s=1280x800:fps=${FPS},format=yuv420p,setsar=1[v${i}]`,
  );
  let last = "v0";
  frames.slice(1).forEach((_, i) => {
    const offset = (i + 1) * (STEP - FADE);
    const label = i === frames.length - 2 ? "vout" : `x${i + 1}`;
    chains.push(`[${last}][v${i + 1}]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(2)}[${label}]`);
    last = label;
  });
  const map = frames.length === 1 ? "v0" : "vout";
  args.push("-filter_complex", chains.join(";"), "-map", `[${map}]`, "-c:v", "libx264", "-crf", "32", "-preset", "slow", "-movflags", "+faststart", "-an", `${out}/${slug}.mp4`);
  execFileSync("ffmpeg", args);
  copyFileSync(frames[0].file, `${out}/${slug}.jpg`);

  const total = frames.length * STEP - (frames.length - 1) * FADE;
  for (const locale of LOCALES) {
    const cues = frames.map((f, i) => {
      const start = i * (STEP - FADE);
      const end = i === frames.length - 1 ? total : start + (STEP - FADE);
      return `${stamp(start)} --> ${stamp(end)}\n${f.n}. ${messages[locale][slug].steps[String(f.n)].title}`;
    });
    writeFileSync(`${out}/${slug}.${locale}.vtt`, `WEBVTT\n\n${cues.join("\n\n")}\n`);
  }
  console.log(`${slug}: ${frames.length} steps, ${total.toFixed(1)} s`);
}
