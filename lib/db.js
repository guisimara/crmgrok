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

const WEBSITE_STATUSES = ["unverified", "none", "social_or_linktree", "website"];
const SOCIAL_HINTS = ["instagram.com", "facebook.com", "fb.com", "linktr.ee", "linktree.com", "bio.link", "wa.me", "tiktok.com", "beacons.ai"];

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
    if (refreshStoredProspects(parsed)) {
      saveDb(parsed);
    }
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

function inferWebsiteStatusFromUrl(url) {
  const raw = String(url || "").trim().toLowerCase();
  if (!raw) return null;
  if (SOCIAL_HINTS.some((d) => raw.includes(d))) return "social_or_linktree";
  return "website";
}

function websiteStatusOf(p) {
  const status = p?.websiteStatus || p?.websiteType;
  if (WEBSITE_STATUSES.includes(status)) return status;
  if (p?.hasWebsite) return "website";
  return "unverified";
}

function applyWebsiteChoice(p, input = {}) {
  const url = input.website !== undefined ? String(input.website || "").trim() : String(p.website || "").trim();
  const requested = WEBSITE_STATUSES.includes(input.websiteStatus) ? input.websiteStatus : null;
  const fromUrl = inferWebsiteStatusFromUrl(url);

  if (requested === "none") {
    p.website = "";
    p.websiteStatus = "none";
  } else if (fromUrl) {
    p.website = url;
    p.websiteStatus = fromUrl;
  } else if (requested === "social_or_linktree") {
    p.website = "";
    p.websiteStatus = "social_or_linktree";
  } else if (requested === "unverified" || requested === "website") {
    p.website = "";
    p.websiteStatus = "unverified";
  } else if (p.websiteStatus === "none" || p.websiteStatus === "social_or_linktree") {
    p.website = "";
  } else {
    p.website = "";
    p.websiteStatus = "unverified";
  }

  p.websiteType = p.websiteStatus;
  p.hasWebsite = p.websiteStatus === "website";
  return p;
}

function applyGbpChoice(gbp, input = {}) {
  const next = { ...(gbp || {}) };

  if (input.rating !== undefined) {
    next.rating = input.rating === "" || input.rating === null ? null : Number(input.rating);
    if (Number.isNaN(next.rating)) next.rating = null;
  }
  if (input.reviewCount !== undefined) {
    next.reviewCount = input.reviewCount === "" || input.reviewCount === null ? null : Number(input.reviewCount);
    if (Number.isNaN(next.reviewCount)) next.reviewCount = null;
  }
  if (input.openingHours !== undefined) next.openingHours = String(input.openingHours || "").trim();
  if (input.description !== undefined) next.description = String(input.description || "").trim();
  if (Array.isArray(input.categories)) next.categories = input.categories;

  if (next.openingHours) next.hoursStatus = "present";
  else if (input.hoursStatus === "absent") next.hoursStatus = "absent";
  else if (input.hoursStatus === "unverified" || input.hoursStatus === "present") next.hoursStatus = "unverified";
  else if (!next.hoursStatus) next.hoursStatus = "unverified";

  if (next.description) next.descriptionStatus = "present";
  else if (input.descriptionStatus === "absent") next.descriptionStatus = "absent";
  else if (input.descriptionStatus === "unverified" || input.descriptionStatus === "present") next.descriptionStatus = "unverified";
  else if (!next.descriptionStatus) next.descriptionStatus = "unverified";

  if (input.photoStatus === "few") {
    next.photoStatus = "few";
    next.photoCountCapped = false;
    if (input.photoCount === "" || input.photoCount === null || input.photoCount === undefined) {
      next.photoCount = 0;
    } else {
      const n = Number(input.photoCount);
      next.photoCount = Number.isNaN(n) ? 0 : n;
      if (next.photoCount >= 5) next.photoStatus = "ok";
    }
  } else if (input.photoStatus === "unverified") {
    next.photoStatus = "unverified";
    next.photoCount = null;
    next.photoCountCapped = false;
  } else if (input.photoCount !== undefined) {
    if (input.photoCount === "" || input.photoCount === null) {
      next.photoStatus = "unverified";
      next.photoCount = null;
      next.photoCountCapped = false;
    } else {
      const n = Number(input.photoCount);
      next.photoCount = Number.isNaN(n) ? null : n;
      next.photoCountCapped = false;
      next.photoStatus = next.photoCount === null ? "unverified" : (next.photoCount < 5 ? "few" : "ok");
    }
  } else if (!next.photoStatus) {
    next.photoStatus = "unverified";
  }

  return next;
}

function isGoogleOrigin(p) {
  const origin = p?.gbp?.dataOrigin || "";
  return p?.source === "google_places" || origin === "google_places";
}

function migrateProspectVerification(p) {
  let strippedSiteOffer = false;
  const gbp = p.gbp && typeof p.gbp === "object" ? p.gbp : (p.gbp = {});
  const google = isGoogleOrigin(p);

  if (!p.websiteStatus) {
    const fromUrl = inferWebsiteStatusFromUrl(p.website);
    if (fromUrl) {
      p.websiteStatus = fromUrl;
    } else if (p.websiteType === "social_or_linktree") {
      p.websiteStatus = "social_or_linktree";
    } else if (p.websiteType === "none") {
      if (google || p.source === "manual") {
        p.websiteStatus = "none";
      } else {
        p.websiteStatus = "unverified";
        strippedSiteOffer = true;
      }
    } else {
      p.websiteStatus = "unverified";
    }
  }

  if (!WEBSITE_STATUSES.includes(p.websiteStatus)) p.websiteStatus = "unverified";
  p.websiteType = p.websiteStatus;
  p.hasWebsite = p.websiteStatus === "website";

  if (!gbp.hoursStatus) {
    gbp.hoursStatus = gbp.openingHours ? "present" : (google ? "absent" : "unverified");
  }
  if (!gbp.descriptionStatus) {
    gbp.descriptionStatus = gbp.description ? "present" : "unverified";
  }
  if (!gbp.photoStatus) {
    const n = gbp.photoCount;
    if (n === null || n === undefined || n === "" || Number(n) === 0) {
      gbp.photoStatus = "unverified";
      gbp.photoCount = n === 0 || n === "0" ? null : (n ?? null);
      if (gbp.photoCount === 0) gbp.photoCount = null;
    } else if (Number(n) < 5) {
      gbp.photoStatus = google && !gbp.photoCountCapped ? "few" : "unverified";
    } else {
      gbp.photoStatus = "ok";
    }
  }
  if (gbp.rating === "") gbp.rating = null;
  if (gbp.reviewCount === "") gbp.reviewCount = null;
  if (!p.instagram || typeof p.instagram !== "object") {
    p.instagram = { handle: "", url: "", weakBio: "unknown", consistentActivity: "unknown" };
  }
  return { strippedSiteOffer };
}

function computeGbpScore(p) {
  let score = 0;
  const reasons = [];
  const unverified = [];
  const gbp = p.gbp || {};
  const ig = p.instagram || {};

  const site = websiteStatusOf(p);
  if (site === "none") {
    score += 32;
    reasons.push("Sem site próprio");
  } else if (site === "social_or_linktree") {
    score += 24;
    reasons.push("Usa apenas rede social ou Linktree no lugar de site");
  } else if (site !== "website") {
    unverified.push("site");
  }

  if (gbp.hoursStatus === "absent") {
    score += 14;
    reasons.push("Sem horários cadastrados");
  } else if (gbp.hoursStatus !== "present") {
    unverified.push("horários");
  }

  if (gbp.descriptionStatus === "absent") {
    score += 14;
    reasons.push("Sem descrição otimizada");
  } else if (gbp.descriptionStatus !== "present") {
    unverified.push("descrição");
  }

  if (gbp.photoStatus === "few") {
    score += 12;
    reasons.push(Number(gbp.photoCount) === 0 ? "Sem fotos no perfil" : "Poucas fotos no perfil");
  } else if (gbp.photoStatus !== "ok") {
    unverified.push("fotos");
  }

  if (gbp.reviewCount === null || gbp.reviewCount === undefined || gbp.reviewCount === "") {
    unverified.push("avaliações");
  } else if (Number(gbp.reviewCount) < 15) {
    score += 10;
    reasons.push("Poucas avaliações no Google");
  }

  if (gbp.rating === null || gbp.rating === undefined || gbp.rating === "") {
    unverified.push("nota");
  } else if (Number(gbp.rating) < 4.4) {
    score += 8;
    reasons.push("Nota abaixo de 4,4 no Google");
  }

  if (ig.weakBio === "yes") {
    score += 12;
    reasons.push("Bio fraca no Instagram");
  } else if (ig.weakBio !== "no") {
    unverified.push("bio do Instagram");
  }

  if (ig.consistentActivity === "no") {
    score += 10;
    reasons.push("Instagram sem consistência");
  } else if (ig.consistentActivity !== "yes") {
    unverified.push("consistência do Instagram");
  }

  score = Math.min(100, Math.max(0, score));
  const core = ["site", "horários", "descrição", "fotos", "avaliações", "nota"];
  const coreMissing = unverified.filter((item) => core.includes(item)).length;
  const lowInformation = coreMissing >= 4 || (score === 0 && coreMissing > 0);

  return { score, reasons, unverified, lowInformation };
}

function suggestOffers(p) {
  const offers = ["gmn_350"];
  const site = websiteStatusOf(p);
  if (site === "none") {
    offers.push("site");
  } else if (site === "social_or_linktree") {
    offers.push("site", "biosite");
  }
  const ig = p.instagram || {};
  if (ig.weakBio === "yes" && !offers.includes("biosite")) {
    offers.push("biosite");
  }
  return offers;
}

function suggestOfferHints(p) {
  const hints = [];
  if (websiteStatusOf(p) === "unverified") {
    hints.push("Vale conferir se a empresa tem site próprio — a busca não confirmou a ausência.");
  }
  return hints;
}

function recalculateProspect(p) {
  migrateProspectVerification(p);
  const scored = computeGbpScore(p);
  p.opportunityScore = scored.score;
  p.opportunityReasons = scored.reasons;
  p.unverifiedItems = scored.unverified;
  p.lowInformation = scored.lowInformation;
  p.offerHints = suggestOfferHints(p);
  return p;
}

function prospectScoreSnapshot(p) {
  return JSON.stringify({
    websiteStatus: p.websiteStatus || null,
    websiteType: p.websiteType || null,
    hasWebsite: Boolean(p.hasWebsite),
    website: p.website || "",
    hoursStatus: p.gbp?.hoursStatus || null,
    descriptionStatus: p.gbp?.descriptionStatus || null,
    photoStatus: p.gbp?.photoStatus || null,
    photoCount: p.gbp?.photoCount ?? null,
    photoCountCapped: Boolean(p.gbp?.photoCountCapped),
    score: p.opportunityScore ?? null,
    reasons: p.opportunityReasons || [],
    unverified: p.unverifiedItems || [],
    low: Boolean(p.lowInformation),
    hints: p.offerHints || [],
    offers: p.offers || []
  });
}

function refreshStoredProspects(db) {
  if (!Array.isArray(db.prospects) || db.prospects.length === 0) return false;
  let changed = false;
  for (const p of db.prospects) {
    const before = prospectScoreSnapshot(p);
    const migrated = migrateProspectVerification(p);
    if (migrated.strippedSiteOffer && Array.isArray(p.offers)) {
      p.offers = p.offers.filter((code) => code !== "site");
    }
    const scored = computeGbpScore(p);
    p.opportunityScore = scored.score;
    p.opportunityReasons = scored.reasons;
    p.unverifiedItems = scored.unverified;
    p.lowInformation = scored.lowInformation;
    p.offerHints = suggestOfferHints(p);
    if (prospectScoreSnapshot(p) !== before) changed = true;
  }
  return changed;
}

function normalizeProspect(input) {
  const now = new Date().toISOString();
  const websiteStatus = (() => {
    const explicit = input.websiteStatus || input.websiteType;
    const fromUrl = inferWebsiteStatusFromUrl(input.website);
    if (explicit === "none" && !fromUrl) return "none";
    if (explicit === "social_or_linktree" && !fromUrl) return "social_or_linktree";
    if (fromUrl) return fromUrl;
    if (explicit === "unverified") return "unverified";
    if (explicit === "website") return "unverified";
    return "unverified";
  })();

  const gbpInput = input.gbp || {};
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
    website: websiteStatus === "website" || websiteStatus === "social_or_linktree"
      ? String(input.website || "").trim()
      : "",
    hasWebsite: websiteStatus === "website",
    websiteType: websiteStatus,
    websiteStatus,
    googleMapsUrl: String(input.googleMapsUrl || "").trim(),
    gbp: {
      rating: gbpInput.rating ?? null,
      reviewCount: gbpInput.reviewCount ?? null,
      categories: Array.isArray(gbpInput.categories) ? gbpInput.categories : (input.category ? [input.category] : []),
      openingHours: String(gbpInput.openingHours || "").trim(),
      hoursStatus: gbpInput.hoursStatus || (gbpInput.openingHours ? "present" : "unverified"),
      photoCount: gbpInput.photoCount ?? null,
      photoStatus: gbpInput.photoStatus || "unverified",
      photoCountCapped: Boolean(gbpInput.photoCountCapped),
      description: String(gbpInput.description || "").trim(),
      descriptionStatus: gbpInput.descriptionStatus || (gbpInput.description ? "present" : "unverified"),
      dataOrigin: gbpInput.dataOrigin || (input.source === "google_places" ? "google_places" : "osm_parcial")
    },
    instagram: {
      handle: String(input.instagram?.handle || "").trim(),
      url: String(input.instagram?.url || "").trim(),
      weakBio: input.instagram?.weakBio || "unknown",
      consistentActivity: input.instagram?.consistentActivity || "unknown"
    },
    status: input.status || "review",
    stageId: input.stageId || null,
    rejectedReason: String(input.rejectedReason || "").trim(),
    offers: Array.isArray(input.offers) && input.offers.length > 0 ? input.offers.slice() : null,
    estimatedValue: input.estimatedValue ?? 350,
    nextFollowUpDate: String(input.nextFollowUpDate || "").trim(),
    notes: String(input.notes || "").trim(),
    history: Array.isArray(input.history) ? input.history : [],
    createdAt: input.createdAt || now,
    updatedAt: now
  };

  if (base.gbp.hoursStatus === "present" && !base.gbp.openingHours) base.gbp.hoursStatus = "unverified";
  if (base.gbp.descriptionStatus === "present" && !base.gbp.description) base.gbp.descriptionStatus = "unverified";
  if (base.gbp.photoStatus === "ok" && (base.gbp.photoCount === null || Number(base.gbp.photoCount) < 5) && !base.gbp.photoCountCapped) {
    base.gbp.photoStatus = base.gbp.photoCount === null ? "unverified" : "few";
  }

  if (!base.googleMapsUrl) {
    const q = [base.name, base.address || base.region].filter(Boolean).join(" ");
    base.googleMapsUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
  }

  recalculateProspect(base);
  if (!base.offers) base.offers = suggestOffers(base);
  return base;
}

function websiteStatusLabel(status) {
  if (status === "none") return "sem site (confirmado)";
  if (status === "social_or_linktree") return "só rede social ou Linktree";
  if (status === "website") return "site próprio";
  return "não verificado";
}

function fieldStatusLabel(status, presentText) {
  if (status === "absent" || status === "few") return status === "few" ? "confirmado: poucas ou nenhuma" : "confirmado: ausente";
  if (status === "present" || status === "ok") return presentText || "informado";
  return "não verificado";
}

module.exports = {
  DB_PATH,
  DEFAULT_STAGES,
  loadDb,
  saveDb,
  uid,
  computeGbpScore,
  suggestOffers,
  suggestOfferHints,
  normalizeProspect,
  recalculateProspect,
  migrateProspectVerification,
  applyWebsiteChoice,
  applyGbpChoice,
  websiteStatusOf,
  websiteStatusLabel,
  fieldStatusLabel,
  refreshStoredProspects
};
