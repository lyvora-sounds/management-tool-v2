import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HelpSearch, type HelpGuideSummary } from "@/components/Help/HelpSearch";
import { guideText, HELP_GUIDES } from "@/lib/help";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("help");
  return { title: t("title"), description: t("subtitle") };
}

export default async function HelpIndex() {
  const t = await getTranslations("help");
  const guides: HelpGuideSummary[] = HELP_GUIDES.map(({ slug, steps }) => {
    const title = guideText(t, `guides.${slug}.title`);
    const summary = guideText(t, `guides.${slug}.summary`);
    const stepTexts = Array.from({ length: steps }, (_, i) => `${guideText(t, `guides.${slug}.steps.${i + 1}.title`)} ${guideText(t, `guides.${slug}.steps.${i + 1}.body`)}`);
    return { slug, title, summary, steps, text: [title, summary, ...stepTexts].join(" ").toLowerCase() };
  });
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>
      <HelpSearch guides={guides} />
    </div>
  );
}
