import { useEffect, useState } from "react";
import {
  Snowflake,
  MapPin,
  PhoneCall,
  Plus,
  Trash2,
  Thermometer,
  Droplets,
  ShieldCheck,
  Package,
  TrendingUp,
  Info,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import {
  COLD_STORAGE_DIRECTORY,
  COLD_STORAGE_BEST_PRACTICES,
  loadStoredLots,
  addStoredLot,
  removeStoredLot,
  type ColdStorageFacility,
  type StoredChilliLot,
} from "@/lib/coldStorages";
import { COMMON_VARIETIES } from "@/lib/crop";
import { cn } from "@/lib/utils";

const DISTRICTS = ["All", "Guntur", "Khammam", "Warangal", "Byadgi", "Khargone"] as const;

export function ColdStorageHub({ defaultDistrict = "All" }: { defaultDistrict?: string }) {
  const [selectedDistrict, setSelectedDistrict] = useState<string>(
    DISTRICTS.includes(defaultDistrict as (typeof DISTRICTS)[number]) ? defaultDistrict : "All",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [lots, setLots] = useState<StoredChilliLot[]>(() => loadStoredLots());
  const [bookingFacility, setBookingFacility] = useState<ColdStorageFacility | null>(null);

  // Booking form state
  const [variety, setVariety] = useState("Teja (S-17)");
  const [bags, setBags] = useState(50);
  const [quintals, setQuintals] = useState(20);
  const [moisturePct, setMoisturePct] = useState(9.5);
  const [entryPrice, setEntryPrice] = useState(18500);
  const [targetPrice, setTargetPrice] = useState(22000);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    const sync = () => setLots(loadStoredLots());
    window.addEventListener("mirchi_lots_updated", sync);
    return () => window.removeEventListener("mirchi_lots_updated", sync);
  }, []);

  const filteredStorages = COLD_STORAGE_DIRECTORY.filter((s) => {
    const matchDistrict = selectedDistrict === "All" || s.district === selectedDistrict;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.district.toLowerCase().includes(q) ||
      s.corridor.toLowerCase().includes(q) ||
      s.facilities.some((f) => f.toLowerCase().includes(q));
    return matchDistrict && matchQuery;
  });

  function openBooking(facility: ColdStorageFacility) {
    setBookingFacility(facility);
    setBags(50);
    setQuintals(20);
    setMoisturePct(9.5);
    setNotes("");
  }

  function submitLot(e: React.FormEvent) {
    e.preventDefault();
    if (!bookingFacility) return;
    if (moisturePct > 11.5) {
      toast.warning("Moisture above 11.5%! Sun-dry pods below 10% before sealing in cold storage.");
    }
    const updated = addStoredLot({
      storageId: bookingFacility.id,
      storageName: bookingFacility.name,
      variety,
      bags,
      quintals,
      moisturePct,
      storedDate: new Date().toISOString().slice(0, 10),
      rentPerQuintalMonth: bookingFacility.rentPerQuintalMonth,
      entryMandiPrice: entryPrice,
      targetSellPrice: targetPrice,
      notes: notes.trim() || undefined,
    });
    setLots(updated);
    setBookingFacility(null);
    toast.success(`Logged ${bags} bags (${quintals} Q) at ${bookingFacility.name}`);
  }

  const totalBagsStored = lots.reduce((sum, l) => sum + l.bags, 0);
  const totalQuintalsStored = lots.reduce((sum, l) => sum + l.quintals, 0);

  return (
    <div className="space-y-4">
      {/* Hero Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-sky-950 via-cyan-900 to-emerald-950 text-white p-5 shadow-md relative overflow-hidden">
        <div className="absolute -right-8 -top-8 size-32 bg-cyan-400/15 rounded-full blur-2xl" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-200 ring-1 ring-cyan-300/30">
              <Snowflake className="size-3" /> 2°C – 4°C · Offline Ready Directory
            </span>
            <h3 className="mt-2 text-xl font-bold leading-tight">Chilli Cold Storage & Lot Tracker</h3>
            <p className="mt-1 text-xs text-cyan-100/85 leading-relaxed">
              Preserve ASTA red color, avoid distress selling, and track stored quintals & pledge loan readiness.
            </p>
          </div>
          <div className="size-11 rounded-2xl bg-white/10 ring-1 ring-white/20 grid place-items-center shrink-0">
            <Snowflake className="size-6 text-cyan-300" />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-white/15 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-white/10 px-2 py-2">
            <p className="text-[10px] text-cyan-200 uppercase font-bold">Hubs</p>
            <p className="text-sm font-black">{COLD_STORAGE_DIRECTORY.length} Yards</p>
          </div>
          <div className="rounded-xl bg-white/10 px-2 py-2">
            <p className="text-[10px] text-cyan-200 uppercase font-bold">My Bags</p>
            <p className="text-sm font-black">{totalBagsStored} Bags</p>
          </div>
          <div className="rounded-xl bg-white/10 px-2 py-2">
            <p className="text-[10px] text-cyan-200 uppercase font-bold">Stored Qty</p>
            <p className="text-sm font-black">{totalQuintalsStored} Q</p>
          </div>
        </div>
      </section>

      {/* My Stored Crop Lots */}
      {lots.length > 0 && (
        <section className="rounded-3xl bg-white p-4 ring-1 ring-black/5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="size-4 text-emerald-700" />
              <h4 className="text-sm font-bold text-stone-900">My Stored Chilli Lots</h4>
            </div>
            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
              {lots.length} Active
            </span>
          </div>

          <div className="space-y-2.5">
            {lots.map((lot) => {
              const daysStored = Math.max(
                1,
                Math.floor((Date.now() - new Date(lot.storedDate).getTime()) / (1000 * 60 * 60 * 24)),
              );
              const months = Math.max(1, Math.ceil(daysStored / 30));
              const estRent = months * lot.rentPerQuintalMonth * lot.quintals;
              const gainPerQ = lot.targetSellPrice - lot.entryMandiPrice - months * lot.rentPerQuintalMonth;
              const estNetGain = gainPerQ * lot.quintals;

              return (
                <div
                  key={lot.id}
                  className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-stone-900">{lot.storageName}</p>
                      <p className="text-[11px] text-stone-600 font-medium">
                        {lot.variety} · {lot.bags} Bags ({lot.quintals} Q) · Moisture {lot.moisturePct}%
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLots(removeStoredLot(lot.id));
                        toast.success("Lot removed from tracker");
                      }}
                      className="size-7 rounded-lg bg-white border border-stone-200 grid place-items-center text-stone-500 hover:text-red-600 transition"
                      title="Remove lot"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] bg-white rounded-xl p-2 border border-black/5">
                    <div>
                      <span className="text-stone-400 block text-[9px] uppercase font-bold">Stored</span>
                      <span className="font-bold text-stone-800">{daysStored}d ({months}m)</span>
                    </div>
                    <div>
                      <span className="text-stone-400 block text-[9px] uppercase font-bold">Est. Rent</span>
                      <span className="font-bold text-amber-700">₹{estRent.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-stone-400 block text-[9px] uppercase font-bold">Target Net Gain</span>
                      <span className={cn("font-bold", estNetGain >= 0 ? "text-emerald-700" : "text-red-600")}>
                        {estNetGain >= 0 ? "+" : ""}₹{estNetGain.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Booking Form Modal-Card */}
      {bookingFacility && (
        <form
          onSubmit={submitLot}
          className="rounded-3xl bg-white p-4 ring-2 ring-cyan-600/30 shadow-lg space-y-3 animate-rise"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-700">Log Storage Lot (Offline Ready)</p>
              <h4 className="text-sm font-bold text-stone-900">{bookingFacility.name}</h4>
            </div>
            <button
              type="button"
              onClick={() => setBookingFacility(null)}
              className="text-xs font-bold text-stone-500 px-2.5 py-1 rounded-lg bg-stone-100"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-semibold text-stone-700 block mb-1">Chilli Variety</label>
              <select
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
                className="w-full rounded-xl border border-black/10 bg-earth-50 px-2.5 py-2 text-xs font-semibold"
              >
                {COMMON_VARIETIES.map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-stone-700 block mb-1">Pod Moisture (%)</label>
              <input
                type="number"
                step="0.5"
                min="5"
                max="20"
                value={moisturePct}
                onChange={(e) => setMoisturePct(Number(e.target.value))}
                className="w-full rounded-xl border border-black/10 bg-earth-50 px-2.5 py-2 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-stone-700 block mb-1">Bags (40kg avg)</label>
              <input
                type="number"
                min="1"
                value={bags}
                onChange={(e) => {
                  const b = Math.max(1, Number(e.target.value));
                  setBags(b);
                  setQuintals(Number((b * 0.4).toFixed(1)));
                }}
                className="w-full rounded-xl border border-black/10 bg-earth-50 px-2.5 py-2 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-stone-700 block mb-1">Total Weight (Q)</label>
              <input
                type="number"
                step="0.5"
                min="1"
                value={quintals}
                onChange={(e) => setQuintals(Math.max(1, Number(e.target.value)))}
                className="w-full rounded-xl border border-black/10 bg-earth-50 px-2.5 py-2 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-stone-700 block mb-1">Current Mandi ₹/Q</label>
              <input
                type="number"
                min="1000"
                step="100"
                value={entryPrice}
                onChange={(e) => setEntryPrice(Number(e.target.value))}
                className="w-full rounded-xl border border-black/10 bg-earth-50 px-2.5 py-2 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-stone-700 block mb-1">Target Sell ₹/Q</label>
              <input
                type="number"
                min="1000"
                step="100"
                value={targetPrice}
                onChange={(e) => setTargetPrice(Number(e.target.value))}
                className="w-full rounded-xl border border-black/10 bg-earth-50 px-2.5 py-2 text-xs font-semibold"
              />
            </div>
          </div>

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional chamber/receipt note (e.g. Chamber B-4, Pledge receipt #102)"
            className="w-full rounded-xl border border-black/10 bg-earth-50 px-3 py-2 text-xs"
          />

          <button
            type="submit"
            className="w-full rounded-2xl bg-cyan-800 hover:bg-cyan-900 text-white py-3 text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
          >
            <CheckCircle2 className="size-4" /> Save Lot to My Cold Storage Tracker
          </button>
        </form>
      )}

      {/* Search & District Filter */}
      <div className="space-y-2.5">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search cold storage by name, corridor, pledge loan…"
          className="w-full rounded-2xl bg-white ring-1 ring-black/10 px-4 py-2.5 text-xs font-medium text-stone-800 placeholder:text-stone-400 outline-none focus:ring-2 focus:ring-cyan-700"
        />

        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
          {DISTRICTS.map((dist) => (
            <button
              key={dist}
              type="button"
              onClick={() => setSelectedDistrict(dist)}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition",
                selectedDistrict === dist
                  ? "bg-cyan-900 text-white shadow-xs"
                  : "bg-white text-stone-600 ring-1 ring-black/5",
              )}
            >
              {dist}
            </button>
          ))}
        </div>
      </div>

      {/* Cold Storage Directory Cards */}
      <div className="space-y-3">
        {filteredStorages.map((cs) => {
          const occupancyPct = Math.round(((cs.capacityBags - cs.availableBags) / cs.capacityBags) * 100);
          return (
            <div
              key={cs.id}
              className="rounded-3xl bg-white p-4 ring-1 ring-black/5 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="text-sm font-bold text-stone-900">{cs.name}</h4>
                    {cs.pledgeLoanAvailable && (
                      <span className="text-[9px] font-extrabold uppercase bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-md">
                        Pledge Loan
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="size-3 text-cyan-700 shrink-0" />
                    <span>{cs.district}, {cs.state} · {cs.corridor}</span>
                  </p>
                </div>
                <span className="text-xs font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200 shrink-0">
                  ★ {cs.rating}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 bg-earth-50 rounded-2xl p-2.5 text-center text-[11px]">
                <div>
                  <span className="text-[9px] text-stone-400 uppercase font-bold flex items-center justify-center gap-0.5">
                    <Thermometer className="size-2.5" /> Temp
                  </span>
                  <span className="font-bold text-stone-900">{cs.tempRange}</span>
                </div>
                <div className="border-x border-black/5">
                  <span className="text-[9px] text-stone-400 uppercase font-bold flex items-center justify-center gap-0.5">
                    <Droplets className="size-2.5" /> Humidity
                  </span>
                  <span className="font-bold text-stone-900">{cs.humidityRange}</span>
                </div>
                <div>
                  <span className="text-[9px] text-stone-400 uppercase font-bold">Rent / Month</span>
                  <span className="font-bold text-cyan-800">₹{cs.rentPerQuintalMonth}/Q</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-stone-500 font-medium">
                    Available: <strong className="text-emerald-700">{cs.availableBags.toLocaleString()}</strong> / {cs.capacityBags.toLocaleString()} bags
                  </span>
                  <span className="text-[10px] font-bold text-stone-500">{occupancyPct}% Full</span>
                </div>
                <div className="h-1.5 rounded-full bg-stone-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-600 to-emerald-500"
                    style={{ width: `${occupancyPct}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {cs.facilities.map((fac) => (
                  <span
                    key={fac}
                    className="text-[10px] font-semibold bg-stone-100 text-stone-700 px-2 py-0.5 rounded-md"
                  >
                    {fac}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openBooking(cs)}
                  className="rounded-xl bg-cyan-900 hover:bg-cyan-950 text-white py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                >
                  <Plus className="size-3.5" /> Store / Log Lot
                </button>
                <a
                  href={`tel:${cs.phone}`}
                  className="rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 ring-1 ring-emerald-200 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                >
                  <PhoneCall className="size-3.5" /> {cs.phone}
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* Best Practices Guide */}
      <section className="rounded-3xl bg-amber-50/80 border border-amber-200/80 p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-amber-900">
          <ShieldCheck className="size-4 text-amber-700" />
          <h4 className="text-xs font-extrabold uppercase tracking-wider">Post-Harvest Cold Storage Checklist</h4>
        </div>
        <div className="space-y-2">
          {COLD_STORAGE_BEST_PRACTICES.map((tip) => (
            <div key={tip.title} className="bg-white/90 rounded-2xl p-3 border border-amber-200/60">
              <p className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                <Info className="size-3.5 text-amber-600 shrink-0" />
                {tip.title}
              </p>
              <p className="text-[11px] text-stone-600 mt-1 leading-relaxed">{tip.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
