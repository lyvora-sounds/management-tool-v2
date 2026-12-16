"use client";

import { useState, useRef, useEffect } from "react";
import { apiFetch } from "@/lib/apiClient";
import { Mic, Square, Globe, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import {
  defaultVoiceLangForLocale,
  readVoiceLang,
  writeVoiceLang,
  type VoiceLang,
} from "@/lib/voiceLang";

interface SpeechRecognitionResultEvent {
  results: ArrayLike<{ 0: { transcript: string } }>;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface VoiceInputProps {
  onTranscript: (text: string) => void;
  defaultLang?: VoiceLang;
  className?: string;
}

export function VoiceInput({
  onTranscript,
  defaultLang,
  className = "",
}: VoiceInputProps) {
  const t = useTranslations("voice");
  const locale = useLocale();
  const [recording, setRecording] = useState(false);
  const [lang, setLang] = useState<VoiceLang>(() => defaultLang ?? defaultVoiceLangForLocale(locale));
  const [transcribing, setTranscribing] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setLang(readVoiceLang(locale, defaultLang));
  }, [locale, defaultLang]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const toggleLanguage = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (recording) return;
    const next: VoiceLang = lang === "es-ES" ? "en-US" : "es-ES";
    setLang(next);
    writeVoiceLang(next);
    toast.info(
      t("langToast", {
        label: next === "es-ES" ? t("spanishLabel") : t("englishLabel"),
      }),
    );
  };

  const startBrowserRecognition = () => {
    const speechWindow = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRecognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (SpeechRecognition) {
      try {
        const rec = new SpeechRecognition();
        rec.continuous = true;
        rec.interimResults = false;
        rec.lang = lang;

        rec.onresult = (e) => {
          const results = Array.from(e.results);
          const transcript = results
            .map((r) => r[0].transcript)
            .join(" ")
            .trim();
          if (transcript) {
            onTranscript(transcript);
          }
        };

        rec.onerror = (e) => {
          console.warn("Speech recognition error:", e.error);
          if (e.error === "not-allowed") {
            toast.error(t("micDenied"));
          }
          setRecording(false);
        };

        rec.onend = () => {
          setRecording(false);
        };

        rec.start();
        recognitionRef.current = rec;
        setRecording(true);
        return true;
      } catch (err) {
        console.warn("Error starting Web Speech API, fallback to audio recording:", err);
      }
    }
    return false;
  };

  const startAudioRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (audioBlob.size > 100) {
          await sendAudioToApi(audioBlob);
        }
      };

      mediaRecorder.start();
      setRecording(true);
    } catch {
      toast.error(t("micUnavailable"));
      setRecording(false);
    }
  };

  const sendAudioToApi = async (blob: Blob) => {
    setTranscribing(true);
    try {
      const formData = new FormData();
      formData.append("file", blob, "recording.webm");
      formData.append("language", lang === "es-ES" ? "es" : "en");

      const res = await apiFetch("/api/ai/transcribe", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (res.ok && data.text) {
        onTranscript(data.text);
      } else if (data.message || data.error) {
        toast.error(data.message || data.error);
      }
    } catch {
      toast.error(t("transcribeError"));
    } finally {
      setTranscribing(false);
    }
  };

  const start = () => {
    const startedWebSpeech = startBrowserRecognition();
    if (!startedWebSpeech) {
      startAudioRecording();
    }
  };

  const stop = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      <Button
        type="button"
        variant={recording ? "destructive" : "outline"}
        size="sm"
        onClick={recording ? stop : start}
        disabled={transcribing}
        className={`h-8 gap-1.5 px-2.5 text-xs transition-all ${
          recording ? "animate-pulse" : ""
        }`}
      >
        {transcribing ? (
          <>
            <Loader2 size={13} className="animate-spin" />
            <span>{t("transcribing")}</span>
          </>
        ) : recording ? (
          <>
            <Square size={12} className="fill-current" />
            <span>{t("stop")}</span>
          </>
        ) : (
          <>
            <Mic size={13} />
            <span>{t("voice")}</span>
          </>
        )}
      </Button>

      <button
        type="button"
        onClick={toggleLanguage}
        disabled={recording || transcribing}
        title={t("changeLanguage", {
          label: lang === "es-ES" ? t("spanishLabel") : t("englishLabel"),
        })}
        className="h-8 px-2 text-xs font-semibold rounded-md border border-input bg-background hover:bg-muted text-muted-foreground flex items-center gap-1 transition-colors"
      >
        <Globe size={11} />
        <span>{lang === "es-ES" ? "ES" : "EN"}</span>
      </button>
    </div>
  );
}
