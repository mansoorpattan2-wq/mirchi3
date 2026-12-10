/**
 * Section 3.1: On-Device Heuristic Quality Gate
 * Evaluates image sharpness (via discrete 3x3 Laplacian variance) and
 * luminance / exposure distribution before executing deep neural inference.
 */

export interface QualityGateResult {
  passed: boolean;
  sharpness: number;
  meanLuminance: number;
  underExposedRatio: number;
  overExposedRatio: number;
  issue: "none" | "blurry" | "underexposed" | "overexposed";
  reason: string;
}

export function evaluateImageQualityGate(
  canvas: HTMLCanvasElement,
  lang: string = "en",
  thresholds = { minSharpness: 32, minLuminance: 0.12, maxLuminance: 0.92 },
): QualityGateResult {
  const size = 224;
  const probe = document.createElement("canvas");
  probe.width = size;
  probe.height = size;
  const ctx = probe.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return {
      passed: true,
      sharpness: 100,
      meanLuminance: 0.5,
      underExposedRatio: 0,
      overExposedRatio: 0,
      issue: "none",
      reason: "",
    };
  }

  ctx.drawImage(canvas, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;

  const gray = new Float32Array(size * size);
  let lumSum = 0;
  let darkCount = 0;
  let brightCount = 0;

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    gray[p] = l;
    const norm = l / 255;
    lumSum += norm;
    if (norm < 0.08) darkCount++;
    if (norm > 0.96) brightCount++;
  }

  const n = size * size;
  const meanLuminance = lumSum / n;
  const underExposedRatio = darkCount / n;
  const overExposedRatio = brightCount / n;

  // Discrete 3x3 Laplacian variance for focus/sharpness
  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const idx = y * size + x;
      const lap =
        gray[idx - size] +
        gray[idx + size] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx];
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount++;
    }
  }
  const lapMean = lapSum / lapCount;
  const sharpness = Math.max(0, lapSqSum / lapCount - lapMean * lapMean);

  const isUnder = meanLuminance < thresholds.minLuminance || underExposedRatio > 0.72;
  const isOver = meanLuminance > thresholds.maxLuminance || overExposedRatio > 0.68;
  const isBlurry = sharpness < thresholds.minSharpness;

  if (isUnder) {
    return {
      passed: false,
      sharpness: Math.round(sharpness * 10) / 10,
      meanLuminance: Math.round(meanLuminance * 1000) / 1000,
      underExposedRatio,
      overExposedRatio,
      issue: "underexposed",
      reason:
        lang === "te"
          ? "ఫోటో చాలా చీకటిగా ఉంది. దయచేసి పగటి వెలుతురులో స్పష్టమైన మిర్చి ఆకు ఫోటో తీయండి."
          : lang === "hi"
            ? "फ़ोटो बहुत अंधेरी है। कृपया अच्छी रोशनी में पत्ता दोबारा कैप्चर करें।"
            : "Image is too dark / under-exposed. Please move to natural daylight and retake the leaf photo.",
    };
  }

  if (isOver) {
    return {
      passed: false,
      sharpness: Math.round(sharpness * 10) / 10,
      meanLuminance: Math.round(meanLuminance * 1000) / 1000,
      underExposedRatio,
      overExposedRatio,
      issue: "overexposed",
      reason:
        lang === "te"
          ? "ఎండ వెలుతురు ఎక్కువగా పడింది. ఆకుపై నీడ ఉంచి మళ్ళీ ఫోటో తీయండి."
          : lang === "hi"
            ? "तेज़ धूप की चमक (glare) से पत्ता साफ नहीं दिख रहा। हल्की छाया में दोबारा फ़ोटो लें।"
            : "Severe sun glare / over-exposure detected. Shade the leaf slightly and retake the photo.",
    };
  }

  if (isBlurry) {
    return {
      passed: false,
      sharpness: Math.round(sharpness * 10) / 10,
      meanLuminance: Math.round(meanLuminance * 1000) / 1000,
      underExposedRatio,
      overExposedRatio,
      issue: "blurry",
      reason:
        lang === "te"
          ? "ఫోటో మసకగా (Blurry) ఉంది. కెమెరాను స్థిరంగా పట్టుకుని మళ్ళీ ఫోటో తీయండి."
          : lang === "hi"
            ? "फ़ोटो धुंधली (Blurry) है। फ़ोन को स्थिर रखकर पत्ता फोकस करके दोबारा फ़ोटो लें।"
            : `Photo is out-of-focus (Laplacian sharpness ${Math.round(sharpness)} < ${thresholds.minSharpness}). Hold steady and retake a sharp close-up.`,
    };
  }

  return {
    passed: true,
    sharpness: Math.round(sharpness * 10) / 10,
    meanLuminance: Math.round(meanLuminance * 1000) / 1000,
    underExposedRatio,
    overExposedRatio,
    issue: "none",
    reason: "",
  };
}
