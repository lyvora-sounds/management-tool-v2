"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import { Sparkles, Loader2, Check, X, ChevronDown, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { IMPROVE_TICKET_EVENT } from "@/lib/kikiEvents";
import { ActivateKikiNotice } from "@/components/Kiki/ActivateKikiNotice";
import { useLocale, useTranslations } from "next-intl";
import { ImproveTaskResult } from "@/lib/ai/types";
import { formatTicketDescriptionHtml } from "@/lib/ticketDescriptionHtml";
import { ChoiceSelect } from "@/components/ui/choice-select";

type DescriptionLanguage = "en" | "es" | "tl";

interface TaskAiImproveProps {
  taskId: string;
  currentTitle: string;
  currentDescription: string;
  /** When provided with onDescriptionLanguageChange, language is controlled by the parent. */
  descriptionLanguage?: DescriptionLanguage;
  onDescriptionLanguageChange?: (language: DescriptionLanguage) => void;
  /** Hide the inline language chip (parent renders it elsewhere, e.g. Attributes). */
  showLanguageSelect?: boolean;
  /** False when the ticket's Kiki menu starts it (through `IMPROVE_TICKET_EVENT`) and this draws no button of its own. */
  showTrigger?: boolean;
  onApply: (
    newTitle: string,
    newDescription: string,
    acceptedSubtasks: string[],
  ) => Promise<void>;
}

export function TaskAiImprove({
  taskId: _taskId,
  currentTitle,
  currentDescription,
  descriptionLanguage: descriptionLanguageProp,
  onDescriptionLanguageChange,
  showLanguageSelect = true,
  showTrigger = true,
  onApply,
}: TaskAiImproveProps) {
  const locale = useLocale();
  const [internalLanguage, setInternalLanguage] = useState<DescriptionLanguage>(
    locale === "es" || locale === "tl" ? locale : "en",
  );
  const descriptionLanguage = descriptionLanguageProp ?? internalLanguage;
  const setDescriptionLanguage = (language: DescriptionLanguage) => {
    if (onDescriptionLanguageChange) onDescriptionLanguageChange(language);
    else setInternalLanguage(language);
  };
  const t = useTranslations("task");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImproveTaskResult | null>(null);
  const [improvedTitle, setImprovedTitle] = useState("");
  const [selectedSubtasks, setSelectedSubtasks] = useState<boolean[]>([]);
  const [noApiKey, setNoApiKey] = useState(false);

  const startImprove = async () => {
    setLoading(true);
    setOpen(true);
    setNoApiKey(false);
    try {
      const res = await apiFetch("/api/ai/improve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: currentTitle,
          description: currentDescription,
          descriptionLanguage,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setResult(data);
        setImprovedTitle(data.title);
        setSelectedSubtasks(data.suggestedSubtasks.map(() => true));
      } else {
        if (
          data.error === "ai_not_configured" ||
          (data.error &&
            (data.error.includes("Ajustes") || data.error.includes("Settings")))
        ) {
          setNoApiKey(true);
        } else {
          toast.error(data.message || data.error || t("improveError"));
          setOpen(false);
        }
      }
    } catch {
      toast.error(tCommon("connectionError"));
      setOpen(false);
    } finally {
      setLoading(false);
    }
  };

  // The ticket's Kiki menu asks for this by event; the latest `startImprove` is read through a ref.
  const startRef = useRef(startImprove);
  useEffect(() => {
    startRef.current = startImprove;
  });
  useEffect(() => {
    const onImprove = () => void startRef.current();
    window.addEventListener(IMPROVE_TICKET_EVENT, onImprove);
    return () => window.removeEventListener(IMPROVE_TICKET_EVENT, onImprove);
  }, []);

  const toggleSubtask = (index: number) => {
    setSelectedSubtasks((prev) =>
      prev.map((checked, i) => (i === index ? !checked : checked)),
    );
  };

  const handleApply = async () => {
    if (!result) return;
    const accepted = result.suggestedSubtasks
      .filter((_, idx) => selectedSubtasks[idx])
      .map((s) => s.title);

    await onApply(improvedTitle, formatTicketDescriptionHtml(result.description), accepted);
    setOpen(false);
    setResult(null);
    toast.success(t("aiApplied"));
  };

  if (!open) {
    return (
      <>
        {showTrigger && (
          <button
            type="button"
            onClick={startImprove}
            disabled={loading}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 pointer-coarse:h-11 rounded-full bg-violet-600 px-3 text-sm font-sans font-bold text-white hover:bg-violet-700 disabled:opacity-60"
          >
            <Sparkles size={13} />
            <span>{t("improveWithAi")}</span>
          </button>
        )}
        {showLanguageSelect && (
          <span className="relative inline-flex h-8 shrink-0 items-center rounded-full border bg-background pl-2.5 pr-2 shadow-2xs">
            <Globe size={13} className="shrink-0 text-muted-foreground" aria-hidden />
            <ChoiceSelect
              aria-label={t("descriptionLanguage")}
              title={t("descriptionLanguage")}
              value={descriptionLanguage}
              onChange={(event) => {
                const language = event.target.value;
                if (language === "en" || language === "es" || language === "tl") {
                  setDescriptionLanguage(language);
                }
              }}
              disabled={loading}
              className="h-8 cursor-pointer appearance-none border-0 bg-transparent py-0 pl-1.5 pr-5 text-sm font-sans leading-8 font-medium text-foreground focus-visible:outline-none"
            >
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="tl">Tagalog</option>
            </ChoiceSelect>
            <ChevronDown size={14} className="pointer-events-none absolute right-2 text-muted-foreground" aria-hidden />
          </span>
        )}
      </>
    );
  }

  return (
    <div className="w-full basis-full rounded-xl border border-violet-500/25 bg-violet-500/5 p-4 space-y-4 my-2 transition-all">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-md bg-violet-500/15 text-violet-600 dark:text-violet-300">
            <Sparkles size={16} />
          </div>
          <h4 className="text-sm font-bold text-foreground">
            {t("aiSuggestions")}
          </h4>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setOpen(false);
            setResult(null);
          }}
          className="h-7 px-2 text-xs text-muted-foreground"
        >
          <X size={14} />
          <span>{tCommon("close")}</span>
        </Button>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-6 gap-2">
          <Loader2 className="animate-spin text-primary" size={24} />
          <p className="text-xs text-muted-foreground animate-pulse">
            {t("aiConsulting")}
          </p>
        </div>
      ) : noApiKey ? (
        <ActivateKikiNotice onActivated={() => void startImprove()} />
      ) : result ? (
        <div className="space-y-4">
          {/* Improved Title */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">
              {t("improvedTitle")}
            </label>
            <Input
              value={improvedTitle}
              onChange={(e) => setImprovedTitle(e.target.value)}
              className="text-sm font-medium bg-background"
            />
          </div>

          {/* Improved Description */}
          {result.description && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">
                {t("suggestedDescription")}
              </label>
              <div
                className="p-3 rounded-lg border bg-background text-xs prose prose-xs dark:prose-invert max-w-none max-h-48 overflow-y-auto prose-headings:mt-2 prose-headings:mb-1 prose-headings:font-semibold prose-p:my-1 prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5 prose-pre:rounded-lg prose-pre:bg-muted prose-pre:text-foreground prose-code:before:content-none prose-code:after:content-none"
                dangerouslySetInnerHTML={{
                  __html: formatTicketDescriptionHtml(result.description),
                }}
              />
            </div>
          )}

          {/* Suggested Subtasks */}
          {result.suggestedSubtasks.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground flex items-center justify-between">
                <span>{t("suggestedSubtasks")}</span>
                <span className="text-xs text-muted-foreground font-normal">
                  {t("selectedCount", {
                    selected: selectedSubtasks.filter(Boolean).length,
                    total: result.suggestedSubtasks.length,
                  })}
                </span>
              </label>
              <ul className="space-y-1.5">
                {result.suggestedSubtasks.map((sub, i) => (
                  <li
                    key={i}
                    onClick={() => toggleSubtask(i)}
                    className="flex items-center gap-2.5 p-2 rounded-md bg-background border text-xs cursor-pointer hover:bg-muted/50 transition-colors"
                  >
                    <Checkbox
                      checked={selectedSubtasks[i]}
                      onCheckedChange={() => toggleSubtask(i)}
                    />
                    <span
                      className={
                        selectedSubtasks[i]
                          ? "text-foreground font-medium"
                          : "text-muted-foreground line-through"
                      }
                    >
                      {sub.title}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center gap-2 pt-2 border-t">
            <Button
              size="sm"
              onClick={handleApply}
              className="gap-1.5 h-8 text-xs font-semibold"
            >
              <Check size={13} />
              <span>{t("applyChanges")}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setOpen(false);
                setResult(null);
              }}
              className="h-8 text-xs"
            >
              {t("discard")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
