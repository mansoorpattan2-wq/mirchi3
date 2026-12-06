import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  ChevronRight,
  LogOut,
  Globe,
  MapPin,
  Sprout,
  Calendar,
  Sparkles,
  Check,
  Palette,
  KeyRound,
  WifiOff,
  ShieldCheck,
  Zap,
  Eye,
  EyeOff,
} from "lucide-react";
import { PhoneShell } from "@/components/PhoneShell";
import { BottomNav } from "@/components/BottomNav";
import { auth } from "@/lib/firebase";
import { signOut as firebaseSignOut } from "firebase/auth";
import { useLang, languageOptions, type Lang } from "@/lib/i18n";
import { useUserLocation } from "@/lib/location";
import { UserAvatar } from "@/components/UserAvatar";
import { clearGuestSession, loadFarmerProfile, saveFarmerProfile } from "@/lib/localDb";
import { THEME_OPTIONS, useTheme } from "@/lib/theme";
import {
  loadAiKeyConfig,
  loadUsageStats,
  parseKeyList,
  saveAiKeyConfig,
  type AiProviderId,
} from "@/lib/aiKeyManager";
import { testAiProviderKey } from "@/lib/ai.functions";
import { useServerFn } from "@tanstack/react-start";
import {
  loadCropProfile,
  saveCropProfile,
  calculateHarvest,
  COMMON_VARIETIES,
  STAGE_CONFIG,
  type CropStage,
} from "@/lib/crop";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile & AI Settings — MirchiRakshak AI" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { t, lang, setLang } = useLang();
  const { theme, setTheme } = useTheme();
  const { location: userLoc, refreshLocation, isLoading: isLocLoading } = useUserLocation();
  const nav = useNavigate();
  const testKeyFn = useServerFn(testAiProviderKey);

  // Crop profile state
  const [cropData, setCropData] = useState(() => loadCropProfile());
  const [customVariety, setCustomVariety] = useState("");
  const [isSavingCrop, setIsSavingCrop] = useState(false);

  // AI Keys & Quota state (stored persistently in localStorage, never expires)
  const [aiConfig, setAiConfig] = useState(() => loadAiKeyConfig());
  const [geminiInput, setGeminiInput] = useState(() => loadAiKeyConfig().geminiKeys.join("\n"));
  const [openaiInput, setOpenaiInput] = useState(() => loadAiKeyConfig().openaiKeys.join("\n"));
  const [groqInput, setGroqInput] = useState(() => loadAiKeyConfig().groqKeys.join("\n"));
  const [openrouterInput, setOpenrouterInput] = useState(() =>
    loadAiKeyConfig().openrouterKeys.join("\n"),
  );
  const [showKeys, setShowKeys] = useState(false);
  const [testingProvider, setTestingProvider] = useState<string | null>(null);
  const [usageStats, setUsageStats] = useState(() => loadUsageStats());

  useEffect(() => {
    const syncUsage = () => setUsageStats(loadUsageStats());
    window.addEventListener("mirchi_ai_usage_updated", syncUsage);
    return () => window.removeEventListener("mirchi_ai_usage_updated", syncUsage);
  }, []);

  const harvest = calculateHarvest(cropData.plantationDate, cropData.stage, lang);

  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const localProfile = loadFarmerProfile();
      const fbUser = auth.currentUser;
      if (fbUser) {
        return {
          ...localProfile,
          full_name:
            fbUser.displayName || fbUser.email?.split("@")[0] || fbUser.phoneNumber || localProfile.full_name,
          email: fbUser.email || fbUser.phoneNumber || localProfile.email || "Offline Farmer Mode",
          avatar_url: fbUser.photoURL || localProfile.avatar_url,
        };
      }
      return {
        ...localProfile,
        email: localProfile.email || "Offline Field Mode",
      };
    },
  });

  async function signOut() {
    try {
      clearGuestSession();
      await firebaseSignOut(auth);
    } catch (e) {
      console.error(e);
    }
    nav({ to: "/auth" });
  }

  function saveLang(l: Lang) {
    setLang(l);
    saveFarmerProfile({ language: l });
  }

  function handleSaveAiKeys() {
    const next = {
      geminiKeys: parseKeyList(geminiInput),
      openaiKeys: parseKeyList(openaiInput),
      groqKeys: parseKeyList(groqInput),
      openrouterKeys: parseKeyList(openrouterInput),
      preferredProvider: aiConfig.preferredProvider,
      offlineOnlyMode: aiConfig.offlineOnlyMode,
    };
    setAiConfig(next);
    saveAiKeyConfig(next);
    const total =
      next.geminiKeys.length +
      next.openaiKeys.length +
      next.groqKeys.length +
      next.openrouterKeys.length;
    toast.success(
      total > 0
        ? `Saved ${total} permanent API key(s) with automatic rotation & quota cache!`
        : "Cleared custom keys. Server env keys or Offline Field AI will be used.",
    );
  }

  function toggleOfflineOnly() {
    const next = { ...aiConfig, offlineOnlyMode: !aiConfig.offlineOnlyMode };
    setAiConfig(next);
    saveAiKeyConfig(next);
    toast.info(
      next.offlineOnlyMode
        ? "Offline-Only Field Mode enabled (uses local TensorFlow.js & dataset)"
        : "Online AI + Offline Fallback enabled",
    );
  }

  async function handleTestProvider(provider: "gemini" | "openai" | "groq" | "openrouter", raw: string) {
    const keys = parseKeyList(raw);
    if (keys.length === 0) {
      toast.error(`Paste a ${provider.toUpperCase()} API key first.`);
      return;
    }
    setTestingProvider(provider);
    try {
      const res = await testKeyFn({ data: { provider, key: keys[0] } });
      if (res.ok) {
        toast.success(`${provider.toUpperCase()} verified: ${res.message}`);
      } else {
        toast.error(`${provider.toUpperCase()} failed: ${res.message}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reach server to test key");
    } finally {
      setTestingProvider(null);
    }
  }

  async function handleSaveCrop() {
    setIsSavingCrop(true);
    try {
      const effectiveVariety =
        cropData.variety === "Other" && customVariety.trim()
          ? customVariety.trim()
          : cropData.variety || "Teja (S-17)";

      const updated = {
        ...cropData,
        variety: effectiveVariety,
      };

      saveCropProfile(updated);
      toast.success("Crop details saved offline! Dashboard harvest updated.", {
        icon: "🌾",
      });
    } catch (err) {
      console.error(err);
      toast.error("Failed to save crop details");
    } finally {
      setIsSavingCrop(false);
    }
  }

  const todayStr = new Date().toISOString().split("T")[0];

  return (
    <PhoneShell>
      <header className="px-5 pt-10 pb-4 flex items-center justify-between">
        <Link
          to="/home"
          className="size-10 rounded-full bg-white ring-1 ring-black/5 grid place-items-center shadow-sm"
          aria-label="Back"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <h1 className="text-base font-semibold text-stone-800">{t("profile")}</h1>
        <div className="size-10" />
      </header>

      <main className="px-5 space-y-4 pb-24">
        {/* User Card */}
        <section className="bg-white rounded-3xl p-5 ring-1 ring-black/5 shadow-sm flex items-center gap-4 animate-rise">
          <UserAvatar
            name={profile?.full_name || "Farmer"}
            sizeClassName="size-16"
            fontSizeClassName="text-2xl"
          />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-stone-900 truncate">
              {profile?.full_name ?? "Farmer"}
            </h2>
            <p className="text-xs text-stone-500 truncate">{profile?.email}</p>
            <div className="text-[10px] font-bold text-leaf-700 uppercase tracking-widest mt-1 flex items-center gap-1 flex-wrap">
              <MapPin className="size-3 text-emerald-600 shrink-0" />
              <span>
                {userLoc?.district || profile?.district || "Guntur"},{" "}
                {userLoc?.state || "Andhra Pradesh"}
              </span>
              <button
                onClick={() => {
                  refreshLocation();
                  toast.success("Refreshing location...");
                }}
                className="text-[9px] lowercase bg-emerald-100 hover:bg-emerald-200 text-emerald-800 px-1.5 py-0.5 rounded-full font-medium transition"
                title="Refresh location"
              >
                {isLocLoading ? "detecting..." : "auto"}
              </button>
            </div>
          </div>
        </section>

        {/* DISPLAY THEME SWITCHER */}
        <section className="bg-white rounded-3xl p-5 ring-1 ring-black/5 shadow-sm animate-rise space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-stone-800">
            <Palette className="size-4 text-emerald-700" /> {t("themeLabel")}
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className={cn(
                  "rounded-2xl p-2.5 text-left ring-1 transition flex flex-col gap-1.5",
                  theme === opt.id
                    ? "ring-2 ring-emerald-700 bg-emerald-50/70"
                    : "ring-black/10 bg-earth-50/60",
                )}
              >
                <div className={cn("h-3 w-8 rounded-full", opt.swatch)} />
                <p className="text-xs font-bold text-stone-900 leading-tight">{opt.label}</p>
                <p className="text-[9.5px] text-stone-500 leading-snug">{opt.desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* AI VISION & MULTI-PROVIDER API KEYS VAULT */}
        <section className="bg-white rounded-3xl p-5 ring-1 ring-black/5 shadow-sm animate-rise space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-2xl bg-amber-100 text-amber-800 grid place-items-center shrink-0">
                <KeyRound className="size-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-stone-900">{t("aiEngineSettings")}</h3>
                <p className="text-[11px] text-stone-500">
                  Persistent keys (never expire) · Auto-rotation &amp; 429 quota protection
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowKeys(!showKeys)}
              className="size-8 rounded-xl bg-stone-100 grid place-items-center text-stone-600"
              title={showKeys ? "Hide keys" : "Show keys"}
            >
              {showKeys ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>

          {/* Quota & Cache Stats */}
          <div className="grid grid-cols-3 gap-2 text-center bg-earth-50 rounded-2xl p-2.5 text-[11px]">
            <div>
              <span className="text-[9px] text-stone-400 uppercase font-bold block">Online AI</span>
              <span className="font-black text-stone-900">{usageStats.onlineCallsToday}</span>
            </div>
            <div className="border-x border-black/5">
              <span className="text-[9px] text-stone-400 uppercase font-bold block">Quota Saved</span>
              <span className="font-black text-emerald-700">{usageStats.cacheHitsToday}</span>
            </div>
            <div>
              <span className="text-[9px] text-stone-400 uppercase font-bold block">Offline Scans</span>
              <span className="font-black text-amber-700">{usageStats.offlineCallsToday}</span>
            </div>
          </div>

          {/* Offline Only Toggle */}
          <button
            type="button"
            onClick={toggleOfflineOnly}
            className={cn(
              "w-full rounded-2xl p-3 border flex items-center justify-between transition text-left",
              aiConfig.offlineOnlyMode
                ? "bg-amber-50 border-amber-300 text-amber-950"
                : "bg-emerald-50/70 border-emerald-200 text-emerald-950",
            )}
          >
            <div className="flex items-center gap-2.5">
              <WifiOff className="size-4 shrink-0" />
              <div>
                <p className="text-xs font-bold">
                  {aiConfig.offlineOnlyMode ? "Offline-Only Field Mode ON" : "Auto Cloud + Offline Fallback"}
                </p>
                <p className="text-[10.5px] opacity-80">
                  {aiConfig.offlineOnlyMode
                    ? "Zero network calls. Uses MobileNetV3 TFJS + local dataset."
                    : "Uses Gemini / ChatGPT / Groq when online; local ML when offline."}
                </p>
              </div>
            </div>
            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-white ring-1 ring-black/10">
              {aiConfig.offlineOnlyMode ? "Offline" : "Auto"}
            </span>
          </button>

          {/* Preferred Provider */}
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1.5">
              Preferred Vision Provider (Auto rotates across keys on rate limit)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(["auto", "gemini", "openai", "groq", "openrouter"] as AiProviderId[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    const next = { ...aiConfig, preferredProvider: p };
                    setAiConfig(next);
                    saveAiKeyConfig(next);
                  }}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-[11px] font-bold uppercase transition",
                    aiConfig.preferredProvider === p
                      ? "bg-stone-900 text-white"
                      : "bg-stone-100 text-stone-600",
                  )}
                >
                  {p === "openai" ? "ChatGPT / OpenAI" : p}
                </button>
              ))}
            </div>
          </div>

          {/* Key Inputs */}
          <div className="space-y-3">
            <KeyPoolInput
              label="Google Gemini API Keys (AIza…, one per line for backup pool)"
              value={geminiInput}
              onChange={setGeminiInput}
              show={showKeys}
              placeholder="AIzaSy..."
              testing={testingProvider === "gemini"}
              onTest={() => void handleTestProvider("gemini", geminiInput)}
            />
            <KeyPoolInput
              label="OpenAI / ChatGPT API Keys (sk-…, one per line)"
              value={openaiInput}
              onChange={setOpenaiInput}
              show={showKeys}
              placeholder="sk-proj-..."
              testing={testingProvider === "openai"}
              onTest={() => void handleTestProvider("openai", openaiInput)}
            />
            <KeyPoolInput
              label="Groq Vision API Keys (gsk_…, fast Llama Vision fallback)"
              value={groqInput}
              onChange={setGroqInput}
              show={showKeys}
              placeholder="gsk_..."
              testing={testingProvider === "groq"}
              onTest={() => void handleTestProvider("groq", groqInput)}
            />
            <KeyPoolInput
              label="OpenRouter API Keys (sk-or-…, optional)"
              value={openrouterInput}
              onChange={setOpenrouterInput}
              show={showKeys}
              placeholder="sk-or-v1-..."
              testing={testingProvider === "openrouter"}
              onTest={() => void handleTestProvider("openrouter", openrouterInput)}
            />
          </div>

          <button
            type="button"
            onClick={handleSaveAiKeys}
            className="w-full rounded-2xl bg-stone-900 hover:bg-stone-800 text-white py-3 text-xs font-bold flex items-center justify-center gap-2 shadow-sm"
          >
            <ShieldCheck className="size-4 text-emerald-400" />
            Save Permanent AI Keys (Stored Locally, Never Expires)
          </button>
        </section>

        {/* CROP & PLANTATION DETAILS CARD */}
        <section className="bg-white rounded-3xl p-5 ring-1 ring-black/5 shadow-sm animate-rise space-y-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-2xl bg-emerald-100 text-emerald-800 grid place-items-center font-bold">
                <Sprout className="size-5 text-emerald-700" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-stone-900">{t("cropFarmDetails")}</h3>
                <p className="text-[11px] text-stone-500 font-medium">{t("cropFarmDetailsSub")}</p>
              </div>
            </div>
            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {t("active")}
            </span>
          </div>

          {/* 1. Crop Variety */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-stone-700 flex items-center justify-between">
              <span>{t("varietyOfChilli")}</span>
              <span className="text-[10px] text-stone-400 font-normal">{t("selectOrEnter")}</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_VARIETIES.map((v) => {
                const isSelected = cropData.variety === v;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => {
                      setCropData((prev) => ({ ...prev, variety: v }));
                      setCustomVariety("");
                    }}
                    className={cn(
                      "px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-all text-left",
                      isSelected
                        ? "bg-[#184e38] text-white border-[#184e38] shadow-xs"
                        : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100",
                    )}
                  >
                    {v}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setCropData((prev) => ({ ...prev, variety: "Other" }))}
                className={cn(
                  "px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-all",
                  cropData.variety === "Other" ||
                    (!COMMON_VARIETIES.includes(cropData.variety) && cropData.variety !== "")
                    ? "bg-[#184e38] text-white border-[#184e38] shadow-xs"
                    : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100",
                )}
              >
                {t("otherVariety")}
              </button>
            </div>

            {(cropData.variety === "Other" || !COMMON_VARIETIES.includes(cropData.variety)) && (
              <div className="pt-1">
                <input
                  type="text"
                  placeholder={t("enterCustomVariety")}
                  value={customVariety || (COMMON_VARIETIES.includes(cropData.variety) ? "" : cropData.variety)}
                  onChange={(e) => {
                    setCustomVariety(e.target.value);
                    setCropData((prev) => ({ ...prev, variety: e.target.value }));
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs font-medium bg-stone-50 border border-stone-200 focus:bg-white focus:border-emerald-600 focus:outline-none transition"
                />
              </div>
            )}
          </div>

          {/* 2. Date of Plantation */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-stone-700 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Calendar className="size-3.5 text-emerald-600" />
                {t("plantationDateLabel")}
              </span>
              <span className="text-[10px] text-emerald-700 font-semibold">
                {harvest.daysInFieldText}
              </span>
            </label>
            <input
              type="date"
              max={todayStr}
              value={cropData.plantationDate}
              onChange={(e) => {
                setCropData((prev) => ({ ...prev, plantationDate: e.target.value }));
              }}
              className="w-full px-3.5 py-2.5 rounded-xl text-xs font-medium bg-stone-50 border border-stone-200 focus:bg-white focus:border-emerald-600 focus:outline-none text-stone-800 transition"
            />
          </div>

          {/* 3. Crop Stage Selector */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-stone-700 flex items-center justify-between">
              <span>{t("cropStageLabel")}</span>
              <span className="text-[10px] text-stone-400 font-normal">{t("selectCurrentPhase")}</span>
            </label>
            <div className="grid grid-cols-1 gap-2">
              {(Object.keys(STAGE_CONFIG) as CropStage[]).map((stg) => {
                const conf = STAGE_CONFIG[stg];
                const stageDetails = calculateHarvest(cropData.plantationDate, stg, lang).localizedStage;
                const isSelected = cropData.stage === stg;
                return (
                  <button
                    key={stg}
                    type="button"
                    onClick={() => setCropData((prev) => ({ ...prev, stage: stg }))}
                    className={cn(
                      "w-full p-2.5 rounded-2xl border text-left flex items-center justify-between transition-all",
                      isSelected
                        ? "bg-[#ecf8f0] border-[#348658] shadow-xs ring-1 ring-[#348658]/30"
                        : "bg-stone-50/70 border-stone-200 hover:bg-stone-100/70",
                    )}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-stone-900">{stageDetails.label}</span>
                        {isSelected && (
                          <span className="size-4 rounded-full bg-emerald-600 text-white grid place-items-center text-[10px] shrink-0">
                            <Check className="size-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-stone-500 font-medium mt-0.5 truncate">
                        {stageDetails.description}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0",
                        conf.badgeBg,
                        conf.textColor,
                      )}
                    >
                      {stg === "harvesting" ? "Ready" : `~${conf.remainingDaysEstimate}d`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Live Harvest Calculation Preview Box */}
          <div className="bg-gradient-to-br from-[#103b29] to-[#1c5d41] rounded-2xl p-4 text-white shadow-md relative overflow-hidden">
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-200 flex items-center gap-1">
                  <Sparkles className="size-3 text-emerald-300" />
                  {t("calculatedHarvestProjection")}
                </span>
                <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-semibold">
                  Chilli • {cropData.variety || "Teja"}
                </span>
              </div>

              <div className="flex items-baseline justify-between pt-1">
                <div>
                  <div className="text-2xl font-black tracking-tight text-white">
                    {harvest.harvestStatus}
                  </div>
                  <div className="text-[11px] text-emerald-100/90 font-medium mt-0.5">
                    {t("estHarvestDate")}:{" "}
                    <span className="font-bold text-white">{harvest.estimatedHarvestDate}</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-white/15 flex items-center justify-between text-[10px] text-emerald-200/90">
                <span>
                  🌱 {t("stage")}: <strong>{harvest.localizedStage.shortLabel}</strong>
                </span>
                <span>
                  📅 {t("planted")}: <strong>{harvest.daysInFieldText}</strong>
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveCrop}
            disabled={isSavingCrop}
            className="w-full bg-[#1e583c] hover:bg-[#184831] active:scale-[0.98] text-white rounded-2xl py-3 px-4 text-xs font-bold shadow-sm transition flex items-center justify-center gap-2"
          >
            <Check className="size-4" />
            {isSavingCrop ? t("savingCropDetails") : t("saveCropDetails")}
          </button>
        </section>

        {/* Language Section */}
        <section className="bg-white rounded-3xl p-5 ring-1 ring-black/5 shadow-sm animate-rise">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-stone-800 mb-3">
            <Globe className="size-4 text-chili-600" /> {t("language")}
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {languageOptions.map((o) => (
              <button
                key={o.code}
                onClick={() => saveLang(o.code)}
                className={cn(
                  "rounded-xl py-2.5 text-sm font-semibold ring-1 transition",
                  lang === o.code
                    ? "bg-stone-900 text-white ring-stone-900"
                    : "bg-earth-50 text-stone-700 ring-black/5",
                )}
              >
                {o.native}
              </button>
            ))}
          </div>
        </section>

        <section className="bg-white rounded-3xl ring-1 ring-black/5 shadow-sm divide-y divide-black/5 animate-rise overflow-hidden">
          <Link to="/history" className="flex items-center justify-between px-5 py-4 hover:bg-earth-50 transition">
            <span className="text-sm font-medium text-stone-800">{t("history")}</span>
            <ChevronRight className="size-4 text-stone-400" />
          </Link>
          <Link to="/tools" className="flex items-center justify-between px-5 py-4 hover:bg-earth-50 transition">
            <span className="text-sm font-medium text-stone-800">{t("farmerTools")}</span>
            <ChevronRight className="size-4 text-stone-400" />
          </Link>
          <Link
            to="/market"
            search={{ tab: "cold-storage" }}
            className="flex items-center justify-between px-5 py-4 hover:bg-earth-50 transition"
          >
            <span className="text-sm font-medium text-stone-800">{t("coldStorage")}</span>
            <ChevronRight className="size-4 text-stone-400" />
          </Link>
        </section>

        <button
          onClick={signOut}
          className="w-full bg-white ring-1 ring-black/5 rounded-2xl py-3.5 flex items-center justify-center gap-2 font-semibold text-destructive shadow-sm active:scale-[0.98] transition"
        >
          <LogOut className="size-4" /> {t("signOut")}
        </button>

        <p className="text-center text-[10px] text-stone-400 font-medium pb-4">
          MirchiRakshak AI · v2.0 Offline-First Edition
        </p>
      </main>

      <BottomNav />
    </PhoneShell>
  );
}

function KeyPoolInput({
  label,
  value,
  onChange,
  show,
  placeholder,
  testing,
  onTest,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  show: boolean;
  placeholder: string;
  testing: boolean;
  onTest: () => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-semibold text-stone-700">{label}</label>
        <button
          type="button"
          onClick={onTest}
          disabled={testing}
          className="text-[10px] font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0"
        >
          <Zap className="size-2.5" /> {testing ? "Testing…" : "Test"}
        </button>
      </div>
      {show ? (
        <textarea
          rows={2}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-mono text-stone-800 focus:bg-white focus:border-emerald-700 outline-none"
        />
      ) : (
        <input
          type="password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-mono text-stone-800 focus:bg-white focus:border-emerald-700 outline-none"
        />
      )}
    </div>
  );
}
