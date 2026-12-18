const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const DATA_DIR = path.join(__dirname, "..", "data");
const DB_PATH = path.join(DATA_DIR, "crm-db.json");

const DEFAULT_STAGES = [
  { id: "stage-primeiro-contato", name: "Primeiro contato", color: "#2563eb", order: 0 },
  { id: "stage-follow-up", name: "Follow-up", color: "#7c3aed", order: 1 },
  { id: "stage-respondeu", name: "Respondeu", color: "#0891b2", order: 2 },
  { id: "stage-reuniao", name: "Reunião", color: "#d97706", order: 3 },
  { id: "stage-proposta", name: "Proposta", color: "#ea580c", order: 4 },
  { id: "stage-fechado", name: "Fechado", color: "#16a34a", order: 5 },
  { id: "stage-perdido", name: "Perdido", color: "#64748b", order: 6 }
];

function createInitialDb() {
  return {
    version: 1,
    settings: {
      googlePlacesApiKey: "",
      defaultRegion: "São José dos Campos, SP",
      defaultRadiusKm: 5,
      agencyName: "Agência Guilherme Simara"
    },
    stages: DEFAULT_STAGES.map((s) => ({ ...s })),
    prospects: [],
    searches: []
  };
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadDb() {
  ensureDataDir();
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDb();
    saveDb(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed.stages || !Array.isArray(parsed.stages) || parsed.stages.length === 0) {
      parsed.stages = DEFAULT_STAGES.map((s) => ({ ...s }));
    }
    if (!Array.isArray(parsed.prospects)) parsed.prospects = [];
    if (!Array.isArray(parsed.searches)) parsed.searches = [];
    if (!parsed.settings) parsed.settings = createInitialDb().settings;
    parsed.stages.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    return parsed;
  } catch (err) {
    console.error("Erro ao ler banco de dados, recriando backup:", err.message);
    const backupPath = DB_PATH + ".corrompido." + Date.now();
    try {
      fs.copyFileSync(DB_PATH, backupPath);
    } catch (_) {}
    const fresh = createInitialDb();
    saveDb(fresh);
    return fresh;
  }
}

function saveDb(db) {
  ensureDataDir();
  const tmpPath = DB_PATH + ".tmp." + process.pid;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpPath, DB_PATH);
}

function uid(prefix = "id") {
  return prefix + "-" + crypto.randomBytes(6).toString("hex");
}

function computeGbpScore(p) {
  let score = 0;
  const reasons = [];

  if (!p.hasWebsite || p.websiteType === "none") {
    score += 32;
    reasons.push("Sem site próprio");
  } else if (p.websiteType === "social_or_linktree") {
    score += 24;
    reasons.push("Usa apenas rede social ou Linktree no lugar de site");
  }

  const gbp = p.gbp || {};
  if (!gbp.openingHours) {
    score += 14;
    reasons.push("Sem horários cadastrados");
  }
  if (!gbp.description) {
    score += 14;
    reasons.push("Sem descrição otimizada");
  }
  if (gbp.photoCount === null || gbp.photoCount === undefined) {
    score += 6;
  } else if (Number(gbp.photoCount) < 5) {
    score += 12;
    reasons.push("Poucas fotos no perfil");
  }
  if (gbp.reviewCount !== null && gbp.reviewCount !== undefined && Number(gbp.reviewCount) < 15) {
    score += 10;
    reasons.push("Poucas avaliações no Google");
  }
  if (gbp.rating !== null && gbp.rating !== undefined && Number(gbp.rating) < 4.4) {
    score += 8;
    reasons.push("Nota abaixo de 4,4 no Google");
  }

  const ig = p.instagram || {};
  if (ig.weakBio === "yes") {
    score += 12;
    reasons.push("Bio fraca no Instagram");
  }
  if (ig.consistentActivity === "no") {
    score += 10;
    reasons.push("Instagram sem consistência");
  }

  score = Math.min(100, Math.max(10, score));
  return { score, reasons };
}

function suggestOffers(p) {
  const offers = ["gmn_350"]; // Sempre elegível para otimização GMN Ask Maps R$350
  if (!p.hasWebsite || p.websiteType === "none") {
    offers.push("site");
  } else if (p.websiteType === "social_or_linktree") {
    offers.push("site", "biosite");
  }
  const ig = p.instagram || {};
  if (ig.weakBio === "yes" && !offers.includes("biosite")) {
    offers.push("biosite");
  }
  return offers;
}

function normalizeProspect(input) {
  const now = new Date().toISOString();
  const base = {
    id: input.id || uid("pr"),
    externalId: input.externalId || "",
    source: input.source || "openstreetmap",
    name: String(input.name || "Empresa sem nome").trim(),
    niche: String(input.niche || "").trim(),
    region: String(input.region || "").trim(),
    category: String(input.category || "").trim(),
    address: String(input.address || "").trim(),
    phone: String(input.phone || "").trim(),
    email: String(input.email || "").trim(),
    lat: input.lat ?? null,
    lon: input.lon ?? null,
    website: String(input.website || "").trim(),
    hasWebsite: Boolean(input.hasWebsite),
    websiteType: input.websiteType || (input.hasWebsite ? "website" : "none"), // "none" | "social_or_linktree" | "website"
    googleMapsUrl: String(input.googleMapsUrl || "").trim(),
    gbp: {
      rating: input.gbp?.rating ?? null,
      reviewCount: input.gbp?.reviewCount ?? null,
      categories: Array.isArray(input.gbp?.categories) ? input.gbp.categories : (input.category ? [input.category] : []),
      openingHours: String(input.gbp?.openingHours || "").trim(),
      photoCount: input.gbp?.photoCount ?? null,
      description: String(input.gbp?.description || "").trim(),
      dataOrigin: input.gbp?.dataOrigin || (input.source === "google_places" ? "google_places" : "osm_parcial")
    },
    instagram: {
      handle: String(input.instagram?.handle || "").trim(),
      url: String(input.instagram?.url || "").trim(),
      weakBio: input.instagram?.weakBio || "unknown", // "yes" | "no" | "unknown"
      consistentActivity: input.instagram?.consistentActivity || "unknown" // "yes" | "no" | "unknown"
    },
    status: input.status || "review", // "review" | "approved" | "rejected"
    stageId: input.stageId || null,
    rejectedReason: String(input.rejectedReason || "").trim(),
    offers: Array.isArray(input.offers) && input.offers.length > 0 ? input.offers : null,
    estimatedValue: input.estimatedValue ?? 350,
    nextFollowUpDate: String(input.nextFollowUpDate || "").trim(),
    notes: String(input.notes || "").trim(),
    history: Array.isArray(input.history) ? input.history : [],
    createdAt: input.createdAt || now,
    updatedAt: now
  };

  if (!base.googleMapsUrl) {
    const q = [base.name, base.address || base.region].filter(Boolean).join(" ");
    base.googleMapsUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
  }

  const { score, reasons } = computeGbpScore(base);
  base.opportunityScore = score;
  base.opportunityReasons = reasons;
  if (!base.offers) {
    base.offers = suggestOffers(base);
  }

  return base;
}

module.exports = {
  DB_PATH,
  DEFAULT_STAGES,
  loadDb,
  saveDb,
  uid,
  computeGbpScore,
  suggestOffers,
  normalizeProspect
};
