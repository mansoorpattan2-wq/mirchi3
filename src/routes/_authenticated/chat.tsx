import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ImagePlus, Mic, MicOff, Send, Volume2, X, WifiOff, Sparkles } from "lucide-react";
import { PhoneShell } from "@/components/PhoneShell";
import { BottomNav } from "@/components/BottomNav";
import { useLang } from "@/lib/i18n";
import { analyzeScan, chatAssistant } from "@/lib/ai.functions";
import { formatScanResultForChat, runSmartChat, runSmartScan } from "@/lib/aiClient";
import { useOnlineStatus } from "@/lib/network";
import { recordNewScan } from "@/lib/scans";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({ meta: [{ title: "AI Assistant — MirchiRakshak AI" }] }),
  component: ChatPage,
});

type Msg = {
  role: "user" | "assistant";
  content: string;
  imageUrl?: string;
  badge?: string;
};

interface SR extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } & { length: number } }) => void;
  onend: () => void;
  onerror: (e: unknown) => void;
}
const getSR = (): (new () => SR) | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

function ChatPage() {
  const { t, lang } = useLang();
  const chat = useServerFn(chatAssistant);
  const analyze = useServerFn(analyzeScan);
  const qc = useQueryClient();
  const { isEffectivelyOnline } = useOnlineStatus();

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<SR | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [loading]);

  function onSelectFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAttachedImage(reader.result as string);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function send(text: string) {
    const clean = text.trim();
    if ((!clean && !attachedImage) || loading) return;

    const currentImage = attachedImage;
    const userMsgText = clean || t("attachPhoto");

    const next: Msg[] = [
      ...messages,
      { role: "user", content: userMsgText, imageUrl: currentImage || undefined },
    ];
    setMessages(next);
    setInput("");
    setAttachedImage(null);
    setLoading(true);

    try {
      if (currentImage) {
        const scanRes = await runSmartScan({
          previewUrl: currentImage,
          language: lang,
          analyzeServerFn: analyze,
        });

        if (scanRes.is_chili_leaf) {
          recordNewScan({
            id: "scan-" + Date.now(),
            image_url: currentImage,
            disease: scanRes.disease,
            confidence: scanRes.confidence,
            severity: scanRes.severity,
            affected_area: scanRes.affected_area,
            risk_level: scanRes.risk_level,
            recommendation: scanRes.recommendation,
            treatment: scanRes.treatment,
            recovery_days: scanRes.recovery_days,
            is_healthy: scanRes.is_healthy,
            is_chili_leaf: scanRes.is_chili_leaf,
            language: lang,
            created_at: new Date().toISOString(),
          });
          qc.invalidateQueries({ queryKey: ["scans"] });
        }

        const formattedReply = formatScanResultForChat(scanRes, lang);
        setMessages((m) => [
          ...m,
          {
            role: "assistant",
            content: formattedReply,
            badge: scanRes.model_used || scanRes.analysis_source,
          },
        ]);
        speak(formattedReply.replace(/\*\*/g, ""));
      } else {
        const historyPayload = next.map((m) => ({
          role: m.role,
          content: m.content,
        }));
        const { reply, provider } = await runSmartChat({
          messages: historyPayload,
          language: lang,
          chatServerFn: chat,
        });
        setMessages((m) => [...m, { role: "assistant", content: reply, badge: provider }]);
        speak(reply);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Assistant unavailable");
    } finally {
      setLoading(false);
    }
  }

  function speak(text: string) {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    try {
      const u = new SpeechSynthesisUtterance(text.slice(0, 500));
      u.lang = lang === "te" ? "te-IN" : lang === "hi" ? "hi-IN" : "en-IN";
      u.rate = 0.95;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch {
      /* ignore */
    }
  }

  function toggleMic() {
    const SR = getSR();
    if (!SR) {
      toast.error("Voice not supported on this device");
      return;
    }
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new SR();
    rec.lang = lang === "te" ? "te-IN" : lang === "hi" ? "hi-IN" : "en-IN";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      setInput(transcript);
      void send(transcript);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  }

  const suggestions = [
    t("suggestedQ1"),
    t("suggestedQ2"),
    t("suggestedQ3"),
    "Cold storage tips for Teja chilli",
  ];

  return (
    <PhoneShell>
      <header className="sticky top-0 z-30 bg-earth-50/90 backdrop-blur-lg px-5 pt-10 pb-3.5 flex items-center justify-between border-b border-black/5">
        <Link
          to="/home"
          className="size-10 rounded-full bg-white ring-1 ring-black/5 grid place-items-center shadow-sm"
          aria-label="Back"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div className="text-center">
          <h1 className="text-base font-semibold text-stone-800">{t("chat")}</h1>
          <p className="text-[10px] font-bold text-leaf-700 uppercase tracking-widest flex items-center justify-center gap-1">
            {isEffectivelyOnline ? (
              <>
                <Sparkles className="size-3" /> {t("onlineActive")}
              </>
            ) : (
              <>
                <WifiOff className="size-3 text-amber-600" /> {t("offlineActive")}
              </>
            )}
          </p>
        </div>
        <div className="size-10" />
      </header>

      <main className="px-4 pb-44 pt-4 space-y-3 min-h-[70vh]">
        {messages.length === 0 && (
          <div className="text-center py-6 animate-rise">
            <div className="size-16 mx-auto mb-4 rounded-3xl bg-gradient-to-br from-chili-600 to-chili-700 grid place-items-center text-white shadow-lg shadow-chili-600/30">
              <span className="text-2xl">🌶️</span>
            </div>
            <h2 className="text-lg font-semibold text-stone-800">{t("askMeAnything")}</h2>
            <p className="text-xs text-stone-500 mt-1 max-w-[32ch] mx-auto leading-relaxed">
              {t("chatSub")}
            </p>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 px-4 py-2 text-xs font-bold shadow-2xs active:scale-95 transition"
            >
              <ImagePlus className="size-4 text-emerald-700" />
              <span>{t("attachPhoto")} (ChatGPT/Gemini Style)</span>
            </button>

            <div className="mt-5 space-y-2">
              {suggestions.map((q) => (
                <button
                  key={q}
                  onClick={() => void send(q)}
                  className="w-full bg-white ring-1 ring-black/5 rounded-2xl py-3 px-4 text-sm text-left text-stone-700 hover:ring-chili-200 transition"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div
            key={i}
            className={cn("flex animate-fade", m.role === "user" ? "justify-end" : "justify-start")}
          >
            <div
              className={cn(
                "max-w-[84%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap",
                m.role === "user"
                  ? "bg-chili-600 text-white rounded-br-md"
                  : "bg-white ring-1 ring-black/5 text-stone-800 rounded-bl-md shadow-sm",
              )}
            >
              {m.imageUrl && (
                <img
                  src={m.imageUrl}
                  alt="Attached leaf"
                  className="w-48 h-40 object-cover rounded-xl mb-2 border border-white/20"
                />
              )}
              <div>{m.content}</div>
              {m.role === "assistant" && (
                <div className="mt-2 flex items-center justify-between gap-2 pt-1.5 border-t border-stone-100">
                  <button
                    onClick={() => speak(m.content.replace(/\*\*/g, ""))}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-stone-500 uppercase tracking-wider"
                  >
                    <Volume2 className="size-3" /> {t("speak")}
                  </button>
                  {m.badge && (
                    <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      {m.badge}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-white ring-1 ring-black/5 rounded-2xl px-4 py-3 flex gap-1 shadow-sm">
              <span className="size-2 bg-stone-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="size-2 bg-stone-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="size-2 bg-stone-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </main>

      <div className="fixed bottom-20 left-1/2 -translate-x-1/2 w-[calc(100%-1.5rem)] max-w-[416px] z-30 space-y-2">
        {attachedImage && (
          <div className="bg-white/95 backdrop-blur-md rounded-2xl p-2 ring-1 ring-black/10 shadow-lg flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <img src={attachedImage} alt="Preview" className="size-12 rounded-xl object-cover" />
              <span className="text-xs font-semibold text-stone-700">Image ready for AI diagnosis</span>
            </div>
            <button
              type="button"
              onClick={() => setAttachedImage(null)}
              className="size-7 rounded-full bg-stone-100 grid place-items-center text-stone-600"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
          className="glass rounded-2xl shadow-xl ring-1 ring-black/5 flex items-center gap-1.5 px-2.5 py-2"
        >
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="size-10 rounded-xl bg-emerald-50 text-emerald-800 grid place-items-center shrink-0 hover:bg-emerald-100 transition"
            title={t("attachPhoto")}
            aria-label={t("attachPhoto")}
          >
            <ImagePlus className="size-4" />
          </button>
          <button
            type="button"
            onClick={toggleMic}
            className={cn(
              "size-10 rounded-xl grid place-items-center shrink-0 transition",
              listening ? "bg-destructive text-white animate-pulse" : "bg-stone-100 text-stone-700",
            )}
            aria-label="Voice input"
          >
            {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
          </button>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t("askQuestion")}
            className="flex-1 bg-transparent outline-none text-sm text-stone-800 placeholder:text-stone-400 px-1"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || (!input.trim() && !attachedImage)}
            className="size-10 rounded-xl bg-chili-600 text-white grid place-items-center shrink-0 disabled:opacity-40 shadow-md shadow-chili-600/30"
            aria-label="Send"
          >
            <Send className="size-4" />
          </button>
        </form>

        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onSelectFile} />
      </div>

      <BottomNav />
    </PhoneShell>
  );
}
