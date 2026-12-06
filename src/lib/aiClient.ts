import {
  analyzeImageOffline,
  getOfflineChatReply,
  type LeafImageStats,
  type ScanResult,
} from "./diseaseDataset";
import { classifyChiliImageWithTFJS, type ChiliScanImage } from "./tfjsModel";
import {
  cacheScanResult,
  computeImageFingerprint,
  getCachedScanResult,
  loadAiKeyConfig,
  recordUsageStat,
} from "./aiKeyManager";
import type { UserSuppliedKeys } from "./ai.functions";

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

export async function prepareScanImage(url: string): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = url;
  await image.decode();

  const maxDimension = 640;
  const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Could not prepare image for scanning");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function getLeafImageStats(image: ChiliScanImage): Promise<Required<LeafImageStats>> {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 96;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return {
      greenRatio: 0,
      foliageRatio: 0,
      skinRatio: 0,
      brownSpotRatio: 0,
      yellowRatio: 0,
      darkGreenRatio: 0,
      glossyRatio: 0,
      mottleRatio: 0,
      nonPlantColorRatio: 0,
      redPodRatio: 0,
    };
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  let skinPixels = 0;
  let healthyGreenPixels = 0;
  let chlorosisPixels = 0;
  let necroticBrownPixels = 0;
  let darkGlossyPixels = 0;
  let nonPlantColorPixels = 0;
  let redPodPixels = 0;

  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    const [h, s, l] = rgbToHsl(red, green, blue);

    const isSkin =
      red >= 60 &&
      green >= 30 &&
      blue >= 15 &&
      red > green &&
      red > blue * 1.1 &&
      h >= 8 &&
      h <= 50 &&
      s >= 12 &&
      l >= 12 &&
      l <= 85;

    if (isSkin) {
      skinPixels++;
      continue;
    }

    const isRedPod =
      (h >= 345 || h <= 20) &&
      s >= 45 &&
      l >= 20 &&
      l <= 75 &&
      red > 110 &&
      red > green * 1.5;

    if (isRedPod) {
      redPodPixels++;
      continue;
    }

    if (h >= 175 && h <= 320 && s >= 18 && l >= 15 && l <= 90) {
      nonPlantColorPixels++;
    }

    const isNecroticSpot =
      l >= 5 &&
      l <= 25 &&
      red < 110 &&
      green < 100 &&
      blue < 80 &&
      Math.abs(red - green) < 25 &&
      s >= 5 &&
      s <= 55;

    if (isNecroticSpot) {
      necroticBrownPixels++;
      continue;
    }

    const isChlorosis = h >= 40 && h <= 58 && s >= 25 && l >= 40 && l <= 90;

    const isHealthyGreen =
      !isChlorosis &&
      green >= 35 &&
      green >= red * 0.95 &&
      green > blue * 1.15 &&
      h >= 59 &&
      h <= 155 &&
      s >= 12 &&
      l >= 15 &&
      l <= 85;

    const isDarkGlossy = h >= 70 && h <= 150 && green < 95 && l < 30 && s >= 30;

    if (isChlorosis) chlorosisPixels++;
    else if (isHealthyGreen) healthyGreenPixels++;
    if (isDarkGlossy) darkGlossyPixels++;
  }

  const totalPixels = pixels.length / 4;
  const greenRatio = healthyGreenPixels / totalPixels;
  const yellowRatio = chlorosisPixels / totalPixels;
  const skinRatio = skinPixels / totalPixels;
  const rawNecroticRatio = necroticBrownPixels / totalPixels;
  const chlorophyllRatio = greenRatio + yellowRatio;
  const brownSpotRatio = chlorophyllRatio >= 0.08 ? Math.min(rawNecroticRatio, 0.25) : 0;
  const foliageRatio = chlorophyllRatio + brownSpotRatio;
  const mottleRatio =
    yellowRatio >= 0.05 && greenRatio >= 0.1 ? Math.min(yellowRatio, greenRatio) * 2 : 0;
  const nonPlantColorRatio = nonPlantColorPixels / totalPixels;
  const redPodRatio = redPodPixels / totalPixels;

  return {
    greenRatio,
    foliageRatio,
    skinRatio,
    brownSpotRatio,
    yellowRatio,
    darkGreenRatio: darkGlossyPixels / totalPixels,
    glossyRatio: 0,
    mottleRatio,
    nonPlantColorRatio,
    redPodRatio,
  };
}

export async function runSmartScan({
  previewUrl,
  language,
  analyzeServerFn,
}: {
  previewUrl: string;
  language: string;
  analyzeServerFn: (args: {
    data: {
      imageBase64?: string;
      imageStats?: LeafImageStats;
      predictedClass?: string;
      tfjsConfidence?: number;
      language?: string;
      userApiKeys?: UserSuppliedKeys;
    };
  }) => Promise<ScanResult>;
}): Promise<ScanResult> {
  const analysisImage = await prepareScanImage(previewUrl);
  const compressedImage = analysisImage.toDataURL("image/jpeg", 0.78);
  const pureBase64 = compressedImage.slice(compressedImage.indexOf(",") + 1);

  // 1. Perceptual cache lookup (saves API quota on repeat scans)
  const fingerprint = computeImageFingerprint(pureBase64, language);
  const cached = getCachedScanResult(fingerprint);
  if (cached) {
    recordUsageStat("cache", cached.model_used || "Local Cache");
    return cached;
  }

  // 2. Local pixel profiling & MobileNetV3 TFJS inference
  const tfjsPromise = Promise.race([
    classifyChiliImageWithTFJS(analysisImage),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
  ]);
  const [imageStats, tfjsResult] = await Promise.all([
    getLeafImageStats(analysisImage),
    tfjsPromise,
  ]);

  const chlorophyllRatio = imageStats.greenRatio + imageStats.yellowRatio;
  const hasChiliVegetation =
    chlorophyllRatio >= 0.12 || (imageStats.greenRatio >= 0.08 && imageStats.yellowRatio >= 0.03);
  const hasChiliPod = (imageStats.redPodRatio ?? 0) >= 0.15;
  const isChiliSubject =
    (hasChiliVegetation || hasChiliPod) &&
    (imageStats.skinRatio < 0.15 || chlorophyllRatio > imageStats.skinRatio * 1.5) &&
    imageStats.nonPlantColorRatio < 0.1;

  const predictedClass = isChiliSubject ? tfjsResult?.className : undefined;
  const tfjsConfidence = isChiliSubject ? tfjsResult?.confidence : undefined;

  const keyConfig = loadAiKeyConfig();
  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;

  // 3. Offline Mode or Offline-Only Toggle -> pure client-side ML + Dataset
  if (!isOnline || keyConfig.offlineOnlyMode) {
    const offlineResult = analyzeImageOffline(
      compressedImage,
      language,
      imageStats,
      predictedClass,
      tfjsConfidence,
    );
    recordUsageStat("offline", offlineResult.model_used);
    cacheScanResult(fingerprint, offlineResult);
    return offlineResult;
  }

  // 4. Online Multi-Provider Vision AI (Gemini / ChatGPT / Groq / OpenRouter) with automatic Offline fallback
  try {
    const res = await analyzeServerFn({
      data: {
        imageBase64: pureBase64,
        imageStats,
        predictedClass,
        tfjsConfidence,
        language,
        userApiKeys: {
          geminiKeys: keyConfig.geminiKeys,
          openaiKeys: keyConfig.openaiKeys,
          groqKeys: keyConfig.groqKeys,
          openrouterKeys: keyConfig.openrouterKeys,
          preferredProvider: keyConfig.preferredProvider,
        },
      },
    });
    const isOfflineResult = res.analysis_source?.startsWith("offline");
    recordUsageStat(isOfflineResult ? "offline" : "online", res.model_used || res.analysis_source);
    cacheScanResult(fingerprint, res);
    return res;
  } catch (err) {
    console.warn("[MirchiRakshak] Falling back to offline field AI:", err);
    const offlineResult = analyzeImageOffline(
      compressedImage,
      language,
      imageStats,
      predictedClass,
      tfjsConfidence,
    );
    recordUsageStat("offline", offlineResult.model_used);
    cacheScanResult(fingerprint, offlineResult);
    return offlineResult;
  }
}

export async function runSmartChat({
  messages,
  language,
  chatServerFn,
}: {
  messages: { role: "user" | "assistant"; content: string }[];
  language: string;
  chatServerFn: (args: {
    data: {
      messages: { role: "user" | "assistant"; content: string }[];
      language?: string;
      userApiKeys?: UserSuppliedKeys;
    };
  }) => Promise<{ reply: string; provider?: string }>;
}): Promise<{ reply: string; provider?: string }> {
  const keyConfig = loadAiKeyConfig();
  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;

  if (!isOnline || keyConfig.offlineOnlyMode) {
    return {
      reply: getOfflineChatReply(messages, language),
      provider: "offline-dataset",
    };
  }

  try {
    return await chatServerFn({
      data: {
        messages,
        language,
        userApiKeys: {
          geminiKeys: keyConfig.geminiKeys,
          openaiKeys: keyConfig.openaiKeys,
          groqKeys: keyConfig.groqKeys,
          openrouterKeys: keyConfig.openrouterKeys,
          preferredProvider: keyConfig.preferredProvider,
        },
      },
    });
  } catch {
    return {
      reply: getOfflineChatReply(messages, language),
      provider: "offline-dataset",
    };
  }
}

export function formatScanResultForChat(res: ScanResult, lang: string): string {
  const isTe = lang === "te";
  const isHi = lang === "hi";

  if (res.classification_type === "other_plant_leaf") {
    const plant = res.detected_plant_name || res.detected_subject || "Non-Chilli Plant";
    if (isTe) {
      return `🌿 ఇది మిర్చి ఆకు కాదు — గుర్తించబడిన మొక్క: **${plant}**.\n\n${res.subject_description || res.invalid_reason || ""}`;
    }
    if (isHi) {
      return `🌿 यह मिर्च का पत्ता नहीं है — पहचाना गया पौधा: **${plant}**।\n\n${res.subject_description || res.invalid_reason || ""}`;
    }
    return `🌿 **Not a Chilli Leaf** — Detected: **${plant}**.\n\n${res.subject_description || res.invalid_reason || ""}`;
  }

  if (res.classification_type === "not_a_leaf" || res.is_chili_leaf === false) {
    if (isTe) {
      return `⚠️ **చెల్లని చిత్రం — ఇది ఆకు కాదు**\n\n${res.subject_description || res.invalid_reason || "దయచేసి మిర్చి ఆకు ఫోటోను అప్‌లోడ్ చేయండి."}`;
    }
    if (isHi) {
      return `⚠️ **अमान्य फ़ोटो — यह पत्ता नहीं है**\n\n${res.subject_description || res.invalid_reason || "कृपया मिर्च के पत्ते की फ़ोटो अपलोड करें।"}`;
    }
    return `⚠️ **Invalid — Not a Leaf**\n\n${res.subject_description || res.invalid_reason || "Please upload a clear chilli leaf photo."}`;
  }

  if (res.is_healthy) {
    const tips = res.treatment.slice(0, 3).map((s, i) => `${i + 1}. **${s.step}**: ${s.detail}`).join("\n");
    if (isTe) {
      return `✅ **మంచిది! ఆరోగ్యవంతమైన మిర్చి ఆకు (${res.confidence}%)**\n\n${res.recommendation}\n\n${tips}`;
    }
    if (isHi) {
      return `✅ **बढ़िया! स्वस्थ मिर्च की पत्ती (${res.confidence}%)**\n\n${res.recommendation}\n\n${tips}`;
    }
    return `✅ **Good! Healthy Chilli Crop (${res.confidence}% confidence)**\n\n${res.recommendation}\n\n${tips}`;
  }

  const steps = res.treatment.map((s, i) => `${i + 1}. **${s.step}**: ${s.detail}`).join("\n");
  if (isTe) {
    return `🌶️ **వ్యాధి గుర్తింపు: ${res.disease}** (${res.severity} | ${res.confidence}%)\n\n• ప్రభావిత భాగం: ${res.affected_area}\n• సూచన: ${res.recommendation}\n\n**చికిత్స ప్రణాళిక:**\n${steps}`;
  }
  if (isHi) {
    return `🌶️ **रोग पहचान: ${res.disease}** (${res.severity} | ${res.confidence}%)\n\n• प्रभावित भाग: ${res.affected_area}\n• सलाह: ${res.recommendation}\n\n**उपचार योजना:**\n${steps}`;
  }
  return `🌶️ **Chilli Disease Detected: ${res.disease}** (${res.severity} · ${res.confidence}% confidence)\n\n• **Affected Area**: ${res.affected_area}\n• **Suggestion**: ${res.recommendation}\n\n**Treatment Plan:**\n${steps}`;
}
