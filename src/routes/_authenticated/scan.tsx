import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Image as ImageIcon,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  SwitchCamera,
  Video,
  X,
  Volume2,
  Leaf,
  Ban,
  Calculator,
  Sparkles,
  WifiOff,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Activity,
} from "lucide-react";
import { PhoneShell } from "@/components/PhoneShell";
import { useLang } from "@/lib/i18n";
import { analyzeScan } from "@/lib/ai.functions";
import { runSmartScan } from "@/lib/aiClient";
import { loadChiliTFJSModel } from "@/lib/tfjsModel";
import { loadEvidentialOnnxModel } from "@/lib/evidentialModel";
import { useOnlineStatus } from "@/lib/network";
import { getTotalConfiguredUserKeys } from "@/lib/aiKeyManager";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { recordNewScan, type ScanRecord } from "@/lib/scans";
import type { ScanResult } from "@/lib/diseaseDataset";

export const Route = createFileRoute("/_authenticated/scan")({
  head: () => ({ meta: [{ title: "Scan crop — MirchiRakshak AI" }] }),
  component: ScanPage,
});

function ScanPage() {
  const { t, lang } = useLang();
  const nav = useNavigate();
  const analyze = useServerFn(analyzeScan);
  const qc = useQueryClient();
  const { isEffectivelyOnline } = useOnlineStatus();
  const userKeyCount = getTotalConfiguredUserKeys();

  const [preview, setPreview] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraLoading, setCameraLoading] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void loadEvidentialOnnxModel();
    void loadChiliTFJSModel();
    return () => {
      stopCamera();
    };
  }, []);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setCameraLoading(false);
  }

  async function startCamera(facing: "environment" | "user" = facingMode) {
    stopCamera();
    setCameraLoading(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Live camera is not supported in this browser. Please select or upload a photo.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setIsCameraActive(true);
    } catch (err) {
      console.error("Camera access error:", err);
      toast.error(err instanceof Error ? err.message : "Could not open camera. Please choose a photo.");
      stopCamera();
    } finally {
      setCameraLoading(false);
    }
  }

  function toggleFacingMode() {
    const nextMode = facingMode === "environment" ? "user" : "environment";
    setFacingMode(nextMode);
    startCamera(nextMode);
  }

  function captureSnapshot() {
    const video = videoRef.current;
    if (!video || !isCameraActive) return;

    if (video.readyState < 2) {
      toast.error("Camera is warming up. Please hold steady and try again.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      toast.error("Could not capture image frame");
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", 0.92);

    stopCamera();
    setPreview(url);
    void runAnalysis(url);
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      const url = reader.result as string;
      setPreview(url);
      void runAnalysis(url);
    };
    reader.readAsDataURL(file);
  }

  const DEMO_LEAF_SAMPLES = [
    { id: "healthy", label: "Healthy Leaf", badge: "Healthy", src: "/demo-scans/healthy-leaf.jpg" },
    { id: "curl", label: "Leaf Curl Virus", badge: "Viral", src: "/demo-scans/curl-virus.jpg" },
    { id: "bacterial", label: "Bacterial Spot", badge: "Bacterial", src: "/demo-scans/bacterial-spot.jpg" },
    { id: "cercospora", label: "Cercospora Spot", badge: "Fungal", src: "/demo-scans/cercospora-leaf-spot.jpg" },
    { id: "nutrient", label: "Nutrient Deficiency", badge: "Deficiency", src: "/demo-scans/nutrient-deficiency.jpg" },
    { id: "powdery", label: "Powdery Mildew", badge: "Fungal", src: "/demo-scans/powdery-mildew.jpg" },
  ] as const;

  async function runDemoScan(src: string) {
    try {
      stopCamera();
      const resp = await fetch(src);
      if (!resp.ok) throw new Error("Demo image unavailable");
      const blob = await resp.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error("Could not read demo image"));
        reader.readAsDataURL(blob);
      });
      setPreview(dataUrl);
      void runAnalysis(dataUrl);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load demo image");
    }
  }

  async function runAnalysis(previewUrl: string, bypassQualityGate: boolean = false) {
    setAnalyzing(true);
    setResult(null);
    try {
      const res = await runSmartScan({
        previewUrl,
        language: lang,
        analyzeServerFn: analyze,
        bypassQualityGate,
      });

      setResult(res);
      setAnalyzing(false);

      if (res.analysis_source === "quality-gate") {
        toast.warning(t("qualityGateFailed"), {
          description: res.recommendation,
          duration: 5000,
        });
        return;
      }

      if (res.classification_type === "other_plant_leaf") {
        toast.warning(res.disease, {
          description: res.subject_description || res.invalid_reason,
          duration: 5000,
        });
        return;
      }

      if (res.is_chili_leaf === false) {
        toast.error(res.disease || t("invalidNotLeafBadge"), {
          description: res.subject_description || res.invalid_reason || t("leafNotMatchedDesc"),
          duration: 5000,
        });
        return;
      }

      if (res.evidential_tier === 3) {
        toast.warning(t("tier3Abstained"), {
          description: t("extensionEscalation"),
          duration: 5000,
        });
      }

      const localScanData: ScanRecord = {
        id: "scan-" + Date.now(),
        image_url: previewUrl,
        disease: res.disease || (res.is_healthy ? t("healthy") : "Chilli Issue"),
        confidence: res.confidence,
        severity: res.severity,
        affected_area: res.affected_area,
        risk_level: res.risk_level,
        recommendation: res.recommendation,
        treatment: res.treatment,
        recovery_days: res.recovery_days,
        is_healthy: res.is_healthy,
        is_chili_leaf: res.is_chili_leaf,
        invalid_reason: res.invalid_reason,
        language: lang,
        created_at: new Date().toISOString(),
      };
      recordNewScan(localScanData);
      qc.invalidateQueries({ queryKey: ["scans"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Analysis failed");
      setAnalyzing(false);
    }
  }

  function reset() {
    stopCamera();
    setPreview(null);
    setResult(null);
  }

  return (
    <PhoneShell>
      <div className="min-h-screen flex flex-col">
        <header className="px-5 pt-10 pb-3 flex items-center justify-between">
          <Link
            to="/home"
            onClick={stopCamera}
            className="size-10 rounded-full bg-white ring-1 ring-black/5 grid place-items-center shadow-sm"
            aria-label="Back"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div className="text-center">
            <h1 className="text-base font-semibold text-stone-800">{t("scanCrop")}</h1>
            <p className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 text-emerald-700">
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
          <Link
            to="/profile"
            className="size-10 rounded-full bg-white ring-1 ring-black/5 grid place-items-center shadow-sm"
            title={t("aiEngineSettings")}
          >
            <KeyRound className={cn("size-4", userKeyCount > 0 ? "text-emerald-700" : "text-stone-500")} />
          </Link>
        </header>

        {!preview ? (
          <div className="flex-1 flex flex-col px-5 pb-8">
            <div className="flex-1 rounded-3xl bg-gradient-to-b from-stone-900 to-stone-800 grid place-items-center text-white relative overflow-hidden mb-5 aspect-[3/4]">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={cn(
                  "absolute inset-0 w-full h-full object-cover transition-opacity duration-300",
                  isCameraActive ? "opacity-100" : "opacity-0 pointer-events-none",
                )}
              />

              <div className="absolute inset-6 rounded-2xl border-2 border-white/30 border-dashed pointer-events-none" />
              <div
                className="absolute inset-x-8 top-8 h-1 bg-gradient-to-r from-transparent via-chili-500 to-transparent shadow-[0_0_16px_rgba(249,115,22,0.8)] pointer-events-none"
                style={{ animation: "scan-line 2.4s ease-in-out infinite alternate" }}
              />

              {cameraLoading && (
                <div className="absolute inset-0 bg-stone-900/90 grid place-items-center text-center z-10 p-6">
                  <div>
                    <div className="size-10 border-2 border-white/30 border-t-chili-500 rounded-full animate-spin mx-auto mb-3" />
                    <p className="text-sm font-semibold text-white">{t("openingCamera")}</p>
                  </div>
                </div>
              )}

              {!isCameraActive && !cameraLoading && (
                <div className="relative text-center px-6 z-0">
                  <div className="text-5xl mb-3">🌶️</div>
                  <p className="font-semibold text-lg">{t("pointAtLeaf")}</p>
                  <p className="text-white/70 text-xs mt-1 max-w-[30ch] mx-auto leading-relaxed">
                    {t("pointAtLeafSub")}
                  </p>
                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-semibold text-emerald-200 border border-white/15">
                    Evidential INT8 MobileNetV3 + Quality Gate + 3-Tier Policy
                  </div>
                </div>
              )}

              {isCameraActive && (
                <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10 pointer-events-auto">
                  <span className="bg-black/50 backdrop-blur-md px-3 py-1 rounded-full text-[11px] font-medium text-white flex items-center gap-1.5 border border-white/10">
                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                    {t("liveCamera")} ({facingMode === "environment" ? t("rear") : t("front")})
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleFacingMode}
                      className="size-9 rounded-full bg-black/50 backdrop-blur-md text-white grid place-items-center border border-white/10 active:scale-95 transition"
                      title="Flip camera"
                    >
                      <SwitchCamera className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="size-9 rounded-full bg-black/50 backdrop-blur-md text-white grid place-items-center border border-white/10 active:scale-95 transition"
                      title="Close camera"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {isCameraActive ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={captureSnapshot}
                  className="w-full bg-chili-600 hover:bg-chili-500 text-white rounded-2xl py-4 flex items-center justify-center gap-2 font-bold shadow-lg shadow-chili-600/30 active:scale-[0.98] transition"
                >
                  <div className="size-5 rounded-full border-2 border-white flex items-center justify-center">
                    <div className="size-2.5 rounded-full bg-white" />
                  </div>
                  <span>{t("takeSnapshotScan")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryRef.current?.click()}
                  className="w-full bg-white ring-1 ring-black/10 hover:bg-stone-50 text-stone-800 rounded-2xl py-3 flex items-center justify-center gap-2 font-medium text-xs active:scale-[0.98] transition"
                >
                  <ImageIcon className="size-4 text-stone-500" />
                  <span>{t("galleryUpload")}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => startCamera("environment")}
                  className="w-full bg-chili-600 hover:bg-chili-500 text-white rounded-2xl py-4 flex items-center justify-center gap-2 font-bold shadow-lg shadow-chili-600/30 active:scale-[0.98] transition"
                >
                  <Video className="size-5" />
                  <span>{t("openLiveCamera")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => galleryRef.current?.click()}
                  className="w-full bg-white hover:bg-stone-50 ring-1 ring-black/10 text-stone-800 rounded-2xl py-3.5 flex items-center justify-center gap-2.5 font-semibold text-sm shadow-xs active:scale-[0.98] transition"
                >
                  <ImageIcon className="size-5 text-stone-600" />
                  <span>{t("uploadPhoto")}</span>
                </button>
              </div>
            )}

            <div className="mt-4 rounded-2xl bg-white ring-1 ring-black/5 p-3 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                  Demo Chilli Leaves · 1-Tap Test (Works Offline)
                </p>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  6 Dataset Samples
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {DEMO_LEAF_SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => void runDemoScan(sample.src)}
                    className="group rounded-xl overflow-hidden bg-stone-50 ring-1 ring-black/10 hover:ring-chili-500 text-left transition active:scale-[0.97]"
                  >
                    <div className="relative aspect-square bg-stone-200 overflow-hidden">
                      <img
                        src={sample.src}
                        alt={sample.label}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        loading="lazy"
                      />
                      <span className="absolute bottom-1 left-1 rounded-full bg-black/65 text-white text-[9px] font-semibold px-1.5 py-0.5 backdrop-blur-xs">
                        {sample.badge}
                      </span>
                    </div>
                    <p className="px-1.5 py-1 text-[10px] font-semibold text-stone-800 truncate">
                      {sample.label}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <input ref={galleryRef} type="file" accept="image/*" hidden onChange={onFile} />
          </div>
        ) : (
          <div className="flex-1 px-5 pb-8 space-y-4">
            <div className="relative rounded-3xl overflow-hidden ring-1 ring-black/5 aspect-square bg-stone-100">
              <img src={preview} alt="Scan preview" className="w-full h-full object-cover" />
              {analyzing && (
                <>
                  <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
                  <div
                    className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-white to-transparent shadow-[0_0_20px_white]"
                    style={{ animation: "scan-line 1.8s ease-in-out infinite alternate" }}
                  />
                  <div className="absolute inset-0 grid place-items-center text-white">
                    <div className="text-center">
                      <div className="size-14 border-3 border-white/30 border-t-white rounded-full animate-spin mx-auto mb-3" />
                      <p className="font-semibold">{t("analyzing")}</p>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={reset}
                className="bg-white ring-1 ring-black/5 text-stone-700 rounded-2xl py-3 font-semibold flex items-center justify-center gap-2"
              >
                <RotateCcw className="size-4" /> {t("scanAgain")}
              </button>
              <button
                onClick={() => nav({ to: "/history" })}
                className="bg-stone-900 text-white rounded-2xl py-3 font-semibold"
              >
                {t("history")}
              </button>
            </div>

            {result && (
              <ResultCard
                result={result}
                lang={lang}
                onBypassQualityGate={() => void runAnalysis(preview, true)}
              />
            )}
          </div>
        )}
      </div>
    </PhoneShell>
  );
}

function speakDiagnosis(result: ScanResult, lang: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const text = result.is_chili_leaf
    ? `${result.disease}. ${result.recommendation}`
    : `${result.disease}. ${result.subject_description || result.invalid_reason || ""}`;
  try {
    const u = new SpeechSynthesisUtterance(text.slice(0, 500));
    u.lang =
      lang === "te"
        ? "te-IN"
        : lang === "hi"
          ? "hi-IN"
          : lang === "mr"
            ? "mr-IN"
            : lang === "pa"
              ? "pa-IN"
              : "en-IN";
    u.rate = 0.95;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    // ignore
  }
}

function ResultCard({
  result,
  lang,
  onBypassQualityGate,
}: {
  result: ScanResult;
  lang: string;
  onBypassQualityGate: () => void;
}) {
  const { t } = useLang();
  const sourceLabel = result.model_used || result.analysis_source || "Evidential AI";

  // Quality Gate Warning Card
  if (result.analysis_source === "quality-gate") {
    return (
      <div className="rounded-3xl p-5 bg-amber-50 ring-1 ring-amber-300 shadow-md animate-rise text-amber-950 space-y-3 mt-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-full bg-amber-600 grid place-items-center text-white shrink-0">
              <AlertTriangle className="size-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-800">
                On-Device Quality Gate
              </span>
              <h2 className="text-base font-bold text-amber-950 leading-tight">{result.disease}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => speakDiagnosis(result, lang)}
            className="px-2.5 py-1 rounded-full bg-white text-amber-900 border border-amber-300 text-[11px] font-bold flex items-center gap-1 shrink-0"
          >
            <Volume2 className="size-3.5" /> {t("speakResult")}
          </button>
        </div>

        <p className="text-xs text-amber-900 bg-white/90 p-3 rounded-2xl border border-amber-200 leading-relaxed">
          {result.recommendation}
        </p>

        {result.quality_gate && (
          <div className="grid grid-cols-2 gap-2 text-[11px] bg-white rounded-xl p-2.5 border border-amber-200/70">
            <div>
              <span className="text-stone-400 block text-[9px] uppercase font-bold">Laplacian Sharpness</span>
              <span className="font-bold text-stone-800">{result.quality_gate.sharpness}</span>
            </div>
            <div>
              <span className="text-stone-400 block text-[9px] uppercase font-bold">Mean Luminance</span>
              <span className="font-bold text-stone-800">{Math.round(result.quality_gate.meanLuminance * 100)}%</span>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onBypassQualityGate}
          className="w-full rounded-2xl bg-stone-900 text-white py-2.5 text-xs font-bold"
        >
          Analyze Anyway (Override Quality Gate)
        </button>
      </div>
    );
  }

  // CASE 3: Other Plant Leaf (not chilli)
  if (result.classification_type === "other_plant_leaf") {
    return (
      <div className="rounded-3xl p-5 bg-amber-50 ring-1 ring-amber-300/80 shadow-md animate-rise text-amber-950 space-y-3 mt-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-full bg-amber-600 grid place-items-center text-white shrink-0">
              <Leaf className="size-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-800">
                {t("otherPlantLeafBadge")}
              </span>
              <h2 className="text-base font-bold text-amber-950 leading-tight">
                {result.detected_plant_name || result.disease}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => speakDiagnosis(result, lang)}
            className="px-2.5 py-1 rounded-full bg-white text-amber-900 border border-amber-300 text-[11px] font-bold flex items-center gap-1 shrink-0"
          >
            <Volume2 className="size-3.5" /> {t("speakResult")}
          </button>
        </div>

        <div className="bg-white/95 p-3.5 rounded-2xl border border-amber-200 space-y-1">
          <p className="text-[11px] font-bold text-amber-900 uppercase tracking-wider">
            Plant Leaf Identified: {result.detected_plant_name || "Non-Chilli Plant"}
          </p>
          <p className="text-xs text-stone-700 leading-relaxed font-medium">
            {result.subject_description || result.invalid_reason}
          </p>
        </div>

        <div className="flex items-center justify-between text-[10px] text-amber-800 font-semibold pt-1">
          <span>Engine: {sourceLabel}</span>
          <span>Upload a Chilli leaf for crop diagnosis</span>
        </div>
      </div>
    );
  }

  // CASE 4: Invalid / Not a Leaf
  if (result.is_chili_leaf === false) {
    return (
      <div className="rounded-3xl p-5 bg-red-50 ring-1 ring-red-300/80 shadow-md animate-rise text-red-950 space-y-3 mt-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-full bg-red-600 grid place-items-center text-white shrink-0">
              <Ban className="size-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-red-700">
                {t("invalidNotLeafBadge")}
              </span>
              <h2 className="text-base font-bold text-red-900 leading-tight">
                {result.disease || t("leafNotMatched")}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => speakDiagnosis(result, lang)}
            className="px-2.5 py-1 rounded-full bg-white text-red-900 border border-red-200 text-[11px] font-bold flex items-center gap-1 shrink-0"
          >
            <Volume2 className="size-3.5" /> {t("speakResult")}
          </button>
        </div>

        <div className="bg-white/95 p-3.5 rounded-2xl border border-red-200 space-y-1">
          <p className="text-[11px] font-bold text-red-900 uppercase tracking-wider">
            What Was Uploaded{result.detected_subject ? ` (${result.detected_subject})` : ""}:
          </p>
          <p className="text-xs text-red-800 leading-relaxed font-medium">
            {result.subject_description || result.invalid_reason || t("leafNotMatchedDesc")}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-3 text-xs text-red-900 border border-red-200/80 flex items-center justify-between gap-2 font-medium">
          <div className="flex items-center gap-2">
            <span className="text-lg">🌶️</span>
            <span>{t("scanAgainTip")}</span>
          </div>
          <span className="text-[10px] text-stone-400 shrink-0">{sourceLabel}</span>
        </div>
      </div>
    );
  }

  // TIER 3 SAFE ABSTENTION & EXTENSION ESCALATION CARD
  if (result.evidential_tier === 3) {
    return (
      <div className="rounded-3xl p-5 bg-rose-50 ring-1 ring-rose-300 shadow-md animate-rise space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-full bg-rose-700 text-white grid place-items-center shrink-0">
              <ShieldAlert className="size-4.5" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700">
                {t("tier3Abstained")}
              </span>
              <h2 className="text-base font-bold text-stone-900 leading-tight">{result.disease}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => speakDiagnosis(result, lang)}
            className="px-2.5 py-1 rounded-full bg-white text-stone-800 border border-rose-200 text-xs font-bold flex items-center gap-1 shrink-0"
          >
            <Volume2 className="size-3.5" /> {t("speakResult")}
          </button>
        </div>

        <p className="text-xs text-stone-700 bg-white rounded-2xl p-3.5 border border-rose-200 leading-relaxed font-medium">
          {result.recommendation}
        </p>

        <EvidentialTelemetryBar result={result} />

        <div className="rounded-2xl bg-white p-3.5 border border-rose-200 flex items-center justify-between gap-2">
          <div className="text-xs font-bold text-rose-900">{t("extensionEscalation")}</div>
          <Link
            to="/advisor"
            className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold shrink-0"
          >
            Call Agri Officer
          </Link>
        </div>
      </div>
    );
  }

  // CASE 1 & 2: Valid Chilli Leaf (Tier 1 Confident or Tier 2 Top-2 Differential)
  const healthy = result.is_healthy;
  return (
    <div
      className={cn(
        "rounded-3xl p-5 shadow-md animate-rise space-y-4",
        healthy
          ? "bg-leaf-50 ring-1 ring-leaf-200"
          : "bg-gradient-to-br from-red-50 via-rose-50 to-amber-50/70 ring-2 ring-red-400",
      )}
    >
      {!healthy && (
        <div className="rounded-2xl bg-red-600 text-white px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2 min-w-0">
            <span className="size-2.5 rounded-full bg-white animate-ping shrink-0" />
            <span className="text-[11px] font-extrabold uppercase tracking-wider truncate">
              Danger · Crop Disease Alert
            </span>
          </div>
          <span className="text-[10px] font-extrabold uppercase bg-white/20 px-2 py-0.5 rounded-full shrink-0">
            {result.risk_level || result.severity} Risk
          </span>
        </div>
      )}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            {healthy ? (
              <CheckCircle2 className="size-4 text-leaf-600" />
            ) : (
              <ShieldAlert className="size-4 text-red-600" />
            )}
            <span
              className={cn(
                "text-[10px] font-bold uppercase tracking-widest",
                healthy ? "text-leaf-700" : "text-red-700",
              )}
            >
              {result.evidential_tier === 2
                ? t("tier2Ambiguous")
                : healthy
                  ? t("healthyGoodBadge")
                  : t("tier1Confident")}
            </span>
          </div>
          <h2 className={cn("text-xl font-bold leading-snug", healthy ? "text-stone-900" : "text-red-950")}>
            {result.disease}
          </h2>
          <p className={cn("text-xs mt-1", healthy ? "text-stone-600" : "text-red-900/80 font-medium")}>
            {result.affected_area}
          </p>
        </div>

        <button
          type="button"
          onClick={() => speakDiagnosis(result, lang)}
          className="px-3 py-1.5 rounded-full bg-white text-stone-800 ring-1 ring-black/10 text-xs font-bold flex items-center gap-1 shrink-0 shadow-2xs"
        >
          <Volume2 className="size-3.5 text-emerald-700" /> {t("speakResult")}
        </button>
      </div>

      {/* Evidential Uncertainty & Source Telemetry */}
      <EvidentialTelemetryBar result={result} />

      {/* Tier 2 Side-by-Side Differential Cards */}
      {result.evidential_tier === 2 && result.top2_differential && result.top2_differential.length >= 2 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 space-y-2">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-900">
            Top-2 Differential Symptom Comparison
          </p>
          <div className="grid grid-cols-2 gap-2">
            {result.top2_differential.slice(0, 2).map((cand, idx) => (
              <div key={cand.disease_id + idx} className="bg-white rounded-xl p-2.5 border border-amber-200/80">
                <span className="text-[9px] font-bold text-amber-700 uppercase">
                  Candidate #{idx + 1} · {cand.probability}%
                </span>
                <p className="text-xs font-bold text-stone-900 mt-0.5 leading-snug">{cand.disease}</p>
                <p className="text-[10px] text-stone-500 mt-1 line-clamp-2">{cand.affected_area}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <MetaChip label={t("severity")} value={result.severity} />
        <MetaChip
          label={t("recovery")}
          value={healthy ? "Healthy (0d)" : `${result.recovery_days} ${t("days")}`}
        />
      </div>

      <div
        className={cn(
          "rounded-2xl p-4 ring-1",
          healthy ? "bg-earth-50 ring-black/5" : "bg-white ring-red-200",
        )}
      >
        <p
          className={cn(
            "text-[10px] font-extrabold uppercase tracking-widest mb-2 flex items-center gap-1.5",
            healthy ? "text-emerald-800" : "text-red-700",
          )}
        >
          {healthy ? <CheckCircle2 className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
          {healthy ? "Preventive Care & Nutrition Suggestions" : `What To Do Now · ${t("treatment")}`}
        </p>
        <p className="text-sm text-stone-800 leading-relaxed mb-3 font-medium">
          {result.recommendation}
        </p>
        <ol className="space-y-2.5">
          {result.treatment.map((step, i) => (
            <li key={i} className="flex gap-3 text-sm text-stone-700">
              <span
                className={cn(
                  "size-5 rounded-full text-white text-[11px] font-bold grid place-items-center shrink-0 mt-0.5",
                  healthy ? "bg-emerald-700" : "bg-red-600",
                )}
              >
                {i + 1}
              </span>
              <div>
                <p className="font-semibold text-stone-900">{step.step}</p>
                <p className="text-stone-600 text-xs mt-0.5">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* 4-Tier Hierarchical IPM & Spread Prevention Advisory (Paper Section 3.5) */}
      {result.ipm_tiers && (
        <div
          className={cn(
            "rounded-2xl p-4 ring-1 space-y-2.5",
            healthy ? "bg-emerald-50/70 ring-emerald-200" : "bg-amber-50/90 ring-amber-300",
          )}
        >
          <p className="text-[10px] font-extrabold text-amber-950 uppercase tracking-widest flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-emerald-700" />
            {healthy
              ? "4-Tier Preventive Protection Protocol"
              : "Prevention, Spread Control & 4-Tier IPM"}
          </p>
          <div className="space-y-2 text-xs">
            <div className="bg-white rounded-xl p-2.5 border border-emerald-100">
              <p className="font-bold text-emerald-900">{t("culturalControl")} (Prevention)</p>
              <p className="text-stone-600 mt-0.5">{result.ipm_tiers.cultural}</p>
            </div>
            <div className="bg-white rounded-xl p-2.5 border border-emerald-100">
              <p className="font-bold text-emerald-900">{t("biologicalControl")}</p>
              <p className="text-stone-600 mt-0.5">{result.ipm_tiers.biological}</p>
            </div>
            <div className="bg-white rounded-xl p-2.5 border border-amber-200">
              <p className="font-bold text-red-900">{t("chemicalControl")}</p>
              <p className="text-stone-600 mt-0.5">{result.ipm_tiers.chemical}</p>
            </div>
            <div className="bg-amber-100/70 rounded-xl p-2.5 border border-amber-300">
              <p className="font-bold text-amber-950">{t("ppeCompliance")}</p>
              <p className="text-amber-950 mt-0.5">{result.ipm_tiers.safety_phi}</p>
            </div>
          </div>
        </div>
      )}

      {!healthy && (
        <Link
          to="/tools"
          search={{ tab: "dosage", disease: result.disease_id || "leaf_curl" }}
          className="w-full rounded-2xl bg-emerald-800 hover:bg-emerald-900 text-white py-3 text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition"
        >
          <Calculator className="size-4" />
          <span>Calculate Spray Tank Dosage for This Disease</span>
        </Link>
      )}
    </div>
  );
}

function EvidentialTelemetryBar({ result }: { result: ScanResult }) {
  const { t } = useLang();
  const sourceLabel = result.model_used || result.analysis_source || "AI";
  return (
    <div className="rounded-2xl bg-white/90 px-3 py-2.5 ring-1 ring-black/5 space-y-1.5 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-stone-600">
          {t("confidence")}: <strong className="text-stone-900">{result.confidence}%</strong>
        </span>
        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full truncate max-w-[60%]">
          {sourceLabel}
        </span>
      </div>

      {result.epistemic_uncertainty != null && (
        <div className="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-stone-100 text-[10px]">
          <div className="flex items-center gap-1 text-stone-600">
            <Activity className="size-3 text-emerald-700 shrink-0" />
            <span>u={result.epistemic_uncertainty}</span>
          </div>
          <div className="text-center text-stone-600">
            <span>S={result.dirichlet_strength ?? "—"}</span>
          </div>
          <div className="text-right text-stone-600">
            <span>Sharp={result.quality_gate?.sharpness ?? "—"}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function MetaChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-earth-50 rounded-xl p-3 ring-1 ring-black/5">
      <p className="text-[9px] font-bold text-stone-400 uppercase tracking-wider">{label}</p>
      <p className="text-sm font-semibold text-stone-800 mt-0.5">{value}</p>
    </div>
  );
}
