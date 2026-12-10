/**
 * Embedded Reference Datasets & Agronomic Knowledge Base
 * Derived from MirchiRakshak ML dataset manifests (ml/models/dataset_distribution.json,
 * ml/models/clean_metrics.json, ml/models/clean_classification_report.json, and ICAR chili protocols).
 */

export interface DatasetClassStat {
  className: string;
  diseaseId: string;
  label: string;
  trainCount: number;
  validationCount: number;
  testCount: number;
  totalCount: number;
  precision: number;
  recall: number;
  f1Score: number;
}

export const MODEL_TRAINING_METRICS = {
  architecture: "Evidential Quantized MobileNetV3-Small + SE (INT8 ONNX)",
  testAccuracyPct: 97.87,
  fp32AccuracyPct: 98.5,
  macroPrecision: 0.9804,
  macroRecall: 0.9801,
  macroF1: 0.9804,
  weightedF1: 0.9787,
  totalDatasetImages: 8426,
  rawDatasetImages: 9164,
  duplicatesRemoved: 738,
  totalTestSamples: 1265,
  imageInputSize: "224 × 224 px",
  supportedClasses: 6,
  extendedPathologies: 14,
  modelSizeMb: 1.65,
  aurocErrorDetection: 0.9677,
};

export interface PaperAblationRow {
  model: string;
  accuracyPct: number;
  macroF1: number;
  ece: number;
  brier: number;
  auroc: number;
  sizeMb?: number;
}

export const PAPER_BENCHMARK_SUMMARY = {
  datasetSources: [
    "Mendeley Data Chilli Leaf Dataset (10.17632/tm3v4zmh7c.1)",
    "Project-AgML COLD Chilli Leaf Dataset",
  ],
  rawCount: 9164,
  exactDuplicatesRemoved: 738,
  cleanCount: 8426,
  splits: { train: 5898, val: 1263, test: 1265, calibration: 500 },
  thresholds: { tauLow: 0.14, tauHigh: 0.6352 },
  threeTierInt8: {
    tier1Pct: 65.38,
    tier1Top1Acc: 100.0,
    tier2Pct: 32.25,
    tier2Top2Acc: 99.02,
    tier3AbstainedPct: 2.37,
  },
  int8Footprint: { storageMb: 1.653, meanLatencyMs: 3.71, p95LatencyMs: 4.37 },
  fp32Footprint: { storageMb: 5.32, meanLatencyMs: 1.63, p95LatencyMs: 2.07 },
  classes: [
    { name: "Bacterial Spot", clean: 1280, recallInt8: 96.88 },
    { name: "Cercospora Leaf Spot", clean: 1683, recallInt8: 96.05 },
    { name: "Curl Virus", clean: 1582, recallInt8: 98.32 },
    { name: "Healthy Leaf", clean: 1481, recallInt8: 96.85 },
    { name: "Nutrient Deficiency", clean: 1200, recallInt8: 100.0 },
    { name: "Powdery Mildew", clean: 1200, recallInt8: 100.0 },
  ],
  ablation: [
    { model: "Baseline A: Softmax MobileNetV3-Small", accuracyPct: 98.66, macroF1: 0.9875, ece: 0.0079, brier: 0.0179, auroc: 0.9779 },
    { model: "Baseline B: Softmax EfficientNet-B0", accuracyPct: 96.84, macroF1: 0.9712, ece: 0.0095, brier: 0.0439, auroc: 0.9649 },
    { model: "Baseline C: MC Dropout (T=20)", accuracyPct: 98.66, macroF1: 0.9875, ece: 0.0068, brier: 0.0181, auroc: 0.9782 },
    { model: "Proposed (FP32): Evidential MNv3 + SE", accuracyPct: 98.5, macroF1: 0.9865, ece: 0.093, brier: 0.0426, auroc: 0.962, sizeMb: 5.32 },
    { model: "Proposed (INT8 ONNX): Browser Offline", accuracyPct: 97.87, macroF1: 0.9804, ece: 0.1262, brier: 0.0647, auroc: 0.9677, sizeMb: 1.65 },
  ] as PaperAblationRow[],
};

export const DATASET_CLASS_STATS: DatasetClassStat[] = [
  {
    className: "Chilli___healthy",
    diseaseId: "healthy",
    label: "Healthy Chilli Leaf",
    trainCount: 1552,
    validationCount: 194,
    testCount: 194,
    totalCount: 1940,
    precision: 0.9496,
    recall: 0.9429,
    f1Score: 0.9462,
  },
  {
    className: "Chilli__Veinal_Mottle_Virus",
    diseaseId: "veinal_mottle",
    label: "Chilli Veinal Mottle Virus (ChiVMV)",
    trainCount: 1616,
    validationCount: 202,
    testCount: 202,
    totalCount: 2020,
    precision: 1.0,
    recall: 1.0,
    f1Score: 1.0,
  },
  {
    className: "Chilli__Anthracnos",
    diseaseId: "anthracnose",
    label: "Anthracnose / Fruit Rot",
    trainCount: 421,
    validationCount: 52,
    testCount: 54,
    totalCount: 527,
    precision: 0.8462,
    recall: 0.8148,
    f1Score: 0.8302,
  },
  {
    className: "Chilli__Leaf_Spot",
    diseaseId: "bacterial_spot",
    label: "Leaf Spot (Bacterial / Cercospora)",
    trainCount: 416,
    validationCount: 52,
    testCount: 52,
    totalCount: 520,
    precision: 0.75,
    recall: 0.9,
    f1Score: 0.8182,
  },
  {
    className: "Chilli __Whitefly",
    diseaseId: "whitefly",
    label: "Whitefly Infestation",
    trainCount: 416,
    validationCount: 52,
    testCount: 52,
    totalCount: 520,
    precision: 0.6667,
    recall: 0.8,
    f1Score: 0.7273,
  },
  {
    className: "Chilli __Yellowish",
    diseaseId: "nitrogen_deficiency",
    label: "Yellowish / Nitrogen Chlorosis",
    trainCount: 416,
    validationCount: 52,
    testCount: 52,
    totalCount: 520,
    precision: 0.5,
    recall: 0.75,
    f1Score: 0.6,
  },
  {
    className: "Chilli__Leaf_Curl_Virus",
    diseaseId: "leaf_curl",
    label: "Chilli Leaf Curl Virus (ChLCV)",
    trainCount: 416,
    validationCount: 52,
    testCount: 52,
    totalCount: 520,
    precision: 0.75,
    recall: 0.375,
    f1Score: 0.5,
  },
  {
    className: "Chilli__Damping_Off",
    diseaseId: "damping_off",
    label: "Nursery Damping-Off",
    trainCount: 150,
    validationCount: 18,
    testCount: 20,
    totalCount: 188,
    precision: 1.0,
    recall: 0.3333,
    f1Score: 0.5,
  },
];

export interface ChiliVarietySpec {
  id: string;
  name: string;
  region: string;
  durationDays: number;
  pungencySHU: string;
  astaColor: string;
  expectedYieldQPerAcre: string;
  coldStorageLifeMonths: number;
  keyStrength: string;
  watchOutFor: string;
}

export const CHILI_VARIETY_REFERENCE: ChiliVarietySpec[] = [
  {
    id: "teja",
    name: "Teja (S-17)",
    region: "Guntur, Khammam, Warangal",
    durationDays: 135,
    pungencySHU: "75,000 – 1,00,000 SHU",
    astaColor: "55 – 70 ASTA",
    expectedYieldQPerAcre: "22 – 28 q/acre",
    coldStorageLifeMonths: 10,
    keyStrength: "High export demand (China, Malaysia, Vietnam) & strong heat",
    watchOutFor: "Thrips & Leaf Curl Virus during dry warm spells",
  },
  {
    id: "sannam",
    name: "Guntur Sannam (LCA-334 / S4)",
    region: "Guntur, Prakasam, Krishna",
    durationDays: 140,
    pungencySHU: "35,000 – 45,000 SHU",
    astaColor: "45 – 60 ASTA",
    expectedYieldQPerAcre: "20 – 26 q/acre",
    coldStorageLifeMonths: 9,
    keyStrength: "Thick skin, reliable domestic & export masala grade",
    watchOutFor: "Anthracnose fruit rot if rains coincide with ripening",
  },
  {
    id: "byadgi",
    name: "Byadgi (KDL / Dabbi)",
    region: "Haveri, Dharwad, Bellary",
    durationDays: 145,
    pungencySHU: "8,000 – 15,000 SHU",
    astaColor: "120 – 150+ ASTA",
    expectedYieldQPerAcre: "14 – 18 q/acre",
    coldStorageLifeMonths: 12,
    keyStrength: "Deep crimson color & oleoresin extraction premium",
    watchOutFor: "Powdery mildew & mites; preserve color in 2°C–4°C cold storage",
  },
  {
    id: "us341",
    name: "US-341 (Medium Hot)",
    region: "Telangana & Andhra Pradesh",
    durationDays: 130,
    pungencySHU: "40,000 – 55,000 SHU",
    astaColor: "65 – 80 ASTA",
    expectedYieldQPerAcre: "24 – 30 q/acre",
    coldStorageLifeMonths: 9,
    keyStrength: "High pod density & uniform drying",
    watchOutFor: "Calcium deficiency / blossom end rot in irregular irrigation",
  },
  {
    id: "wonder_hot",
    name: "Wonder Hot / Devanur Deluxe",
    region: "Guntur, Kurnool, Raichur",
    durationDays: 135,
    pungencySHU: "30,000 – 45,000 SHU",
    astaColor: "60 – 75 ASTA",
    expectedYieldQPerAcre: "20 – 25 q/acre",
    coldStorageLifeMonths: 8,
    keyStrength: "Long glossy pods preferred for whole red chilli retail",
    watchOutFor: "Whitefly & Veinal Mottle Virus in early vegetative phase",
  },
];

export interface SprayDosageSpec {
  id: string;
  targetDiseaseId: string;
  targetName: string;
  productName: string;
  type: "organic" | "chemical";
  dosePerLiter: number; // ml or g per liter
  unit: "ml" | "g";
  waterLitersPerAcre: number; // typically 200L/acre
  phiDays: number; // Pre-harvest interval
  notes: string;
}

export const SPRAY_DOSAGE_DATASET: SprayDosageSpec[] = [
  {
    id: "neem_10k",
    targetDiseaseId: "leaf_curl",
    targetName: "Leaf Curl / Whitefly Vector",
    productName: "Neem Oil (10,000 PPM)",
    type: "organic",
    dosePerLiter: 3.5,
    unit: "ml",
    waterLitersPerAcre: 200,
    phiDays: 1,
    notes: "Mix 1 ml soap/sticker per liter; spray early morning or evening.",
  },
  {
    id: "imidacloprid",
    targetDiseaseId: "leaf_curl",
    targetName: "Leaf Curl / Whitefly (ICAR)",
    productName: "Imidacloprid 17.8% SL",
    type: "chemical",
    dosePerLiter: 0.5,
    unit: "ml",
    waterLitersPerAcre: 200,
    phiDays: 14,
    notes: "Pair with 12–15 yellow sticky traps/acre for vector break.",
  },
  {
    id: "azoxystrobin_difen",
    targetDiseaseId: "anthracnose",
    targetName: "Anthracnose / Fruit Rot",
    productName: "Azoxystrobin 18.2% + Difenoconazole 11.4% SC",
    type: "chemical",
    dosePerLiter: 1.0,
    unit: "ml",
    waterLitersPerAcre: 200,
    phiDays: 7,
    notes: "Remove & destroy rotten black-spotted pods before spraying.",
  },
  {
    id: "trichoderma_bio",
    targetDiseaseId: "anthracnose",
    targetName: "Fungal Rot & Wilt Bio-Control",
    productName: "Trichoderma viride WP",
    type: "organic",
    dosePerLiter: 10.0,
    unit: "g",
    waterLitersPerAcre: 200,
    phiDays: 0,
    notes: "Do not tank-mix with chemical fungicides.",
  },
  {
    id: "spinetoram",
    targetDiseaseId: "thrips",
    targetName: "Chilli Thrips (Upward Curl)",
    productName: "Spinetoram 11.7% SC",
    type: "chemical",
    dosePerLiter: 0.5,
    unit: "ml",
    waterLitersPerAcre: 200,
    phiDays: 7,
    notes: "Cover young apical shoots; deploy 15 blue sticky traps/acre.",
  },
  {
    id: "abamectin",
    targetDiseaseId: "mites",
    targetName: "Yellow Mites (Downward Curl)",
    productName: "Abamectin 1.9% EC",
    type: "chemical",
    dosePerLiter: 1.5,
    unit: "ml",
    waterLitersPerAcre: 200,
    phiDays: 7,
    notes: "Direct nozzle upwards to thoroughly wet leaf undersides.",
  },
  {
    id: "wettable_sulfur",
    targetDiseaseId: "powdery_mildew",
    targetName: "Powdery Mildew & Mites",
    productName: "Wettable Sulfur 80% WP",
    type: "organic",
    dosePerLiter: 3.0,
    unit: "g",
    waterLitersPerAcre: 200,
    phiDays: 3,
    notes: "Avoid spraying when midday temperature exceeds 38°C.",
  },
  {
    id: "copper_hydroxide",
    targetDiseaseId: "bacterial_spot",
    targetName: "Bacterial Leaf Spot",
    productName: "Copper Hydroxide 77% WP",
    type: "chemical",
    dosePerLiter: 2.0,
    unit: "g",
    waterLitersPerAcre: 200,
    phiDays: 5,
    notes: "Add Streptocycline 0.5 g per 10 L water for severe outbreaks.",
  },
  {
    id: "saaf_fungicide",
    targetDiseaseId: "cercospora",
    targetName: "Cercospora / Frog-Eye Spot",
    productName: "Carbendazim 12% + Mancozeb 63% WP",
    type: "chemical",
    dosePerLiter: 2.0,
    unit: "g",
    waterLitersPerAcre: 200,
    phiDays: 10,
    notes: "Prune lower yellow leaves touching wet soil first.",
  },
  {
    id: "ridomil_gold",
    targetDiseaseId: "phytophthora",
    targetName: "Phytophthora Blight / Damping-Off",
    productName: "Metalaxyl 8% + Mancozeb 64% WP",
    type: "chemical",
    dosePerLiter: 2.5,
    unit: "g",
    waterLitersPerAcre: 200,
    phiDays: 14,
    notes: "Apply as root-zone drench (~100 ml per plant base) & clear drainage.",
  },
  {
    id: "npk_19",
    targetDiseaseId: "nitrogen_deficiency",
    targetName: "Nitrogen Chlorosis / Growth Boost",
    productName: "NPK 19:19:19 Water Soluble",
    type: "chemical",
    dosePerLiter: 5.0,
    unit: "g",
    waterLitersPerAcre: 200,
    phiDays: 0,
    notes: "Or spray 1% Urea (10 g/L) during cool morning hours.",
  },
  {
    id: "potash_13_0_45",
    targetDiseaseId: "potassium_deficiency",
    targetName: "Potassium Marginal Burn / Pod Shine",
    productName: "Potassium Nitrate (13:0:45)",
    type: "chemical",
    dosePerLiter: 5.0,
    unit: "g",
    waterLitersPerAcre: 200,
    phiDays: 0,
    notes: "Improves red pod weight, skin gloss & ASTA color retention.",
  },
];
