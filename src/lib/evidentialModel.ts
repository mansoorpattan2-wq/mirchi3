/**
 * Section 3.2, 3.3 & 3.4: Offline-First INT8 Evidential MobileNetV3-Small Runtime
 * Runs single-pass Evidential Deep Learning (Dirichlet prior + Subjective Logic)
 * directly in the browser via ONNX Runtime Web and governs the 3-tier abstention policy.
 */

import * as ort from "onnxruntime-web/wasm";

export const PAPER_CLASS_TO_DISEASE_ID: Record<string, string> = {
  Bacterial_Spot: "bacterial_spot",
  Cercospora_Leaf_Spot: "cercospora",
  Curl_Virus: "leaf_curl",
  Healthy_Leaf: "healthy",
  Nutrient_Deficiency: "nitrogen_deficiency",
  Powdery_Mildew: "powdery_mildew",
};

export type AbstentionTier = 1 | 2 | 3;

export interface EvidentialMetadata {
  architecture: string;
  classes: string[];
  input_size: [number, number];
  normalization: { mean: [number, number, number]; std: [number, number, number] };
  thresholds: { tau_low: number; tau_high: number };
}

export interface EvidentialClassPrediction {
  className: string;
  diseaseId: string;
  probability: number;
  belief: number;
  alpha: number;
  evidence: number;
}

export interface EvidentialInferenceResult {
  top1: EvidentialClassPrediction;
  top2: EvidentialClassPrediction;
  allClasses: EvidentialClassPrediction[];
  epistemicUncertainty: number; // u = K / S in (0, 1]
  aleatoricEntropy: number;     // normalized predictive entropy in [0, 1]
  dirichletStrength: number;    // S = sum(alpha_k)
  tier: AbstentionTier;         // 1: Confident, 2: Top-2 Differential, 3: Abstain & Escalate
  latencyMs: number;
  thresholds: { tau_low: number; tau_high: number };
  architecture: string;
}

const MODEL_PATH = "/models/evidential-mobilenetv3/model_int8.onnx";
const META_PATH = "/models/evidential-mobilenetv3/metadata.json";

let sessionPromise: Promise<{ session: ort.InferenceSession; meta: EvidentialMetadata } | null> | null = null;

export async function loadEvidentialOnnxModel(): Promise<{
  session: ort.InferenceSession;
  meta: EvidentialMetadata;
} | null> {
  if (typeof window === "undefined") return null;
  if (!sessionPromise) {
    sessionPromise = (async () => {
      try {
        // Use locally bundled WASM runtime in /ort/ so inference works 100% offline
        ort.env.wasm.wasmPaths = {
          wasm: "/ort/ort-wasm-simd-threaded.wasm",
          mjs: "/ort/ort-wasm-simd-threaded.mjs",
        };
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.simd = true;
        ort.env.wasm.proxy = false;
        const [metaRes, modelBuf] = await Promise.all([
          fetch(META_PATH).then((r) => {
            if (!r.ok) throw new Error(`Metadata HTTP ${r.status}`);
            return r.json() as Promise<EvidentialMetadata>;
          }),
          fetch(MODEL_PATH).then((r) => {
            if (!r.ok) throw new Error(`Model HTTP ${r.status}`);
            return r.arrayBuffer();
          }),
        ]);
        const session = await ort.InferenceSession.create(new Uint8Array(modelBuf), {
          executionProviders: ["wasm"],
          graphOptimizationLevel: "all",
        });
        return { session, meta: metaRes };
      } catch (err) {
        console.warn("[MirchiRakshak] Evidential INT8 ONNX model unavailable:", err);
        sessionPromise = null;
        return null;
      }
    })();
  }
  return sessionPromise;
}

function softplus(x: number): number {
  if (x > 20) return x;
  return Math.log1p(Math.exp(x));
}

export async function runEvidentialInference(
  sourceCanvas: HTMLCanvasElement,
): Promise<EvidentialInferenceResult | null> {
  const loaded = await loadEvidentialOnnxModel();
  if (!loaded) return null;

  const { session, meta } = loaded;
  const [h, w] = meta.input_size || [224, 224];
  const [meanR, meanG, meanB] = meta.normalization?.mean || [0.485, 0.456, 0.406];
  const [stdR, stdG, stdB] = meta.normalization?.std || [0.229, 0.224, 0.225];

  const prep = document.createElement("canvas");
  prep.width = w;
  prep.height = h;
  const ctx = prep.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(sourceCanvas, 0, 0, w, h);

  const rgba = ctx.getImageData(0, 0, w, h).data;
  const hw = h * w;
  const floatData = new Float32Array(3 * hw);

  for (let i = 0; i < hw; i++) {
    const p = i * 4;
    floatData[i] = (rgba[p] / 255 - meanR) / stdR;
    floatData[hw + i] = (rgba[p + 1] / 255 - meanG) / stdG;
    floatData[2 * hw + i] = (rgba[p + 2] / 255 - meanB) / stdB;
  }

  const inputName = session.inputNames[0] || "input_image";
  const tensor = new ort.Tensor("float32", floatData, [1, 3, h, w]);

  const t0 = performance.now();
  const outputs = await session.run({ [inputName]: tensor });
  const latencyMs = Math.round((performance.now() - t0) * 10) / 10;

  const outputName = session.outputNames[0] || "logits";
  const logits = outputs[outputName].data as Float32Array;
  const K = meta.classes.length;

  const evidences: number[] = [];
  const alphas: number[] = [];
  let strength = 0;
  for (let k = 0; k < K; k++) {
    const e = softplus(logits[k]);
    const a = e + 1.0;
    evidences.push(e);
    alphas.push(a);
    strength += a;
  }

  const epistemicUncertainty = Math.min(1, Math.max(0, K / strength));
  let rawEntropy = 0;
  const allClasses: EvidentialClassPrediction[] = meta.classes.map((clsName, k) => {
    const prob = alphas[k] / strength;
    const belief = evidences[k] / strength;
    if (prob > 1e-8) rawEntropy -= prob * Math.log(prob);
    return {
      className: clsName,
      diseaseId: PAPER_CLASS_TO_DISEASE_ID[clsName] || "healthy",
      probability: prob,
      belief,
      alpha: alphas[k],
      evidence: evidences[k],
    };
  });

  const aleatoricEntropy = Math.min(1, Math.max(0, rawEntropy / Math.log(K)));
  allClasses.sort((a, b) => b.probability - a.probability);

  const tauLow = meta.thresholds?.tau_low ?? 0.22;
  const tauHigh = meta.thresholds?.tau_high ?? 0.45;
  const tier: AbstentionTier =
    epistemicUncertainty < tauLow ? 1 : epistemicUncertainty < tauHigh ? 2 : 3;

  return {
    top1: allClasses[0],
    top2: allClasses[1] || allClasses[0],
    allClasses,
    epistemicUncertainty: Math.round(epistemicUncertainty * 10000) / 10000,
    aleatoricEntropy: Math.round(aleatoricEntropy * 10000) / 10000,
    dirichletStrength: Math.round(strength * 100) / 100,
    tier,
    latencyMs,
    thresholds: { tau_low: tauLow, tau_high: tauHigh },
    architecture: meta.architecture,
  };
}
