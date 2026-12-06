import { createServerFn } from "@tanstack/react-start";
import {
  analyzeImageOffline,
  getOfflineChatReply,
  isPredictionSupportedByImage,
  type LeafImageStats,
  type ScanClassificationType,
  type ScanResult,
} from "./diseaseDataset";

type ProviderKind = "gemini" | "openai" | "groq" | "openrouter" | "custom";

interface KeyCandidate {
  provider: ProviderKind;
  key: string;
  baseUrl?: string;
  model?: string;
}

export interface UserSuppliedKeys {
  geminiKeys?: string[];
  openaiKeys?: string[];
  groqKeys?: string[];
  openrouterKeys?: string[];
  preferredProvider?: "auto" | "gemini" | "openai" | "groq" | "openrouter";
}

// In-memory cooldown map to protect keys from exceeding rate limits (429) or retrying bad keys
const keyCooldowns = new Map<string, number>();

// In-memory LRU scan cache so identical images never re-consume API quota
const serverScanCache = new Map<string, { result: ScanResult; ts: number }>();

function getCooldownId(provider: ProviderKind, key: string): string {
  return `${provider}:${key.slice(-8)}`;
}

function isKeyOnCooldown(provider: ProviderKind, key: string): boolean {
  const until = keyCooldowns.get(getCooldownId(provider, key));
  if (!until) return false;
  if (Date.now() > until) {
    keyCooldowns.delete(getCooldownId(provider, key));
    return false;
  }
  return true;
}

function markKeyCooldown(provider: ProviderKind, key: string, status: number, errText: string): void {
  const lower = errText.toLowerCase();
  let durationMs = 60_000; // default 1 min
  if (status === 429) {
    durationMs = lower.includes("day") || lower.includes("daily") || lower.includes("exceeded")
      ? 15 * 60_000
      : 90_000;
  } else if (status === 401 || status === 403) {
    durationMs = 30 * 60_000;
  }
  keyCooldowns.set(getCooldownId(provider, key), Date.now() + durationMs);
}

function splitKeys(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter((k) => {
      if (k.length < 8) return false;
      const lower = k.toLowerCase();
      return !lower.includes("your-") && !lower.includes("placeholder") && !lower.includes("example");
    });
}

function detectProviderFromKey(key: string): ProviderKind {
  if (key.startsWith("AIza")) return "gemini";
  if (key.startsWith("gsk_")) return "groq";
  if (key.startsWith("sk-or-")) return "openrouter";
  return "openai";
}

function buildProviderPool(userKeys?: UserSuppliedKeys): KeyCandidate[] {
  const pool: KeyCandidate[] = [];
  const seen = new Set<string>();

  const pushCandidate = (provider: ProviderKind, key: string, baseUrl?: string, model?: string) => {
    const trimmed = key.trim();
    if (!trimmed || trimmed.length < 8) return;
    const lower = trimmed.toLowerCase();
    if (lower.includes("your-") || lower.includes("placeholder") || lower.includes("example")) return;
    const dedupId = `${provider}:${trimmed}`;
    if (seen.has(dedupId)) return;
    seen.add(dedupId);
    pool.push({ provider, key: trimmed, baseUrl, model });
  };

  // 1. User-provided persistent keys first (never expire, user-controlled)
  for (const k of userKeys?.geminiKeys ?? []) pushCandidate("gemini", k);
  for (const k of userKeys?.openaiKeys ?? []) pushCandidate("openai", k);
  for (const k of userKeys?.groqKeys ?? []) pushCandidate("groq", k);
  for (const k of userKeys?.openrouterKeys ?? []) pushCandidate("openrouter", k);

  // 2. Environment variable key pools (supports comma-separated multi-key rotation)
  for (const k of splitKeys(process.env.GEMINI_API_KEYS)) pushCandidate("gemini", k);
  for (const k of splitKeys(process.env.GEMINI_API_KEY)) pushCandidate(detectProviderFromKey(k), k);
  for (const k of splitKeys(process.env.VITE_GEMINI_API_KEY)) pushCandidate(detectProviderFromKey(k), k);

  for (const k of splitKeys(process.env.OPENAI_API_KEYS)) pushCandidate("openai", k);
  for (const k of splitKeys(process.env.OPENAI_API_KEY)) pushCandidate("openai", k);

  for (const k of splitKeys(process.env.GROQ_API_KEYS)) pushCandidate("groq", k);
  for (const k of splitKeys(process.env.GROQ_API_KEY)) pushCandidate("groq", k);

  for (const k of splitKeys(process.env.OPENROUTER_API_KEYS)) pushCandidate("openrouter", k);
  for (const k of splitKeys(process.env.OPENROUTER_API_KEY)) pushCandidate("openrouter", k);

  const customBase = process.env.CUSTOM_AI_BASE_URL?.trim();
  const customKey = process.env.CUSTOM_AI_API_KEY?.trim();
  const customModel = process.env.CUSTOM_AI_MODEL?.trim();
  if (customBase && customKey) {
    pushCandidate("custom", customKey, customBase, customModel || "gpt-4o-mini");
  }

  // Prioritize preferred provider if specified
  const pref = userKeys?.preferredProvider;
  if (pref && pref !== "auto") {
    pool.sort((a, b) => (a.provider === pref ? -1 : b.provider === pref ? 1 : 0));
  }

  return pool;
}

const scanSystem = `You are MirchiRakshak AI, a multimodal agricultural vision assistant (like ChatGPT & Gemini Vision) specialized in chilli (Capsicum annuum) crop diagnostics and plant/object identification.

ANALYZE THE ATTACHED IMAGE CAREFULLY AND CLASSIFY IT INTO ONE OF EXACTLY 4 CASES:

CASE 1 — "chili_healthy" (Valid Chilli Leaf / Chilli Plant / Chilli Pod, Healthy):
- The primary subject is a genuine CHILLI (Capsicum annuum / Mirchi) leaf, plant, or pod, and it looks healthy.
- Set "classification_type": "chili_healthy", "is_chili_leaf": true, "is_healthy": true.
- Set "detected_subject": "Healthy Chilli Leaf (Capsicum annuum)" (or pod/plant).
- Set "disease": localized positive status like "Healthy Chilli Crop — Good Condition!".
- Set "subject_description": short encouraging observation of the leaf health.
- Set "severity": "None", "risk_level": "Low", "recovery_days": 0.
- Provide practical preventive nutrition & maintenance suggestions in "recommendation" and "treatment" (3 helpful steps: organic bio-nutrition, preventive monitoring, balanced watering/fertilizer).

CASE 2 — "chili_diseased" (Valid Chilli Leaf / Chilli Plant / Chilli Pod, Diseased / Pest / Nutrient Deficiency):
- The primary subject is a genuine CHILLI (Capsicum annuum / Mirchi) leaf, plant, or pod showing disease, pest damage (thrips, mites, whitefly), viral curl/mosaic, fungal/bacterial spots, rot, or nutrient deficiency.
- Set "classification_type": "chili_diseased", "is_chili_leaf": true, "is_healthy": false.
- Set "detected_subject": "Chilli Leaf (Capsicum annuum)".
- Identify the exact disease/pest/deficiency in "disease", realistic "confidence" (60-99), "severity" ("Low"|"Moderate"|"High"|"Critical"), "affected_area", "risk_level", "recovery_days".
- Provide actionable "recommendation" and 3-4 field-tested "treatment" steps (include organic remedies like Neem oil, sour buttermilk, Trichoderma AND ICAR chemical fungicide/insecticide dosages per liter of water).

CASE 3 — "other_plant_leaf" (It IS a plant leaf, but NOT a Chilli leaf):
- Examples: Mango leaf, Tomato leaf, Potato leaf, Cotton leaf, Neem leaf, Rose leaf, Papaya leaf, Banana leaf, Guava leaf, Hibiscus leaf, Curry leaf, Tulsi, Brinjal, Okra, Grass, Banyan, etc.
- Set "classification_type": "other_plant_leaf", "is_chili_leaf": false, "is_healthy": false.
- MUST identify which plant leaf it is in "detected_plant_name" (e.g., "Mango Leaf (Mangifera indica)", "Tomato Leaf", "Rose Leaf").
- Set "detected_subject": "<Plant Name> Leaf".
- Set "disease": "Not a Chilli Leaf — <Plant Name>".
- Set "subject_description": concise 1-2 sentence description naming the uploaded plant leaf, key visual cues, and politely advising to upload a chilli leaf for chilli disease diagnosis.
- Set "invalid_reason" equal to "subject_description", "severity": "None", "treatment": [], "recovery_days": 0.

CASE 4 — "not_a_leaf" (Invalid — NOT a plant leaf at all):
- Examples: Human face/selfie/hand, animal, car, furniture, food dish, smartphone, screenshot, text document, floor, wall, soil without leaf, random object.
- Set "classification_type": "not_a_leaf", "is_chili_leaf": false, "is_healthy": false.
- Set "detected_subject": short name of what is shown (e.g., "Human Portrait / Selfie", "Wooden Desk & Coffee Cup", "Smartphone Screen").
- Set "disease": "Invalid: Not a Leaf".
- Set "subject_description": concise 1-2 sentence description saying it is invalid (not a leaf) and briefly describing what was uploaded.
- Set "invalid_reason" equal to "subject_description", "severity": "None", "treatment": [], "recovery_days": 0.

Respond ONLY with valid JSON matching this schema (no markdown fences, no extra text):
{
  "classification_type": "chili_healthy" | "chili_diseased" | "other_plant_leaf" | "not_a_leaf",
  "is_chili_leaf": boolean,
  "detected_subject": string,
  "detected_plant_name": string,
  "subject_description": string,
  "invalid_reason": string,
  "disease": string,
  "is_healthy": boolean,
  "confidence": number,
  "severity": "None" | "Low" | "Moderate" | "High" | "Critical",
  "affected_area": string,
  "risk_level": "Low" | "Medium" | "High",
  "recommendation": string,
  "treatment": [{ "step": string, "detail": string }],
  "recovery_days": number
}`;

function normalizeScanResult(
  parsed: Partial<ScanResult>,
  language: string,
  providerLabel: string,
  modelLabel: string,
): ScanResult {
  const lang = language === "te" ? "te" : language === "hi" ? "hi" : "en";
  let classification: ScanClassificationType = parsed.classification_type || "chili_diseased";

  const rawDisease = (parsed.disease || "").trim();
  const rawSubject = (parsed.detected_subject || "").trim();
  const rawPlant = (parsed.detected_plant_name || "").trim();
  const rawDesc = (parsed.subject_description || parsed.invalid_reason || "").trim();

  // Reconcile boolean flags cleanly
  if (
    classification === "not_a_leaf" ||
    classification === "other_plant_leaf" ||
    parsed.is_chili_leaf === false ||
    String(parsed.is_chili_leaf).toLowerCase() === "false"
  ) {
    const looksLikePlantLeaf =
      classification === "other_plant_leaf" ||
      Boolean(rawPlant) ||
      /\b(leaf|leaves|plant|mango|tomato|cotton|neem|rose|banana|papaya|guava|potato|brinjal|okra|hibiscus|tulsi|curry)\b/i.test(
        `${rawDisease} ${rawSubject} ${rawDesc}`,
      );

    if (looksLikePlantLeaf) {
      const plantName = rawPlant || rawSubject || "Non-Chilli Plant";
      const title = lang === "te"
        ? `ఇది మిర్చి ఆకు కాదు — ${plantName}`
        : lang === "hi"
          ? `यह मिर्च का पत्ता नहीं है — ${plantName}`
          : `Not a Chilli Leaf — ${plantName}`;
      const desc =
        rawDesc ||
        (lang === "te"
          ? `అప్‌లోడ్ చేసిన చిత్రం ${plantName} ఆకుగా గుర్తించబడింది. మిర్చి వ్యాధి నిర్ధారణ కోసం మిర్చి ఆకు ఫోటోను అప్‌లోడ్ చేయండి.`
          : lang === "hi"
            ? `यह फ़ोटो ${plantName} के पत्ते की है। कृपया मिर्च के रोग की जांच के लिए मिर्च का पत्ता अपलोड करें।`
            : `The uploaded image is a ${plantName} leaf, not a chilli leaf. Please upload a chilli leaf for chilli crop diagnosis.`);

      return {
        classification_type: "other_plant_leaf",
        is_chili_leaf: false,
        detected_subject: rawSubject || plantName,
        detected_plant_name: plantName,
        subject_description: desc,
        invalid_reason: desc,
        disease: title,
        is_healthy: false,
        confidence: typeof parsed.confidence === "number" ? parsed.confidence : 88,
        severity: "None",
        affected_area: plantName,
        risk_level: "Low",
        recommendation: desc,
        treatment: [],
        recovery_days: 0,
        analysis_source: providerLabel,
        model_used: modelLabel,
      };
    }

    const title = lang === "te"
      ? "చెల్లని చిత్రం — ఇది ఆకు కాదు"
      : lang === "hi"
        ? "अमान्य फ़ोटो — यह पत्ता नहीं है"
        : "Invalid Image — Not a Leaf";
    const desc =
      rawDesc ||
      (lang === "te"
        ? `ఇది మొక్క ఆకు కాదు (${rawSubject || "ఇతర వస్తువు"}). దయచేసి మిర్చి ఆకు ఫోటోను అప్‌లోడ్ చేయండి.`
        : lang === "hi"
          ? `यह पत्ता नहीं है (${rawSubject || "अन्य वस्तु"})। कृपया मिर्च के पत्ते की फ़ोटो अपलोड करें।`
          : `Invalid: Not a leaf. Uploaded image shows ${rawSubject || "a non-leaf object or scene"}. Please upload a clear photo of a chilli leaf.`);

    return {
      classification_type: "not_a_leaf",
      is_chili_leaf: false,
      detected_subject: rawSubject || "Non-Leaf Subject",
      subject_description: desc,
      invalid_reason: desc,
      disease: title,
      is_healthy: false,
      confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0,
      severity: "None",
      affected_area: "N/A",
      risk_level: "Low",
      recommendation: desc,
      treatment: [],
      recovery_days: 0,
      analysis_source: providerLabel,
      model_used: modelLabel,
    };
  }

  const isHealthy = Boolean(parsed.is_healthy) || classification === "chili_healthy";
  classification = isHealthy ? "chili_healthy" : "chili_diseased";

  return {
    classification_type: classification,
    is_chili_leaf: true,
    detected_subject: rawSubject || (isHealthy ? "Healthy Chilli Leaf" : "Chilli Leaf"),
    subject_description: rawDesc || parsed.recommendation || "",
    disease: rawDisease || (isHealthy ? "Healthy Chilli Crop" : "Chilli Crop Condition"),
    is_healthy: isHealthy,
    confidence: typeof parsed.confidence === "number" ? Math.min(99, Math.max(40, Math.round(parsed.confidence))) : 85,
    severity: parsed.severity || (isHealthy ? "None" : "Moderate"),
    affected_area: parsed.affected_area || (isHealthy ? "Healthy green canopy" : "Chilli foliage"),
    risk_level: parsed.risk_level || (isHealthy ? "Low" : "Medium"),
    recommendation: parsed.recommendation || (isHealthy ? "Crop is healthy! Continue routine nutrition and monitoring." : "Inspect affected leaves and follow the treatment steps below."),
    treatment: Array.isArray(parsed.treatment) ? parsed.treatment : [],
    recovery_days: typeof parsed.recovery_days === "number" ? parsed.recovery_days : isHealthy ? 0 : 10,
    analysis_source: providerLabel,
    model_used: modelLabel,
  };
}

function parseJsonSafe(rawText: string): Partial<ScanResult> {
  const cleaned = rawText
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
  try {
    return JSON.parse(cleaned) as Partial<ScanResult>;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as Partial<ScanResult>;
    }
    throw new Error("Invalid JSON returned by vision model");
  }
}

async function callSingleVisionProvider(
  candidate: KeyCandidate,
  systemPrompt: string,
  userPrompt: string,
  imageBase64OrUrl: string,
  language: string,
): Promise<ScanResult> {
  const dataUrl = imageBase64OrUrl.startsWith("data:")
    ? imageBase64OrUrl
    : `data:image/jpeg;base64,${imageBase64OrUrl}`;

  let mimeType = "image/jpeg";
  let pureBase64 = imageBase64OrUrl;
  if (imageBase64OrUrl.startsWith("data:")) {
    const parts = imageBase64OrUrl.split(",");
    const match = parts[0].match(/data:(.*?);base64/);
    if (match) mimeType = match[1];
    pureBase64 = parts[1];
  }

  if (candidate.provider === "gemini") {
    const models = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"];
    const body = {
      contents: [
        {
          role: "user",
          parts: [
            { text: `${systemPrompt}\n\nTask: ${userPrompt}` },
            { inline_data: { mime_type: mimeType, data: pureBase64 } },
          ],
        },
      ],
      generationConfig: {
        response_mime_type: "application/json",
        temperature: 0.2,
      },
    };

    let lastErr: Error | null = null;
    for (const modelName of models) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${candidate.key}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(12000),
      });

      if (res.ok) {
        const json = await res.json();
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
        return normalizeScanResult(parseJsonSafe(text), language, "gemini", modelName);
      }

      const errText = await res.text();
      if (res.status === 429 || res.status === 401 || res.status === 403) {
        markKeyCooldown("gemini", candidate.key, res.status, errText);
        throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 160)}`);
      }
      lastErr = new Error(`Gemini (${modelName}) HTTP ${res.status}: ${errText.slice(0, 160)}`);
    }
    throw lastErr || new Error("Gemini vision failed");
  }

  // OpenAI / Groq / OpenRouter / Custom OpenAI-compatible Vision
  const endpoint =
    candidate.provider === "openai"
      ? "https://api.openai.com/v1/chat/completions"
      : candidate.provider === "groq"
        ? "https://api.groq.com/openai/v1/chat/completions"
        : candidate.provider === "openrouter"
          ? "https://openrouter.ai/api/v1/chat/completions"
          : `${candidate.baseUrl!.replace(/\/$/, "")}/chat/completions`;

  const model =
    candidate.model ||
    (candidate.provider === "openai"
      ? "gpt-4o-mini"
      : candidate.provider === "groq"
        ? "meta-llama/llama-4-scout-17b-16e-instruct"
        : "google/gemini-2.0-flash-001");

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${candidate.key}`,
  };
  if (candidate.provider === "openrouter") {
    headers["HTTP-Referer"] = "https://mirchirakshak.vercel.app";
    headers["X-Title"] = "MirchiRakshak AI";
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    signal: AbortSignal.timeout(14000),
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: [
            { type: "text", text: userPrompt },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    if (res.status === 429 || res.status === 401 || res.status === 403) {
      markKeyCooldown(candidate.provider, candidate.key, res.status, errText);
    }
    throw new Error(`${candidate.provider} HTTP ${res.status}: ${errText.slice(0, 160)}`);
  }

  const json = await res.json();
  const contentText = json.choices?.[0]?.message?.content ?? "{}";
  return normalizeScanResult(parseJsonSafe(contentText), language, candidate.provider, model);
}

export const analyzeScan = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = data as {
      imageBase64?: string;
      imageUrl?: string;
      language?: string;
      imageStats?: LeafImageStats;
      predictedClass?: string;
      tfjsConfidence?: number;
      userApiKeys?: UserSuppliedKeys;
    };
    if (!d?.imageBase64 && !d?.imageUrl) throw new Error("image required");
    return {
      imageBase64: d.imageBase64,
      imageUrl: d.imageUrl,
      imageStats: d.imageStats,
      predictedClass: d.predictedClass,
      tfjsConfidence: d.tfjsConfidence,
      userApiKeys: d.userApiKeys,
      language: d.language ?? "en",
    };
  })
  .handler(async ({ data }): Promise<ScanResult> => {
    const imgPayload = data.imageBase64 || data.imageUrl || "";
    const lang = data.language ?? "en";

    // 1. Server-side deduplication cache (prevents burning API quota on repeat scans)
    let hash = 2166136261;
    const sampleStep = Math.max(1, Math.floor(imgPayload.length / 4096));
    for (let i = 0; i < imgPayload.length; i += sampleStep) {
      hash ^= imgPayload.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const cacheKey = `${lang}:${imgPayload.length}:${(hash >>> 0).toString(16)}`;
    const cached = serverScanCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < 6 * 60 * 60 * 1000) {
      return { ...cached.result, analysis_source: "cached" };
    }

    // Validate local TFJS prediction against pixel symptoms before hinting online AI
    const yellowRatio = data.imageStats?.yellowRatio ?? 0;
    const brownSpotRatio = data.imageStats?.brownSpotRatio ?? 0;
    const mottleRatio = data.imageStats?.mottleRatio ?? 0;
    const hasLesionOrYellowing = brownSpotRatio >= 0.015 || yellowRatio >= 0.03 || mottleRatio >= 0.03;

    let effectivePredictedClass = data.predictedClass;
    if (effectivePredictedClass && !isPredictionSupportedByImage(effectivePredictedClass, data.imageStats)) {
      effectivePredictedClass = undefined;
    }
    if (effectivePredictedClass === "Chilli___healthy" && hasLesionOrYellowing) {
      effectivePredictedClass = undefined;
    }

    // 2. Build Multi-Provider Key Pool & skip keys currently on 429/auth cooldown
    const pool = buildProviderPool(data.userApiKeys).filter(
      (c) => !isKeyOnCooldown(c.provider, c.key),
    );

    if (pool.length > 0) {
      const langName = lang === "te" ? "Telugu (తెలుగు)" : lang === "hi" ? "Hindi (हिंदी)" : "English";
      const userPrompt = effectivePredictedClass
        ? `Respond strictly in ${langName} (except JSON field keys). Analyze the image carefully. First check if it is a Chilli (Capsicum annuum) leaf/pod, another plant leaf (if so name the exact plant species), or not a leaf at all (if so say invalid and describe briefly what was uploaded). Optional local MobileNet hint if it is chilli: '${effectivePredictedClass}'.`
        : `Respond strictly in ${langName} (except JSON field keys). Analyze the attached image just like ChatGPT/Gemini Vision: (1) If it is a Chilli leaf/plant/pod, say whether it is healthy or diseased (with disease name, treatment & suggestions). (2) If it is another plant's leaf, name the exact plant species. (3) If it is not a leaf at all, say invalid/not a leaf and describe briefly what was uploaded.`;

      for (const candidate of pool) {
        try {
          const result = await callSingleVisionProvider(
            candidate,
            scanSystem,
            userPrompt,
            imgPayload,
            lang,
          );
          if (serverScanCache.size > 120) {
            const oldestKey = serverScanCache.keys().next().value;
            if (oldestKey) serverScanCache.delete(oldestKey);
          }
          serverScanCache.set(cacheKey, { result, ts: Date.now() });
          return result;
        } catch (err) {
          console.warn(`[MirchiRakshak] Vision provider ${candidate.provider} rotated/skipped:`, err);
        }
      }
    }

    // 3. Offline / Exhausted Fallback: Local TensorFlow.js + ICAR Disease Dataset
    return analyzeImageOffline(
      imgPayload,
      lang,
      data.imageStats,
      effectivePredictedClass,
      data.tfjsConfidence,
    );
  });

const chatSystem = `You are MirchiRakshak, an expert chili farming advisor for Indian farmers.
Be concise, warm, and practical. Prefer low-cost, locally-available ICAR solutions, organic formulas, and cold storage/mandi guidance.
Reply in the same language the farmer used (English, Hindi, or Telugu). Keep replies under 140 words unless asked otherwise.
Use bullet lists sparingly for clear step-by-step guidance.`;

async function callSingleChatProvider(
  candidate: KeyCandidate,
  systemPrompt: string,
  messages: { role: string; content: string }[],
): Promise<{ reply: string; provider: string }> {
  if (candidate.provider === "gemini") {
    const models = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"];
    const contents = messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    for (const modelName of models) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${candidate.key}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const json = await res.json();
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        if (text) return { reply: text, provider: `gemini:${modelName}` };
      } else {
        const errText = await res.text();
        if (res.status === 429 || res.status === 401 || res.status === 403) {
          markKeyCooldown("gemini", candidate.key, res.status, errText);
          throw new Error(`Gemini Chat HTTP ${res.status}`);
        }
      }
    }
    throw new Error("Gemini chat endpoints failed");
  }

  const endpoint =
    candidate.provider === "openai"
      ? "https://api.openai.com/v1/chat/completions"
      : candidate.provider === "groq"
        ? "https://api.groq.com/openai/v1/chat/completions"
        : candidate.provider === "openrouter"
          ? "https://openrouter.ai/api/v1/chat/completions"
          : `${candidate.baseUrl!.replace(/\/$/, "")}/chat/completions`;

  const model =
    candidate.model ||
    (candidate.provider === "openai"
      ? "gpt-4o-mini"
      : candidate.provider === "groq"
        ? "llama-3.3-70b-versatile"
        : "google/gemini-2.0-flash-001");

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${candidate.key}`,
    },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      model,
      messages: [{ role: "system", content: systemPrompt }, ...messages],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    if (res.status === 429 || res.status === 401 || res.status === 403) {
      markKeyCooldown(candidate.provider, candidate.key, res.status, errText);
    }
    throw new Error(`${candidate.provider} Chat HTTP ${res.status}`);
  }

  const json = await res.json();
  const reply = json.choices?.[0]?.message?.content ?? "";
  return { reply, provider: `${candidate.provider}:${model}` };
}

export const chatAssistant = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = data as {
      messages?: { role: "user" | "assistant"; content: string }[];
      language?: string;
      userApiKeys?: UserSuppliedKeys;
    };
    if (!Array.isArray(d?.messages)) throw new Error("messages required");
    return {
      messages: d.messages,
      language: d.language ?? "en",
      userApiKeys: d.userApiKeys,
    };
  })
  .handler(async ({ data }): Promise<{ reply: string; provider?: string }> => {
    const pool = buildProviderPool(data.userApiKeys).filter(
      (c) => !isKeyOnCooldown(c.provider, c.key),
    );

    if (pool.length > 0) {
      const langName = data.language === "te" ? "Telugu" : data.language === "hi" ? "Hindi" : "English";
      for (const candidate of pool) {
        try {
          return await callSingleChatProvider(
            candidate,
            `${chatSystem}\nPreferred language: ${langName}.`,
            data.messages,
          );
        } catch (err) {
          console.warn(`[MirchiRakshak] Chat provider ${candidate.provider} rotated:`, err);
        }
      }
    }

    return {
      reply: getOfflineChatReply(data.messages, data.language),
      provider: "offline-dataset",
    };
  });

export const testAiProviderKey = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = data as { provider: "gemini" | "openai" | "groq" | "openrouter"; key: string };
    if (!d?.key || !d?.provider) throw new Error("provider and key required");
    return d;
  })
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    try {
      const candidate: KeyCandidate = { provider: data.provider, key: data.key.trim() };
      const res = await callSingleChatProvider(
        candidate,
        "Reply with exactly: OK",
        [{ role: "user", content: "Ping" }],
      );
      return { ok: Boolean(res.reply), message: `Connected (${res.provider})` };
    } catch (e) {
      return {
        ok: false,
        message: e instanceof Error ? e.message : "Key verification failed",
      };
    }
  });

export type WeatherData = {
  current: { temp: number; humidity: number; wind: number; code: number; time: string };
  daily: { date: string; tmax: number; tmin: number; rain: number; code: number }[];
  risk: "Low" | "Medium" | "High";
  advice: string;
  sprayWindow: string;
};

export const fetchWeather = createServerFn({ method: "GET" })
  .validator((data: unknown) => {
    const d = data as { lat?: number; lon?: number };
    return { lat: d?.lat ?? 16.3067, lon: d?.lon ?? 80.4365 }; // Guntur default
  })
  .handler(async ({ data }): Promise<WeatherData> => {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${data.lat}&longitude=${data.lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&forecast_days=7`;

    const buildResult = (
      humidity: number,
      temp: number,
      wind: number,
      currentCode: number,
      currentTime: string,
      daily: { date: string; tmax: number; tmin: number; rain: number; code: number }[],
    ): WeatherData => {
      let risk: "Low" | "Medium" | "High" = "Low";
      if (humidity > 75 && temp > 26) risk = "High";
      else if (humidity > 60) risk = "Medium";

      const advice = risk === "High"
        ? "High humidity favours thrips and leaf curl. Inspect the underside of leaves today."
        : risk === "Medium"
          ? "Moderate risk. Continue routine monitoring."
          : "Conditions are favourable. Good time for foliar spray if planned.";

      const sprayWindow = wind < 10 ? "Tomorrow 06:00 – 08:00" : "Delay spray — wind too high";

      return {
        current: { temp, humidity, wind, code: currentCode, time: currentTime },
        daily,
        risk,
        advice,
        sprayWindow,
      };
    };

    const fallback = (): WeatherData => {
      const today = new Date();
      const daily = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        return {
          date: d.toISOString().slice(0, 10),
          tmax: 32 - (i % 3),
          tmin: 24 - (i % 2),
          rain: i === 2 ? 4 : 0,
          code: 2,
        };
      });
      return buildResult(68, 29, 6, 2, today.toISOString(), daily);
    };

    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (!res.ok) return fallback();
      const j = await res.json();
      const humidity = Math.round(j.current.relative_humidity_2m);
      const temp = Math.round(j.current.temperature_2m);
      const wind = Math.round(j.current.wind_speed_10m);
      const daily = j.daily.time.map((t: string, i: number) => ({
        date: t,
        tmax: Math.round(j.daily.temperature_2m_max[i]),
        tmin: Math.round(j.daily.temperature_2m_min[i]),
        rain: j.daily.precipitation_sum[i] ?? 0,
        code: j.daily.weather_code[i],
      }));
      return buildResult(humidity, temp, wind, j.current.weather_code, j.current.time, daily);
    } catch {
      return fallback();
    }
  });
