import type { ScanResult } from "./diseaseDataset";

export type AiProviderId = "auto" | "gemini" | "openai" | "groq" | "openrouter";

export interface UserAiKeyConfig {
  geminiKeys: string[];
  openaiKeys: string[];
  groqKeys: string[];
  openrouterKeys: string[];
  preferredProvider: AiProviderId;
  offlineOnlyMode: boolean;
}

export interface KeyUsageStats {
  date: string;
  onlineCallsToday: number;
  cacheHitsToday: number;
  offlineCallsToday: number;
  lastProviderUsed?: string;
}

const AI_KEYS_STORAGE_KEY = "mr_ai_provider_keys_v1";
const SCAN_CACHE_STORAGE_KEY = "mr_scan_result_cache_v2";
const USAGE_STATS_KEY = "mr_ai_usage_stats_v1";

const DEFAULT_CONFIG: UserAiKeyConfig = {
  geminiKeys: [],
  openaiKeys: [],
  groqKeys: [],
  openrouterKeys: [],
  preferredProvider: "auto",
  offlineOnlyMode: false,
};

export function parseKeyList(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((k) => k.trim())
    .filter((k) => k.length >= 8 && !k.toLowerCase().includes("your-") && !k.toLowerCase().includes("placeholder"));
}

export function loadAiKeyConfig(): UserAiKeyConfig {
  if (typeof window === "undefined") return DEFAULT_CONFIG;
  try {
    const raw = window.localStorage.getItem(AI_KEYS_STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<UserAiKeyConfig>;
    return {
      geminiKeys: Array.isArray(parsed.geminiKeys) ? parsed.geminiKeys : [],
      openaiKeys: Array.isArray(parsed.openaiKeys) ? parsed.openaiKeys : [],
      groqKeys: Array.isArray(parsed.groqKeys) ? parsed.groqKeys : [],
      openrouterKeys: Array.isArray(parsed.openrouterKeys) ? parsed.openrouterKeys : [],
      preferredProvider: parsed.preferredProvider || "auto",
      offlineOnlyMode: Boolean(parsed.offlineOnlyMode),
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveAiKeyConfig(config: UserAiKeyConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AI_KEYS_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent("mirchi_ai_config_updated", { detail: config }));
  } catch (e) {
    console.warn("Failed to persist AI key config:", e);
  }
}

export function getTotalConfiguredUserKeys(config: UserAiKeyConfig = loadAiKeyConfig()): number {
  return (
    config.geminiKeys.length +
    config.openaiKeys.length +
    config.groqKeys.length +
    config.openrouterKeys.length
  );
}

/**
 * Computes a fast deterministic fingerprint for a compressed image + language
 * so repeated scans of the exact same photo never consume API quota.
 */
export function computeImageFingerprint(base64OrDataUrl: string, language: string): string {
  const pure = base64OrDataUrl.includes(",")
    ? base64OrDataUrl.slice(base64OrDataUrl.indexOf(",") + 1)
    : base64OrDataUrl;
  let hash = 2166136261;
  const step = Math.max(1, Math.floor(pure.length / 4096));
  for (let i = 0; i < pure.length; i += step) {
    hash ^= pure.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${language}:${pure.length}:${(hash >>> 0).toString(16)}`;
}

interface CachedScanEntry {
  fingerprint: string;
  result: ScanResult;
  cachedAt: number;
}

export function getCachedScanResult(fingerprint: string): ScanResult | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SCAN_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const entries = JSON.parse(raw) as CachedScanEntry[];
    if (!Array.isArray(entries)) return null;
    const found = entries.find((e) => e.fingerprint === fingerprint);
    if (!found) return null;
    return {
      ...found.result,
      analysis_source: "cached",
    };
  } catch {
    return null;
  }
}

export function cacheScanResult(fingerprint: string, result: ScanResult): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(SCAN_CACHE_STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as CachedScanEntry[]) : [];
    const filtered = (Array.isArray(existing) ? existing : []).filter(
      (e) => e.fingerprint !== fingerprint,
    );
    const next: CachedScanEntry[] = [
      { fingerprint, result, cachedAt: Date.now() },
      ...filtered,
    ].slice(0, 35);
    window.localStorage.setItem(SCAN_CACHE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadUsageStats(): KeyUsageStats {
  const today = new Date().toISOString().slice(0, 10);
  if (typeof window === "undefined") {
    return { date: today, onlineCallsToday: 0, cacheHitsToday: 0, offlineCallsToday: 0 };
  }
  try {
    const raw = window.localStorage.getItem(USAGE_STATS_KEY);
    if (!raw) return { date: today, onlineCallsToday: 0, cacheHitsToday: 0, offlineCallsToday: 0 };
    const parsed = JSON.parse(raw) as KeyUsageStats;
    if (parsed.date !== today) {
      return { date: today, onlineCallsToday: 0, cacheHitsToday: 0, offlineCallsToday: 0 };
    }
    return parsed;
  } catch {
    return { date: today, onlineCallsToday: 0, cacheHitsToday: 0, offlineCallsToday: 0 };
  }
}

export function recordUsageStat(
  kind: "online" | "cache" | "offline",
  providerUsed?: string,
): void {
  if (typeof window === "undefined") return;
  const stats = loadUsageStats();
  if (kind === "online") stats.onlineCallsToday += 1;
  else if (kind === "cache") stats.cacheHitsToday += 1;
  else stats.offlineCallsToday += 1;
  if (providerUsed) stats.lastProviderUsed = providerUsed;
  try {
    window.localStorage.setItem(USAGE_STATS_KEY, JSON.stringify(stats));
    window.dispatchEvent(new CustomEvent("mirchi_ai_usage_updated", { detail: stats }));
  } catch {
    // Ignore
  }
}
