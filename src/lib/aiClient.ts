import {
  analyzeImageOffline,
  get4TierIpmAdvisory,
  getDiseaseById,
  getOfflineChatReply,
  inspectChiliLeafSignature,
  type LeafImageStats,
  type ScanResult,
} from "./diseaseDataset";
import { classifyChiliImageWithTFJS, type ChiliScanImage } from "./tfjsModel";
import {
  runEvidentialInference,
  type EvidentialInferenceResult,
} from "./evidentialModel";
import { evaluateImageQualityGate, type QualityGateResult } from "./qualityGate";
import { enqueueTelemetryPacket } from "./telemetryQueue";
import { loadFarmerProfile } from "./localDb";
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

function buildEvidentialOfflineResult(
  evidential: EvidentialInferenceResult,
  qualityGate: QualityGateResult,
  language: string,
): ScanResult {
  const langKey = language === "te" ? "te" : language === "hi" ? "hi" : "en";
  const top1Info = getDiseaseById(evidential.top1.diseaseId) || getDiseaseById("healthy")!;
  const top2Info = getDiseaseById(evidential.top2.diseaseId) || top1Info;
  const tr1 = top1Info.translations[langKey] || top1Info.translations.en;
  const tr2 = top2Info.translations[langKey] || top2Info.translations.en;

  const ipm = get4TierIpmAdvisory(top1Info.id, language);
  const confPct = Math.min(99, Math.max(10, Math.round(evidential.top1.probability * 100)));

  const top2Differential = [
    {
      disease: tr1.disease,
      disease_id: top1Info.id,
      probability: Math.round(evidential.top1.probability * 100),
      affected_area: tr1.affected_area,
    },
    {
      disease: tr2.disease,
      disease_id: top2Info.id,
      probability: Math.round(evidential.top2.probability * 100),
      affected_area: tr2.affected_area,
    },
  ];

  // Tier 3: Safe Abstention & Human Escalation
  if (evidential.tier === 3) {
    const abstainTitle =
      langKey === "te"
        ? "అనిశ్చితి ఎక్కువగా ఉంది — నిపుణుల పరిశీలన అవసరం"
        : langKey === "hi"
          ? "उच्च अनिश्चितता — विशेषज्ञ जांच की आवश्यकता"
          : "High Uncertainty — Safe Abstention & Escalation";
    const abstainMsg =
      langKey === "te"
        ? `మోడల్ అనిశ్చితి (u = ${evidential.epistemicUncertainty}) పరిమితి కంటే ఎక్కువగా ఉంది. తప్పుడు సూచనను నివారించడానికి సిస్టమ్ నిర్ధారణను ఆపింది. జిల్లా వ్యవసాయ అధికారికి ఎస్కలేషన్ ప్యాకెట్ సేవ్ చేయబడింది.`
        : langKey === "hi"
          ? `मॉडल अनिश्चितता (u = ${evidential.epistemicUncertainty}) सुरक्षित सीमा से अधिक है। गलत दवा से बचाने के लिए निदान रोका गया है और कृषि अधिकारी के लिए रिपोर्ट सहेजी गई है।`
          : `Epistemic uncertainty (u = ${evidential.epistemicUncertainty}) exceeded safety threshold (${evidential.thresholds.tau_high}). To prevent unsafe pesticide advice, the model abstained and queued an Extension Escalation Packet.`;

    return {
      classification_type: "chili_diseased",
      is_chili_leaf: true,
      detected_subject: "Uncertain / Ambiguous Foliar Sample",
      disease: abstainTitle,
      disease_id: top1Info.id,
      is_healthy: false,
      confidence: confPct,
      severity: "Moderate",
      affected_area: tr1.affected_area,
      risk_level: "Medium",
      recommendation: abstainMsg,
      treatment: [],
      recovery_days: 0,
      analysis_source: "evidential-int8-tier3",
      model_used: `${evidential.architecture} (${evidential.latencyMs}ms)`,
      evidential_tier: 3,
      epistemic_uncertainty: evidential.epistemicUncertainty,
      dirichlet_strength: evidential.dirichletStrength,
      aleatoric_entropy: evidential.aleatoricEntropy,
      top2_differential: top2Differential,
      quality_gate: {
        passed: qualityGate.passed,
        sharpness: qualityGate.sharpness,
        meanLuminance: qualityGate.meanLuminance,
        issue: qualityGate.issue,
      },
    };
  }

  const tier2Notice =
    evidential.tier === 2
      ? langKey === "te"
        ? "గమనిక (టైర్ 2): లక్షణాలు ఒకటి కంటే ఎక్కువ తెగుళ్లతో సరిపోలుతున్నాయి. దయచేసి ఇంకొక ఆకు ఫోటో కూడా తీయండి. "
        : langKey === "hi"
          ? "नोट (टियर 2): लक्षण दो रोगों से मिलते-जुलते हैं। कृपया एक और पत्ते की फ़ोटो लें। "
          : "Tier 2 Differential Advisory: Visual symptoms overlap slightly; inspect Top-2 differential cards and capture an alternate leaf from the same plant. "
      : "";

  return {
    classification_type: top1Info.is_healthy ? "chili_healthy" : "chili_diseased",
    is_chili_leaf: true,
    detected_subject: top1Info.is_healthy ? "Healthy Chilli Leaf (Capsicum annuum)" : "Chilli Leaf (Capsicum annuum)",
    subject_description: tr1.affected_area,
    disease: tr1.disease,
    disease_id: top1Info.id,
    is_healthy: top1Info.is_healthy,
    confidence: confPct,
    severity: top1Info.severity,
    affected_area: tr1.affected_area,
    risk_level: top1Info.risk_level,
    recommendation: `${tier2Notice}${tr1.recommendation}`,
    treatment: tr1.treatment,
    recovery_days: top1Info.recovery_days,
    analysis_source: `evidential-int8-tier${evidential.tier}`,
    model_used: `${evidential.architecture} (${evidential.latencyMs}ms)`,
    evidential_tier: evidential.tier,
    epistemic_uncertainty: evidential.epistemicUncertainty,
    dirichlet_strength: evidential.dirichletStrength,
    aleatoric_entropy: evidential.aleatoricEntropy,
    top2_differential: top2Differential,
    quality_gate: {
      passed: qualityGate.passed,
      sharpness: qualityGate.sharpness,
      meanLuminance: qualityGate.meanLuminance,
      issue: qualityGate.issue,
    },
    ipm_tiers: ipm,
  };
}

export async function runSmartScan({
  previewUrl,
  language,
  analyzeServerFn,
  bypassQualityGate = false,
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
  bypassQualityGate?: boolean;
}): Promise<ScanResult> {
  const analysisImage = await prepareScanImage(previewUrl);
  const compressedImage = analysisImage.toDataURL("image/jpeg", 0.78);
  const pureBase64 = compressedImage.slice(compressedImage.indexOf(",") + 1);

  // Stage 1 (Paper Section 3.1): On-Device Heuristic Quality Gate (Laplacian sharpness & luminance)
  const qualityGate = evaluateImageQualityGate(analysisImage, language);
  if (!bypassQualityGate && !qualityGate.passed) {
    return {
      classification_type: "not_a_leaf",
      is_chili_leaf: false,
      detected_subject: `Quality Gate Flag (${qualityGate.issue})`,
      subject_description: qualityGate.reason,
      invalid_reason: qualityGate.reason,
      disease:
        language === "te"
          ? "నాణ్యత తనిఖీ: ఫోటో మళ్ళీ తీయండి"
          : language === "hi"
            ? "गुणवत्ता जांच: फ़ोटो दोबारा लें"
            : "Quality Gate: Retake Leaf Photo",
      is_healthy: false,
      confidence: 0,
      severity: "None",
      affected_area: "N/A",
      risk_level: "Low",
      recommendation: qualityGate.reason,
      treatment: [],
      recovery_days: 0,
      analysis_source: "quality-gate",
      model_used: "On-Device Laplacian & Exposure Gate",
      quality_gate: {
        passed: false,
        sharpness: qualityGate.sharpness,
        meanLuminance: qualityGate.meanLuminance,
        issue: qualityGate.issue,
      },
    };
  }

  // Perceptual cache lookup (saves API quota on repeat scans)
  const fingerprint = computeImageFingerprint(pureBase64, language);
  const cached = getCachedScanResult(fingerprint);
  if (cached) {
    recordUsageStat("cache", cached.model_used || "Local Cache");
    return cached;
  }

  // Stage 2: Local pixel profiling + Evidential INT8 ONNX MobileNetV3-Small + TFJS fallback
  const [imageStats, evidentialResult, tfjsResult] = await Promise.all([
    getLeafImageStats(analysisImage),
    runEvidentialInference(analysisImage),
    Promise.race([
      classifyChiliImageWithTFJS(analysisImage),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
    ]),
  ]);

  const signature = inspectChiliLeafSignature(compressedImage, imageStats);
  const predictedClass = signature.isChiliLeaf ? tfjsResult?.className : undefined;
  const tfjsConfidence = signature.isChiliLeaf ? tfjsResult?.confidence : undefined;

  const keyConfig = loadAiKeyConfig();
  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
  const farmerProfile = loadFarmerProfile();

  const finalizeAndQueue = (res: ScanResult): ScanResult => {
    // Attach 4-Tier IPM & Quality Gate telemetry if missing
    if (res.is_chili_leaf && !res.ipm_tiers && res.evidential_tier !== 3) {
      res.ipm_tiers = get4TierIpmAdvisory(res.disease_id || (res.is_healthy ? "healthy" : "leaf_curl"), language);
    }
    if (!res.quality_gate) {
      res.quality_gate = {
        passed: qualityGate.passed,
        sharpness: qualityGate.sharpness,
        meanLuminance: qualityGate.meanLuminance,
        issue: qualityGate.issue,
      };
    }

    // Opportunistic telemetry queue (Section 3.1 & 3.4)
    enqueueTelemetryPacket({
      kind: res.evidential_tier === 3 ? "tier3_escalation" : "diagnosis",
      district: farmerProfile.district || "Guntur",
      language,
      tier: res.evidential_tier || 1,
      epistemicUncertainty: res.epistemic_uncertainty,
      dirichletStrength: res.dirichlet_strength,
      topPrediction: res.disease,
      top2Prediction: res.top2_differential?.[1]?.disease,
      qualitySharpness: qualityGate.sharpness,
      qualityLuminance: qualityGate.meanLuminance,
      notes: res.evidential_tier === 3 ? "Abstained offline capture requiring extension officer review" : undefined,
    });

    cacheScanResult(fingerprint, res);
    return res;
  };

  const hasUserCloudKeys =
    keyConfig.geminiKeys.length +
      keyConfig.openaiKeys.length +
      keyConfig.groqKeys.length +
      keyConfig.openrouterKeys.length >
    0;

  // Reject unmistakable non-leaf uploads (human face/hand, blue/purple UI screenshot, non-foliage scene)
  const definitelyNonLeaf =
    signature.classificationType === "not_a_leaf" ||
    (imageStats.skinRatio >= 0.16 && imageStats.greenRatio + imageStats.yellowRatio < 0.15) ||
    imageStats.nonPlantColorRatio >= 0.18;

  // Stage 3A: Offline Mode, Offline-Only Toggle, or No User Cloud API Keys ->
  // Use our paper's calibrated 97.87%-accurate Evidential INT8 MobileNetV3-Small on-device model directly!
  if (!isOnline || keyConfig.offlineOnlyMode || !hasUserCloudKeys) {
    if (definitelyNonLeaf) {
      const nonChili = analyzeImageOffline(compressedImage, language, imageStats, undefined);
      nonChili.quality_gate = {
        passed: qualityGate.passed,
        sharpness: qualityGate.sharpness,
        meanLuminance: qualityGate.meanLuminance,
        issue: qualityGate.issue,
      };
      recordUsageStat("offline", nonChili.model_used);
      return finalizeAndQueue(nonChili);
    }

    if (
      evidentialResult &&
      (evidentialResult.tier === 1 || signature.isChiliLeaf || evidentialResult.top1.probability >= 0.45)
    ) {
      const evOut = buildEvidentialOfflineResult(evidentialResult, qualityGate, language);
      recordUsageStat("offline", evOut.model_used);
      return finalizeAndQueue(evOut);
    }

    if (!signature.isChiliLeaf) {
      const nonChili = analyzeImageOffline(compressedImage, language, imageStats, undefined);
      nonChili.quality_gate = {
        passed: qualityGate.passed,
        sharpness: qualityGate.sharpness,
        meanLuminance: qualityGate.meanLuminance,
        issue: qualityGate.issue,
      };
      recordUsageStat("offline", nonChili.model_used);
      return finalizeAndQueue(nonChili);
    }

    const offlineResult = analyzeImageOffline(
      compressedImage,
      language,
      imageStats,
      predictedClass,
      tfjsConfidence,
    );
    recordUsageStat("offline", offlineResult.model_used);
    return offlineResult; // Do not poison persistent cache with heuristic fallback when ONNX is unavailable
  }

  // Stage 3B: Online Cloud Vision (user supplied API keys) + Evidential INT8 guard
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

    // If online server fell back to offline heuristic because cloud keys failed/exhausted,
    // upgrade to our paper's INT8 Evidential MobileNetV3-Small + SE inference!
    if (res.analysis_source?.startsWith("offline") && !definitelyNonLeaf && evidentialResult) {
      const evOut = buildEvidentialOfflineResult(evidentialResult, qualityGate, language);
      recordUsageStat("offline", evOut.model_used);
      return finalizeAndQueue(evOut);
    }

    if (res.is_chili_leaf && evidentialResult) {
      res.epistemic_uncertainty = evidentialResult.epistemicUncertainty;
      res.dirichlet_strength = evidentialResult.dirichletStrength;
      res.aleatoric_entropy = evidentialResult.aleatoricEntropy;
      res.evidential_tier = evidentialResult.tier;
    }

    const isOfflineResult = res.analysis_source?.startsWith("offline");
    recordUsageStat(isOfflineResult ? "offline" : "online", res.model_used || res.analysis_source);
    return finalizeAndQueue(res);
  } catch (err) {
    console.warn("[MirchiRakshak] Falling back to offline Evidential INT8 AI:", err);
    if (!definitelyNonLeaf && evidentialResult) {
      const evOut = buildEvidentialOfflineResult(evidentialResult, qualityGate, language);
      recordUsageStat("offline", evOut.model_used);
      return finalizeAndQueue(evOut);
    }
    const offlineResult = analyzeImageOffline(
      compressedImage,
      language,
      imageStats,
      predictedClass,
      tfjsConfidence,
    );
    recordUsageStat("offline", offlineResult.model_used);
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

  if (res.evidential_tier === 3) {
    return `🛡️ **Tier 3 Safe Abstention** (Uncertainty u = ${res.epistemic_uncertainty})\n\n${res.recommendation}`;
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
  const uncertaintyTag =
    res.epistemic_uncertainty != null ? ` · Uncertainty u=${res.epistemic_uncertainty}` : "";
  if (isTe) {
    return `🌶️ **వ్యాధి గుర్తింపు: ${res.disease}** (${res.severity} | ${res.confidence}%${uncertaintyTag})\n\n• ప్రభావిత భాగం: ${res.affected_area}\n• సూచన: ${res.recommendation}\n\n**చికిత్స ప్రణాళిక:**\n${steps}`;
  }
  if (isHi) {
    return `🌶️ **रोग पहचान: ${res.disease}** (${res.severity} | ${res.confidence}%${uncertaintyTag})\n\n• प्रभावित भाग: ${res.affected_area}\n• सलाह: ${res.recommendation}\n\n**उपचार योजना:**\n${steps}`;
  }
  return `🌶️ **Chilli Disease Detected: ${res.disease}** (${res.severity} · ${res.confidence}% confidence${uncertaintyTag})\n\n• **Affected Area**: ${res.affected_area}\n• **Suggestion**: ${res.recommendation}\n\n**Treatment Plan:**\n${steps}`;
}
