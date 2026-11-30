export const STORAGE_KEYS = {
  PREFS: "NavTools_Dashboard_Prefs_v26",
  LEGACY_PREFS: "NavTools_Dashboard_Prefs_v25",
  VESSEL: "NavTools_Global_Vessel_Profile",
  SHARED_BRIDGE: "NavTools_Shared_Bridge_State_v1",
  TZ_OFFSET: "NavTools_TZ_Offset",
  WATCH_MODE: "NavTools_Watch_Mode",
} as const;

export interface DashboardPrefs {
  pinnedIds: string[];
  recentIds: string[];
  compactGrid: boolean;
  last_updated: number;
}

export interface VesselProfile {
  vesselName: string;
  voyageNo: string;
  imo: string;
  last_updated?: number;
}

export type WatchMode = "day" | "night";

const DEFAULT_PREFS: DashboardPrefs = {
  pinnedIds: ["job_planner", "tz_planner", "eta_calc"],
  recentIds: [],
  compactGrid: false,
  last_updated: Date.now(),
};

const DEFAULT_VESSEL: VesselProfile = {
  vesselName: "",
  voyageNo: "",
  imo: "",
};

let coreChannel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined") return null;
  if (!coreChannel && "BroadcastChannel" in window) {
    coreChannel = new BroadcastChannel("navtools_core_bus");
  }
  return coreChannel;
}

export function broadcastCoreEvent(type: string, payload: unknown): void {
  const msg = { __navcore: true, type, payload, timestamp: Date.now() };
  try {
    getChannel()?.postMessage(msg);
  } catch {}
}

export function loadPrefs(): DashboardPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.PREFS) ||
      localStorage.getItem(STORAGE_KEYS.LEGACY_PREFS);
    if (!raw) return { ...DEFAULT_PREFS, last_updated: Date.now() };
    const parsed = JSON.parse(raw);
    return {
      pinnedIds: Array.isArray(parsed.pinnedIds)
        ? parsed.pinnedIds
        : DEFAULT_PREFS.pinnedIds,
      recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds : [],
      compactGrid: Boolean(parsed.compactGrid),
      last_updated: Number(parsed.last_updated) || Date.now(),
    };
  } catch {
    return { ...DEFAULT_PREFS, last_updated: Date.now() };
  }
}

export function savePrefs(prefs: DashboardPrefs): DashboardPrefs {
  const next: DashboardPrefs = { ...prefs, last_updated: Date.now() };
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEYS.PREFS, JSON.stringify(next));
    } catch {}
  }
  return next;
}

export function loadVesselProfile(): VesselProfile {
  if (typeof window === "undefined") return DEFAULT_VESSEL;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.VESSEL);
    if (!raw) return DEFAULT_VESSEL;
    const parsed = JSON.parse(raw);
    return {
      vesselName: String(parsed.vesselName || ""),
      voyageNo: String(parsed.voyageNo || ""),
      imo: String(parsed.imo || ""),
      last_updated: parsed.last_updated ? Number(parsed.last_updated) : undefined,
    };
  } catch {
    return DEFAULT_VESSEL;
  }
}

export function saveVesselProfile(
  profile: VesselProfile,
  forceOverwrite = true
): VesselProfile {
  const next: VesselProfile = {
    ...profile,
    last_updated: Date.now(),
  };
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEYS.VESSEL, JSON.stringify(next));
    } catch {}
    broadcastCoreEvent("VESSEL_UPDATED", { profile: next, forceOverwrite });
  }
  return next;
}

export function loadTzOffset(): number {
  if (typeof window === "undefined") return 0;
  const parsed = parseFloat(localStorage.getItem(STORAGE_KEYS.TZ_OFFSET) || "0");
  if (Number.isNaN(parsed)) return 0;
  return Math.max(-12, Math.min(14, parsed));
}

export function saveTzOffset(val: number): number {
  const clamped = Number.isNaN(val) ? 0 : Math.max(-12, Math.min(14, val));
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEYS.TZ_OFFSET, String(clamped));
    } catch {}
    broadcastCoreEvent("BRIDGE_STATE_UPDATED", { shipTz: clamped });
  }
  return clamped;
}

export function getWatchMode(): WatchMode {
  if (typeof window === "undefined") return "day";
  try {
    return localStorage.getItem(STORAGE_KEYS.WATCH_MODE) === "night"
      ? "night"
      : "day";
  } catch {
    return "day";
  }
}

export function applyWatchMode(mode: WatchMode): WatchMode {
  const normalized: WatchMode = mode === "night" ? "night" : "day";
  if (typeof document !== "undefined") {
    if (normalized === "night") {
      document.documentElement.setAttribute("data-watch-mode", "night");
    } else {
      document.documentElement.removeAttribute("data-watch-mode");
    }
    try {
      localStorage.setItem(STORAGE_KEYS.WATCH_MODE, normalized);
    } catch {}
    broadcastCoreEvent("WATCH_MODE_UPDATED", normalized);
  }
  return normalized;
}

export function formatUtcAndShipLmt(now: Date, tzOffsetHours: number) {
  const hU = String(now.getUTCHours()).padStart(2, "0");
  const mU = String(now.getUTCMinutes()).padStart(2, "0");
  const sU = String(now.getUTCSeconds()).padStart(2, "0");
  const utcStr = `${hU}:${mU}:${sU} Z`;

  const shipLocalDate = new Date(now.getTime() + tzOffsetHours * 3600000);
  const hL = String(shipLocalDate.getUTCHours()).padStart(2, "0");
  const mL = String(shipLocalDate.getUTCMinutes()).padStart(2, "0");

  const sign = tzOffsetHours >= 0 ? "+" : "-";
  const absOff = Math.abs(tzOffsetHours);
  const hrs = String(Math.floor(absOff)).padStart(2, "0");
  const mins = absOff % 1 !== 0 ? "30" : "00";
  const tzLabel = `UTC ${sign}${hrs}:${mins}`;

  return {
    utcStr,
    lmtTime: `${hL}:${mL}`,
    lmtFull: `${hL}:${mL} LMT (${tzLabel})`,
    tzLabel,
  };
}
