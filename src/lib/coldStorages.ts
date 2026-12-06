export interface ColdStorageFacility {
  id: string;
  name: string;
  district: string;
  state: string;
  corridor: string;
  tempRange: string;
  humidityRange: string;
  capacityBags: number;
  availableBags: number;
  rentPerBagMonth: number;
  rentPerQuintalMonth: number;
  seasonRatePerBag: number;
  facilities: string[];
  phone: string;
  rating: number;
  pledgeLoanAvailable: boolean;
}

export interface StoredChilliLot {
  id: string;
  storageId: string;
  storageName: string;
  variety: string;
  bags: number;
  quintals: number;
  moisturePct: number;
  storedDate: string;
  rentPerQuintalMonth: number;
  entryMandiPrice: number;
  targetSellPrice: number;
  notes?: string;
  created_at: string;
}

const LOTS_STORAGE_KEY = "mr_cold_storage_lots_v1";

export const COLD_STORAGE_DIRECTORY: ColdStorageFacility[] = [
  {
    id: "guntur-etukuru-01",
    name: "Sri Lakshmi Narasimha Mirchi Cold Storage",
    district: "Guntur",
    state: "Andhra Pradesh",
    corridor: "Etukuru Road · Near Guntur Mirchi Yard (4 km)",
    tempRange: "2°C – 4°C",
    humidityRange: "60% – 64% RH",
    capacityBags: 150000,
    availableBags: 34200,
    rentPerBagMonth: 30,
    rentPerQuintalMonth: 75,
    seasonRatePerBag: 145,
    facilities: ["ASTA Color Safe", "Moisture Meter", "E-NAM Pledge Loan", "Solar DG Backup"],
    phone: "0863-2245110",
    rating: 4.8,
    pledgeLoanAvailable: true,
  },
  {
    id: "guntur-ankireddypalem-02",
    name: "Amaravati Agri-Tech Cold Chambers",
    district: "Guntur",
    state: "Andhra Pradesh",
    corridor: "Ankireddypalem NH-16 Hub (7 km)",
    tempRange: "2°C – 3.5°C",
    humidityRange: "58% – 62% RH",
    capacityBags: 180000,
    availableBags: 41000,
    rentPerBagMonth: 32,
    rentPerQuintalMonth: 80,
    seasonRatePerBag: 150,
    facilities: ["Teja Export Grade", "24/7 Temp Alerts", "E-NAM Pledge Loan", "Grading & Cleaning"],
    phone: "0863-2298400",
    rating: 4.9,
    pledgeLoanAvailable: true,
  },
  {
    id: "guntur-perecherla-03",
    name: "Palnadu Kisan Co-op Cold Storage",
    district: "Guntur",
    state: "Andhra Pradesh",
    corridor: "Perecherla – Medikonduru Road (14 km)",
    tempRange: "2.5°C – 4.5°C",
    humidityRange: "60% – 65% RH",
    capacityBags: 110000,
    availableBags: 19500,
    rentPerBagMonth: 27,
    rentPerQuintalMonth: 68,
    seasonRatePerBag: 130,
    facilities: ["FPO Subsidized Rate", "Digital Weighing", "Aflatoxin Check"],
    phone: "0863-2271908",
    rating: 4.6,
    pledgeLoanAvailable: true,
  },
  {
    id: "khammam-wyra-04",
    name: "Telangana Mirchi Growers Cold Storage",
    district: "Khammam",
    state: "Telangana",
    corridor: "Wyra Road · Khammam Yard Corridor (3 km)",
    tempRange: "2°C – 4°C",
    humidityRange: "60% – 65% RH",
    capacityBags: 135000,
    availableBags: 27800,
    rentPerBagMonth: 29,
    rentPerQuintalMonth: 74,
    seasonRatePerBag: 140,
    facilities: ["Teja & 341 Specialist", "Solar Backup", "E-NAM Pledge Loan"],
    phone: "08742-235612",
    rating: 4.7,
    pledgeLoanAvailable: true,
  },
  {
    id: "warangal-enumamula-05",
    name: "Kakatiya Enumamula Agro Cold Chain",
    district: "Warangal",
    state: "Telangana",
    corridor: "Enumamula Market Yard Gate-2 (2 km)",
    tempRange: "2°C – 4°C",
    humidityRange: "59% – 63% RH",
    capacityBags: 140000,
    availableBags: 31000,
    rentPerBagMonth: 30,
    rentPerQuintalMonth: 75,
    seasonRatePerBag: 142,
    facilities: ["Direct Mandi Access", "Moisture Meter", "Pledge Loan", "24/7 CCTV"],
    phone: "0870-2458190",
    rating: 4.7,
    pledgeLoanAvailable: true,
  },
  {
    id: "byadgi-apmc-06",
    name: "Byadgi Spice ASTA Cold Vault",
    district: "Byadgi",
    state: "Karnataka",
    corridor: "Haveri – Byadgi APMC Spice Park (2.5 km)",
    tempRange: "1.5°C – 3.5°C",
    humidityRange: "58% – 62% RH",
    capacityBags: 160000,
    availableBags: 22400,
    rentPerBagMonth: 34,
    rentPerQuintalMonth: 85,
    seasonRatePerBag: 160,
    facilities: ["Oleoresin & Color Lock", "Stemless Sorting", "Export Fumigation"],
    phone: "08375-228450",
    rating: 4.9,
    pledgeLoanAvailable: true,
  },
  {
    id: "khargone-mp-07",
    name: "Nimar Bediya Mirchi Cold Hub",
    district: "Khargone",
    state: "Madhya Pradesh",
    corridor: "Bediya Chilli Mandi Road (1.5 km)",
    tempRange: "2°C – 4°C",
    humidityRange: "60% – 64% RH",
    capacityBags: 95000,
    availableBags: 18200,
    rentPerBagMonth: 28,
    rentPerQuintalMonth: 70,
    seasonRatePerBag: 135,
    facilities: ["Moisture Check", "Solar Backup", "Direct Trader Connect"],
    phone: "07282-233901",
    rating: 4.5,
    pledgeLoanAvailable: false,
  },
];

export const COLD_STORAGE_BEST_PRACTICES = [
  {
    title: "Dry Pods Below 10% Moisture",
    detail: "Sun-dry on clean tarpaulin/drying yard for 3–5 days until pods snap crisply. Storing >11% moisture risks mold and aflatoxin.",
  },
  {
    title: "Ideal Chamber Climate: 2°C–4°C & 60% RH",
    detail: "Prevents color fading (retains ASTA red value), stops insect multiplication, and preserves pungency for 8–12 months.",
  },
  {
    title: "Use Clean Gunny / Ventilated Bags",
    detail: "Pack ~38–40 kg per bag with wooden pallets underneath so cold air circulates evenly without floor condensation.",
  },
  {
    title: "Use Warehouse Receipt Pledge Loan",
    detail: "Get up to 70%–75% crop value loan from banks against your cold storage receipt instead of distress-selling during peak arrivals.",
  },
];

export function loadStoredLots(): StoredChilliLot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredChilliLot[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addStoredLot(
  lot: Omit<StoredChilliLot, "id" | "created_at">,
): StoredChilliLot[] {
  const current = loadStoredLots();
  const created: StoredChilliLot = {
    ...lot,
    id: `lot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    created_at: new Date().toISOString(),
  };
  const next = [created, ...current];
  if (typeof window !== "undefined") {
    window.localStorage.setItem(LOTS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("mirchi_lots_updated"));
  }
  return next;
}

export function removeStoredLot(id: string): StoredChilliLot[] {
  const next = loadStoredLots().filter((l) => l.id !== id);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(LOTS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("mirchi_lots_updated"));
  }
  return next;
}
