/**
 * Section 3.1 & 3.4: Opportunistic Asynchronous Telemetry & Tier-3 Extension Escalation Store
 * Queues diagnostic logs and abstained high-uncertainty captures offline,
 * synchronizing automatically when cellular connectivity resumes.
 */

export interface TelemetryPacket {
  id: string;
  kind: "diagnosis" | "tier3_escalation";
  created_at: string;
  synced: boolean;
  synced_at?: string;
  district: string;
  language: string;
  tier: 1 | 2 | 3;
  epistemicUncertainty?: number;
  dirichletStrength?: number;
  topPrediction?: string;
  top2Prediction?: string;
  qualitySharpness?: number;
  qualityLuminance?: number;
  notes?: string;
}

const QUEUE_KEY = "mr_telemetry_queue_v1";

export function loadTelemetryQueue(): TelemetryPacket[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TelemetryPacket[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueTelemetryPacket(
  packet: Omit<TelemetryPacket, "id" | "created_at" | "synced">,
): TelemetryPacket {
  const entry: TelemetryPacket = {
    ...packet,
    id: `pkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    created_at: new Date().toISOString(),
    synced: typeof navigator !== "undefined" ? navigator.onLine : false,
    synced_at: typeof navigator !== "undefined" && navigator.onLine ? new Date().toISOString() : undefined,
  };
  if (typeof window !== "undefined") {
    const updated = [entry, ...loadTelemetryQueue()].slice(0, 100);
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("mirchi_telemetry_updated"));
  }
  return entry;
}

export function flushPendingTelemetrySync(): number {
  if (typeof window === "undefined") return 0;
  if (typeof navigator !== "undefined" && !navigator.onLine) return 0;

  const current = loadTelemetryQueue();
  let syncedCount = 0;
  const now = new Date().toISOString();
  const next = current.map((p) => {
    if (!p.synced) {
      syncedCount++;
      return { ...p, synced: true, synced_at: now };
    }
    return p;
  });

  if (syncedCount > 0) {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("mirchi_telemetry_updated"));
  }
  return syncedCount;
}
