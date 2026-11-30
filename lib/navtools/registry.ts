export type ToolCategory = "nav" | "cargo" | "admin";

export interface NavToolDef {
  id: string;
  url: string;
  title: string;
  cat: ToolCategory;
  desc: string;
  keywords: string;
  iconKey:
    | "route"
    | "clock"
    | "compass"
    | "wind"
    | "globe"
    | "sun"
    | "file-code"
    | "radar"
    | "radio"
    | "calculator"
    | "clipboard"
    | "waves"
    | "alert-triangle"
    | "file-text"
    | "award"
    | "wrench"
    | "camera"
    | "book-open"
    | "tag"
    | "folder-kanban"
    | "calendar";
}

export const TOOLS_REGISTRY: NavToolDef[] = [
  // --- 1. NAVIGATION (#4CC9F0) ---
  {
    id: "route_studio",
    url: "/tools/route-studio",
    title: "NavRoute Studio",
    cat: "nav",
    desc: "ECDIS & BVS route planner with chart plotter.",
    keywords: "passage plan waypoints gpx rtz furuno",
    iconKey: "route",
  },
  {
    id: "eta_calc",
    url: "/tools/eta-calc",
    title: "ETA Calculator",
    cat: "nav",
    desc: "Speed matrix, required speed & drift planner.",
    keywords: "distance knots voyage passage",
    iconKey: "clock",
  },
  {
    id: "compass_err",
    url: "/tools/compass",
    title: "Compass Error",
    cat: "nav",
    desc: "Celestial & terrestrial gyro/magnetic error log.",
    keywords: "azimuth amplitude sun star variation deviation",
    iconKey: "compass",
  },
  {
    id: "wind_roll",
    url: "/tools/wind-roll",
    title: "True Wind & Roll Check",
    cat: "nav",
    desc: "True/relative wind, Beaufort & IMO 1228 roll plot.",
    keywords:
      "anemometer apparent wind beaufort parametric synchronous rolling surf riding container",
    iconKey: "wind",
  },
  {
    id: "tz_planner",
    url: "/tools/tz-planner",
    title: "Time Zone Plan",
    cat: "nav",
    desc: "Ship clock advance/retard & IDL voyage schedule.",
    keywords: "international date line utc",
    iconKey: "globe",
  },
  {
    id: "sun_calc",
    url: "/tools/sun-calc",
    title: "Sun & Twilight",
    cat: "nav",
    desc: "Sunrise, sunset & civil/nautical twilight times.",
    keywords: "almanac meridian passage",
    iconKey: "sun",
  },
  {
    id: "furuno_parser",
    url: "/tools/furuno-parser",
    title: "Furuno Parser",
    cat: "nav",
    desc: "Convert NAVAREA warnings to Furuno ECDIS XML.",
    keywords: "fmd 3200 3300 user chart coordinates",
    iconKey: "file-code",
  },
  {
    id: "blind_sector",
    url: "/tools/blind-sector",
    title: "Radar Blind Sector",
    cat: "nav",
    desc: "Calculate & plot X-Band / S-Band blind sectors.",
    keywords: "mast obstruction shadow poster",
    iconKey: "radar",
  },
  {
    id: "adp6_report",
    url: "/tools/adp6-report",
    title: "Radio Report Label",
    cat: "nav",
    desc: "Generate printable GMDSS & radio report labels.",
    keywords: "label adp6 adp report gmdss",
    iconKey: "radio",
  },
  {
    id: "interpolator",
    url: "/tools/interpolator",
    title: "Nautical Calculator",
    cat: "nav",
    desc: "Linear & bilinear interpolation for ship tables.",
    keywords: "hydrostatic sounding sight reduction calculator",
    iconKey: "calculator",
  },

  // --- 2. CARGO & DECK (#F5B942) ---
  {
    id: "coff_checklist",
    url: "/tools/coff-checklist",
    title: "Chief Officer's Hub",
    cat: "cargo",
    desc: "C/O routine, port operations & deck jobs tracker.",
    keywords: "chief officer checklist port arrival departure jobs routine",
    iconKey: "clipboard",
  },
  {
    id: "ballast_mgr",
    url: "/tools/ballast-manager",
    title: "Ballast Manager",
    cat: "cargo",
    desc: "Plan ballast operations, exchange & BWRB logs.",
    keywords: "bwms desmi tanks stability d2",
    iconKey: "waves",
  },
  {
    id: "imdg_calc",
    url: "/tools/imdg-calc",
    title: "IMDG Cargo Gen",
    cat: "cargo",
    desc: "Parse PDF DG manifests & filter on-board units.",
    keywords: "dangerous goods hazmat un class",
    iconKey: "alert-triangle",
  },
  {
    id: "report_gen",
    url: "/tools/reportgen",
    title: "Departure Report",
    cat: "cargo",
    desc: "Generate departure status & out-of-bounds logs.",
    keywords: "teu containers draft fuel rob",
    iconKey: "file-text",
  },

  // --- 3. ADMIN & COMPLIANCE (#B18CFF) ---
  {
    id: "cert_tracker",
    url: "/tools/cert-tracker",
    title: "Certificates Tracker",
    cat: "admin",
    desc: "Track vessel certificates & survey expiry dates.",
    keywords: "audit inspection expiry safety",
    iconKey: "award",
  },
  {
    id: "job_planner",
    url: "/tools/job-planner",
    title: "Job Planner",
    cat: "admin",
    desc: "Deck maintenance Kanban board & daily work sheet.",
    keywords: "pms work order painting welding",
    iconKey: "wrench",
  },
  {
    id: "photo_report",
    url: "/tools/photo-report",
    title: "Photo Report",
    cat: "admin",
    desc: "Create PDF photo maintenance & damage reports.",
    keywords: "pictures defect stevedore",
    iconKey: "camera",
  },
  {
    id: "compliance_hub",
    url: "/tools/compliance-hub",
    title: "Fleet Compliance Hub",
    cat: "admin",
    desc: "FMSCM manuals, circulars & compliance search.",
    keywords: "pdf fmscm circular sertica manual search",
    iconKey: "book-open",
  },
  {
    id: "labels_gen",
    url: "/tools/labels",
    title: "Labels Generator",
    cat: "admin",
    desc: "Custom equipment stickers & safety sign labels.",
    keywords: "qr barcode print",
    iconKey: "tag",
  },
  {
    id: "binder_dividers",
    url: "/tools/index-tabs",
    title: "Binder Dividers",
    cat: "admin",
    desc: "Printable A4 index tabs & folder spine labels.",
    keywords: "filing organization",
    iconKey: "folder-kanban",
  },
  {
    id: "month_cal",
    url: "/tools/calendar",
    title: "Calendar",
    cat: "admin",
    desc: "Printable monthly & yearly shipboard calendars.",
    keywords: "dates agenda calendar",
    iconKey: "calendar",
  },
];

export const CATEGORY_COLORS: Record<ToolCategory, string> = {
  nav: "var(--cat-nav)",
  cargo: "var(--cat-cargo)",
  admin: "var(--cat-admin)",
};
