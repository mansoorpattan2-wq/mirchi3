import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Calculator,
  BookOpen,
  Sprout,
  ClipboardList,
  Droplets,
  ShieldAlert,
  Database,
  Plus,
  Trash2,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { PhoneShell } from "@/components/PhoneShell";
import { BottomNav } from "@/components/BottomNav";
import { useLang } from "@/lib/i18n";
import { MASTER_DISEASE_DATASET } from "@/lib/diseaseDataset";
import {
  CHILI_VARIETY_REFERENCE,
  MODEL_TRAINING_METRICS,
  PAPER_BENCHMARK_SUMMARY,
  SPRAY_DOSAGE_DATASET,
} from "@/lib/datasetKnowledge";
import { addFarmLog, deleteFarmLog, loadFarmLogs, type FarmLogEntry } from "@/lib/localDb";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/tools")({
  validateSearch: (search: Record<string, unknown>): { tab?: string; disease?: string } => ({
    tab: typeof search.tab === "string" ? search.tab : undefined,
    disease: typeof search.disease === "string" ? search.disease : undefined,
  }),
  head: () => ({ meta: [{ title: "Farmer Tools & Atlas — MirchiRakshak AI" }] }),
  component: FarmerToolsPage,
});

function FarmerToolsPage() {
  const { t, lang } = useLang();
  const search = Route.useSearch();
  const langKey = lang === "te" ? "te" : lang === "hi" ? "hi" : "en";

  const [activeTab, setActiveTab] = useState<"dosage" | "atlas" | "varieties" | "logbook">(
    search.tab === "atlas" || search.tab === "varieties" || search.tab === "logbook"
      ? search.tab
      : "dosage",
  );

  // Dosage Calculator State
  const initialSpray =
    SPRAY_DOSAGE_DATASET.find((s) => s.targetDiseaseId === search.disease) ||
    SPRAY_DOSAGE_DATASET[0];
  const [selectedSprayId, setSelectedSprayId] = useState(initialSpray.id);
  const [acres, setAcres] = useState(2);
  const [tankLiters, setTankLiters] = useState(15);

  useEffect(() => {
    if (search.disease) {
      const match = SPRAY_DOSAGE_DATASET.find((s) => s.targetDiseaseId === search.disease);
      if (match) {
        setSelectedSprayId(match.id);
        setActiveTab("dosage");
      }
    }
  }, [search.disease]);

  const spraySpec =
    SPRAY_DOSAGE_DATASET.find((s) => s.id === selectedSprayId) || SPRAY_DOSAGE_DATASET[0];
  const totalWaterLiters = Math.round(acres * spraySpec.waterLitersPerAcre);
  const totalTanks = Math.max(1, Math.ceil(totalWaterLiters / tankLiters));
  const dosePerTank = Number((spraySpec.dosePerLiter * tankLiters).toFixed(1));
  const totalProductNeeded = Number((spraySpec.dosePerLiter * totalWaterLiters).toFixed(1));

  // Atlas Search
  const [atlasQuery, setAtlasQuery] = useState("");
  const [expandedDisease, setExpandedDisease] = useState<string | null>(
    search.disease || "leaf_curl",
  );

  const filteredDiseases = MASTER_DISEASE_DATASET.filter((d) => {
    const tr = d.translations[langKey] || d.translations.en;
    const q = atlasQuery.trim().toLowerCase();
    return (
      !q ||
      tr.disease.toLowerCase().includes(q) ||
      tr.affected_area.toLowerCase().includes(q) ||
      d.id.toLowerCase().includes(q)
    );
  });

  // Farm Logbook State
  const [logs, setLogs] = useState<FarmLogEntry[]>(() => loadFarmLogs());
  const [logType, setLogType] = useState<FarmLogEntry["type"]>("spray");
  const [logTitle, setLogTitle] = useState("");
  const [logDetail, setLogDetail] = useState("");
  const [logAmount, setLogAmount] = useState("");

  function handleAddLog(e: React.FormEvent) {
    e.preventDefault();
    if (!logTitle.trim()) return;
    const updated = addFarmLog({
      type: logType,
      title: logTitle.trim(),
      detail: logDetail.trim() || "Field activity recorded offline",
      amount_inr: logAmount ? Number(logAmount) : undefined,
      date: new Date().toISOString().slice(0, 10),
    });
    setLogs(updated);
    setLogTitle("");
    setLogDetail("");
    setLogAmount("");
    toast.success("Activity saved to offline farm logbook!");
  }

  const totalExpenses = logs
    .filter((l) => l.type !== "sale" && l.amount_inr)
    .reduce((acc, l) => acc + (l.amount_inr || 0), 0);
  const totalSales = logs
    .filter((l) => l.type === "sale" && l.amount_inr)
    .reduce((acc, l) => acc + (l.amount_inr || 0), 0);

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
        <div className="text-center">
          <h1 className="text-base font-bold text-stone-900">{t("farmerTools")}</h1>
          <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-700">
            100% Offline Ready
          </p>
        </div>
        <div className="size-10" />
      </header>

      <main className="px-5 pb-28 space-y-4">
        {/* Navigation Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
          <button
            type="button"
            onClick={() => setActiveTab("dosage")}
            className={cn(
              "whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold transition flex items-center gap-1.5",
              activeTab === "dosage"
                ? "bg-emerald-900 text-white shadow-sm"
                : "bg-white text-stone-600 ring-1 ring-black/5",
            )}
          >
            <Calculator className="size-3.5" />
            <span>{t("dosageCalc")}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("atlas")}
            className={cn(
              "whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold transition flex items-center gap-1.5",
              activeTab === "atlas"
                ? "bg-emerald-900 text-white shadow-sm"
                : "bg-white text-stone-600 ring-1 ring-black/5",
            )}
          >
            <BookOpen className="size-3.5" />
            <span>{t("diseaseAtlas")}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("varieties")}
            className={cn(
              "whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold transition flex items-center gap-1.5",
              activeTab === "varieties"
                ? "bg-emerald-900 text-white shadow-sm"
                : "bg-white text-stone-600 ring-1 ring-black/5",
            )}
          >
            <Sprout className="size-3.5" />
            <span>Varieties</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("logbook")}
            className={cn(
              "whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold transition flex items-center gap-1.5",
              activeTab === "logbook"
                ? "bg-emerald-900 text-white shadow-sm"
                : "bg-white text-stone-600 ring-1 ring-black/5",
            )}
          >
            <ClipboardList className="size-3.5" />
            <span>{t("farmLogbook")}</span>
          </button>
        </div>

        {/* TAB 1: SPRAY TANK DOSAGE CALCULATOR */}
        {activeTab === "dosage" && (
          <section className="space-y-4">
            <div className="rounded-3xl bg-white p-5 ring-1 ring-black/5 shadow-sm space-y-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Precision Field Mixing
                </span>
                <h2 className="text-lg font-bold text-stone-900 mt-0.5">{t("dosageCalc")}</h2>
                <p className="text-xs text-stone-500">
                  Avoid crop burn or under-dosing. Compute exact ml/g per sprayer tank.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">
                    Select Target Disease & ICAR Remedy
                  </label>
                  <select
                    value={selectedSprayId}
                    onChange={(e) => setSelectedSprayId(e.target.value)}
                    className="w-full rounded-xl border border-black/10 bg-earth-50 px-3 py-2.5 text-xs font-semibold text-stone-800"
                  >
                    {SPRAY_DOSAGE_DATASET.map((item) => (
                      <option key={item.id} value={item.id}>
                        [{item.type === "organic" ? "ORGANIC" : "ICAR"}] {item.targetName} — {item.productName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-stone-700 mb-1">
                      <span>Farm Area</span>
                      <span className="text-emerald-700 font-bold">{acres} Acres</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={15}
                      step={0.5}
                      value={acres}
                      onChange={(e) => setAcres(Number(e.target.value))}
                      className="w-full accent-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">
                      Sprayer Tank Size
                    </label>
                    <select
                      value={tankLiters}
                      onChange={(e) => setTankLiters(Number(e.target.value))}
                      className="w-full rounded-xl border border-black/10 bg-earth-50 px-2.5 py-2 text-xs font-semibold text-stone-800"
                    >
                      <option value={15}>15 L Knapsack</option>
                      <option value={16}>16 L Battery Sprayer</option>
                      <option value={20}>20 L Power Sprayer</option>
                      <option value={200}>200 L Barrel Drum</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Output Summary */}
              <div className="rounded-2xl bg-gradient-to-br from-emerald-950 to-stone-900 text-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                    {spraySpec.productName}
                  </span>
                  <span
                    className={cn(
                      "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase",
                      spraySpec.type === "organic"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-amber-500/20 text-amber-300",
                    )}
                  >
                    {spraySpec.type}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-white/10 rounded-xl p-2.5">
                    <p className="text-[10px] text-stone-300">Per {tankLiters}L Tank</p>
                    <p className="text-lg font-black text-emerald-300">
                      {dosePerTank} {spraySpec.unit}
                    </p>
                  </div>
                  <div className="bg-white/10 rounded-xl p-2.5">
                    <p className="text-[10px] text-stone-300">Total Tanks</p>
                    <p className="text-lg font-black text-white">{totalTanks}</p>
                  </div>
                  <div className="bg-white/10 rounded-xl p-2.5">
                    <p className="text-[10px] text-stone-300">Total Needed</p>
                    <p className="text-lg font-black text-amber-300">
                      {totalProductNeeded >= 1000
                        ? `${(totalProductNeeded / 1000).toFixed(2)} ${spraySpec.unit === "ml" ? "L" : "kg"}`
                        : `${totalProductNeeded} ${spraySpec.unit}`}
                    </p>
                  </div>
                </div>

                <div className="text-xs text-stone-200 bg-white/5 rounded-xl p-3 space-y-1">
                  <p>
                    <Droplets className="size-3.5 inline mr-1 text-sky-300" />
                    Total Water: <strong>{totalWaterLiters} Liters</strong> ({spraySpec.waterLitersPerAcre} L/acre) · Safe Harvest Gap (PHI): <strong>{spraySpec.phiDays} days</strong>
                  </p>
                  <p className="text-[11px] text-emerald-200/90">{spraySpec.notes}</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 2: DISEASE & REFERENCE DATASET ATLAS */}
        {activeTab === "atlas" && (
          <section className="space-y-4">
            {/* Embedded ML Dataset Summary Card */}
            <div className="rounded-3xl bg-gradient-to-br from-stone-900 to-emerald-950 text-white p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Database className="size-4 text-emerald-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    Offline ML Reference Dataset
                  </h3>
                </div>
                <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-200 px-2 py-0.5 rounded-full">
                  {MODEL_TRAINING_METRICS.testAccuracyPct}% Test Acc
                </span>
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                {MODEL_TRAINING_METRICS.architecture} trained on{" "}
                <strong>{MODEL_TRAINING_METRICS.totalDatasetImages.toLocaleString()}</strong> deduplicated chilli leaf images ({PAPER_BENCHMARK_SUMMARY.rawCount.toLocaleString()} raw − {PAPER_BENCHMARK_SUMMARY.exactDuplicatesRemoved} dupes) from Mendeley + COLD-Chilli ({MODEL_TRAINING_METRICS.modelSizeMb} MB INT8 ONNX).
              </p>

              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                <div className="bg-white/10 rounded-xl px-2.5 py-2">
                  <p className="text-stone-400">Tier-1 Top-1 Acc</p>
                  <p className="font-bold text-emerald-300 text-xs">{PAPER_BENCHMARK_SUMMARY.threeTierInt8.tier1Top1Acc.toFixed(1)}%</p>
                  <p className="text-[9px] text-stone-400">{PAPER_BENCHMARK_SUMMARY.threeTierInt8.tier1Pct}% coverage</p>
                </div>
                <div className="bg-white/10 rounded-xl px-2.5 py-2">
                  <p className="text-stone-400">Tier-2 Top-2 Acc</p>
                  <p className="font-bold text-amber-300 text-xs">{PAPER_BENCHMARK_SUMMARY.threeTierInt8.tier2Top2Acc.toFixed(1)}%</p>
                  <p className="text-[9px] text-stone-400">{PAPER_BENCHMARK_SUMMARY.threeTierInt8.tier2Pct}% coverage</p>
                </div>
                <div className="bg-white/10 rounded-xl px-2.5 py-2">
                  <p className="text-stone-400">Error AUROC</p>
                  <p className="font-bold text-sky-300 text-xs">{MODEL_TRAINING_METRICS.aurocErrorDetection.toFixed(4)}</p>
                  <p className="text-[9px] text-stone-400">{PAPER_BENCHMARK_SUMMARY.threeTierInt8.tier3AbstainedPct}% abstained</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                {PAPER_BENCHMARK_SUMMARY.classes.map((cls) => (
                  <div
                    key={cls.name}
                    className="bg-white/10 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1"
                  >
                    <span className="truncate font-medium text-stone-200">{cls.name}</span>
                    <span className="font-bold text-emerald-300 shrink-0">{cls.clean} · {cls.recallInt8}%</span>
                  </div>
                ))}
              </div>

              <details className="bg-white/5 rounded-xl px-3 py-2 text-[10px]">
                <summary className="cursor-pointer font-bold text-emerald-300">
                  Paper Ablation Benchmark (5 Models · {MODEL_TRAINING_METRICS.totalTestSamples} Test Images)
                </summary>
                <div className="mt-2 space-y-1 text-stone-200">
                  {PAPER_BENCHMARK_SUMMARY.ablation.map((row) => (
                    <div key={row.model} className="flex items-center justify-between gap-2 border-b border-white/10 pb-1 last:border-0">
                      <span className="truncate">{row.model}</span>
                      <span className="shrink-0 font-mono text-emerald-300">
                        {row.accuracyPct.toFixed(2)}% · F1 {row.macroF1.toFixed(3)} · AUROC {row.auroc.toFixed(3)}
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            </div>

            <input
              type="text"
              value={atlasQuery}
              onChange={(e) => setAtlasQuery(e.target.value)}
              placeholder="Search 14 chilli diseases, pests, deficiencies…"
              className="w-full rounded-2xl bg-white ring-1 ring-black/10 px-4 py-2.5 text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-700"
            />

            <div className="space-y-2.5">
              {filteredDiseases.map((d) => {
                const tr = d.translations[langKey] || d.translations.en;
                const open = expandedDisease === d.id;
                return (
                  <div
                    key={d.id}
                    className="rounded-2xl bg-white ring-1 ring-black/5 shadow-xs overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedDisease(open ? null : d.id)}
                      className="w-full p-4 text-left flex items-start justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={cn(
                              "text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full",
                              d.is_healthy
                                ? "bg-emerald-100 text-emerald-800"
                                : d.severity === "Critical"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-amber-100 text-amber-800",
                            )}
                          >
                            {d.is_healthy ? "Healthy" : d.severity}
                          </span>
                          {d.recovery_days > 0 && (
                            <span className="text-[10px] text-stone-400 font-semibold">
                              ~{d.recovery_days}d recovery
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-stone-900 mt-1">{tr.disease}</h4>
                        <p className="text-[11px] text-stone-500 mt-0.5">{tr.affected_area}</p>
                      </div>
                      <ShieldAlert className="size-4 text-stone-400 shrink-0 mt-1" />
                    </button>

                    {open && (
                      <div className="px-4 pb-4 pt-1 border-t border-stone-100 space-y-2.5">
                        <p className="text-xs font-medium text-stone-700 bg-earth-50 p-2.5 rounded-xl">
                          {tr.recommendation}
                        </p>
                        <ol className="space-y-1.5">
                          {tr.treatment.map((step, idx) => (
                            <li key={idx} className="text-xs text-stone-700 flex gap-2">
                              <span className="size-4 rounded-full bg-emerald-700 text-white text-[10px] font-bold grid place-items-center shrink-0 mt-0.5">
                                {idx + 1}
                              </span>
                              <div>
                                <span className="font-bold">{step.step}: </span>
                                <span className="text-stone-600">{step.detail}</span>
                              </div>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 3: CHILLI VARIETIES GUIDE */}
        {activeTab === "varieties" && (
          <section className="space-y-3">
            {CHILI_VARIETY_REFERENCE.map((v) => (
              <div key={v.id} className="rounded-3xl bg-white p-4 ring-1 ring-black/5 shadow-sm space-y-2.5">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-base font-bold text-stone-900">{v.name}</h3>
                    <p className="text-[11px] text-stone-500 font-medium">{v.region}</p>
                  </div>
                  <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full">
                    {v.durationDays} Days
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-earth-50 rounded-2xl p-2.5 text-center text-[11px]">
                  <div>
                    <span className="text-[9px] text-stone-400 uppercase block font-bold">Heat (SHU)</span>
                    <span className="font-bold text-chili-700">{v.pungencySHU.split(" ")[0]}</span>
                  </div>
                  <div className="border-x border-black/5">
                    <span className="text-[9px] text-stone-400 uppercase block font-bold">Color</span>
                    <span className="font-bold text-stone-800">{v.astaColor}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-stone-400 uppercase block font-bold">Cold Life</span>
                    <span className="font-bold text-cyan-800">{v.coldStorageLifeMonths} mo</span>
                  </div>
                </div>

                <p className="text-xs text-stone-700">
                  <Sparkles className="size-3.5 inline mr-1 text-emerald-600" />
                  <strong>Market Strength:</strong> {v.keyStrength} (Yield: {v.expectedYieldQPerAcre})
                </p>
                <p className="text-[11px] text-amber-800 bg-amber-50 rounded-xl px-3 py-2 border border-amber-200/70">
                  <strong>Watch Out:</strong> {v.watchOutFor}
                </p>
              </div>
            ))}
          </section>
        )}

        {/* TAB 4: OFFLINE FARM EXPENSE & ACTIVITY LOGBOOK */}
        {activeTab === "logbook" && (
          <section className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">Total Input Cost</p>
                <p className="text-xl font-black text-stone-900 mt-1">₹{totalExpenses.toLocaleString()}</p>
              </div>
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Recorded Sales</p>
                <p className="text-xl font-black text-stone-900 mt-1">₹{totalSales.toLocaleString()}</p>
              </div>
            </div>

            <form onSubmit={handleAddLog} className="rounded-3xl bg-white p-4 ring-1 ring-black/5 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-stone-900">Record Field Activity / Expense</h3>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={logType}
                  onChange={(e) => setLogType(e.target.value as FarmLogEntry["type"])}
                  className="rounded-xl border border-black/10 bg-earth-50 px-3 py-2 text-xs font-semibold"
                >
                  <option value="spray">Spray / Pesticide</option>
                  <option value="fertilizer">Fertilizer / Bio</option>
                  <option value="irrigation">Irrigation</option>
                  <option value="harvest">Harvest Picking</option>
                  <option value="expense">Labor / Other Cost</option>
                  <option value="sale">Mandi Sale Income</option>
                </select>
                <input
                  type="number"
                  min="0"
                  placeholder="Amount ₹ (optional)"
                  value={logAmount}
                  onChange={(e) => setLogAmount(e.target.value)}
                  className="rounded-xl border border-black/10 bg-earth-50 px-3 py-2 text-xs font-semibold"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Title (e.g. Neem Oil + Spinetoram Spray)"
                value={logTitle}
                onChange={(e) => setLogTitle(e.target.value)}
                className="w-full rounded-xl border border-black/10 bg-earth-50 px-3 py-2 text-xs font-medium"
              />
              <input
                type="text"
                placeholder="Notes (e.g. 2 acres, morning 7 AM, 200L/acre)"
                value={logDetail}
                onChange={(e) => setLogDetail(e.target.value)}
                className="w-full rounded-xl border border-black/10 bg-earth-50 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="w-full rounded-2xl bg-emerald-800 hover:bg-emerald-900 text-white py-2.5 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Plus className="size-4" /> Save Offline Entry
              </button>
            </form>

            {logs.length === 0 ? (
              <div className="rounded-3xl bg-white p-6 text-center ring-1 ring-black/5">
                <CheckCircle2 className="size-8 text-emerald-600 mx-auto mb-2" />
                <p className="text-sm font-bold text-stone-800">No entries yet</p>
                <p className="text-xs text-stone-500 mt-1">
                  Log your sprays, fertilizers, harvests, and mandi sales — saved offline on your phone.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-2xl bg-white p-3.5 ring-1 ring-black/5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] font-extrabold uppercase bg-stone-100 text-stone-700 px-2 py-0.5 rounded-full">
                          {log.type}
                        </span>
                        <span className="text-[10px] text-stone-400">{log.date}</span>
                      </div>
                      <p className="text-xs font-bold text-stone-900 mt-1">{log.title}</p>
                      <p className="text-[11px] text-stone-500">{log.detail}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {log.amount_inr != null && (
                        <span
                          className={cn(
                            "text-xs font-black",
                            log.type === "sale" ? "text-emerald-700" : "text-rose-700",
                          )}
                        >
                          {log.type === "sale" ? "+" : "-"}₹{log.amount_inr.toLocaleString()}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setLogs(deleteFarmLog(log.id))}
                        className="size-7 rounded-lg bg-stone-100 grid place-items-center text-stone-500 hover:text-red-600"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <BottomNav />
    </PhoneShell>
  );
}
