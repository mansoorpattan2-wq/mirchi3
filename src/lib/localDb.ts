import type { Lang } from "./i18n";

export interface FarmerProfile {
  id: string;
  full_name: string;
  phone?: string | null;
  email?: string | null;
  avatar_url?: string | null;
  district: string;
  state: string;
  village: string;
  farm_size_acres: number;
  language: Lang;
  onboarded: boolean;
  updated_at: string;
}

export interface FarmLogEntry {
  id: string;
  type: "spray" | "fertilizer" | "irrigation" | "harvest" | "expense" | "sale";
  title: string;
  detail: string;
  amount_inr?: number;
  quantity_quintals?: number;
  date: string;
  created_at: string;
}

const GUEST_SESSION_KEY = "mr-guest-session";
const PROFILE_STORAGE_KEY = "mr_farmer_profile_v1";
const FARM_LOGS_KEY = "mr_farm_logs_v1";

export const DEFAULT_FARMER_PROFILE: FarmerProfile = {
  id: "local-farmer",
  full_name: "Farmer",
  phone: null,
  email: null,
  avatar_url: null,
  district: "Guntur",
  state: "Andhra Pradesh",
  village: "Nallapadu",
  farm_size_acres: 3.5,
  language: "en",
  onboarded: true,
  updated_at: new Date().toISOString(),
};

export function isGuestSessionActive(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(GUEST_SESSION_KEY) === "1";
}

export function enableGuestSession(name = "Kisan Farmer"): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(GUEST_SESSION_KEY, "1");
  const current = loadFarmerProfile();
  if (!current.full_name || current.full_name === "Farmer") {
    saveFarmerProfile({ ...current, full_name: name });
  }
}

export function clearGuestSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(GUEST_SESSION_KEY);
}

export function loadFarmerProfile(): FarmerProfile {
  if (typeof window === "undefined") return DEFAULT_FARMER_PROFILE;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_FARMER_PROFILE;
    const parsed = JSON.parse(raw) as Partial<FarmerProfile>;
    return {
      ...DEFAULT_FARMER_PROFILE,
      ...parsed,
    };
  } catch {
    return DEFAULT_FARMER_PROFILE;
  }
}

export function saveFarmerProfile(updates: Partial<FarmerProfile>): FarmerProfile {
  const current = loadFarmerProfile();
  const next: FarmerProfile = {
    ...current,
    ...updates,
    updated_at: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent("mirchi_profile_updated", { detail: next }));
    } catch (e) {
      console.warn("Could not save farmer profile locally:", e);
    }
  }
  return next;
}

export function loadFarmLogs(): FarmLogEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(FARM_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FarmLogEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addFarmLog(entry: Omit<FarmLogEntry, "id" | "created_at">): FarmLogEntry[] {
  const current = loadFarmLogs();
  const created: FarmLogEntry = {
    ...entry,
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    created_at: new Date().toISOString(),
  };
  const updated = [created, ...current].slice(0, 100);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(FARM_LOGS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("mirchi_logs_updated"));
  }
  return updated;
}

export function deleteFarmLog(id: string): FarmLogEntry[] {
  const updated = loadFarmLogs().filter((item) => item.id !== id);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(FARM_LOGS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("mirchi_logs_updated"));
  }
  return updated;
}
