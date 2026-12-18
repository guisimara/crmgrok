const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://z.overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter"
];

const USER_AGENT = "ProspeQUIAO-CRM/1.0 (local-crm-prospecting)";

const NICHE_OSM_MAP = [
  { keywords: ["dentista", "odonto", "odontologia", "clínica odontológica", "clinica odontologica"], tags: [{ key: "amenity", val: "dentist" }, { key: "healthcare", val: "dentist" }], label: "Dentista / Odontologia" },
  { keywords: ["clínica", "clinica", "médico", "medico", "saúde", "saude", "fisioterapia", "psicólogo", "psicologo"], tags: [{ key: "amenity", val: "clinic" }, { key: "amenity", val: "doctors" }, { key: "healthcare", val: "clinic" }, { key: "healthcare", val: "doctor" }, { key: "healthcare", val: "physiotherapist" }], label: "Clínica / Saúde" },
  { keywords: ["restaurante", "restaurantes", "comida", "almoço", "jantar", "churrascaria"], tags: [{ key: "amenity", val: "restaurant" }], label: "Restaurante" },
  { keywords: ["pizzaria", "pizza", "hamburgueria", "hamburguer", "lanchonete", "lanche", "fast food"], tags: [{ key: "amenity", val: "fast_food" }, { key: "amenity", val: "restaurant" }], label: "Alimentação / Lanchonete" },
  { keywords: ["café", "cafe", "cafeteria", "padaria", "confeitaria", "doceria", "açaí", "acai"], tags: [{ key: "amenity", val: "cafe" }, { key: "shop", val: "bakery" }, { key: "shop", val: "pastry" }, { key: "shop", val: "confectionery" }], label: "Cafeteria / Padaria" },
  { keywords: ["bar", "bares", "pub", "cervejaria", "adega"], tags: [{ key: "amenity", val: "bar" }, { key: "amenity", val: "pub" }], label: "Bar / Pub" },
  { keywords: ["barbearia", "barbeiro", "salão", "salao", "cabeleireiro", "beleza", "estética", "estetica", "manicure", "unha", "sobrancelha"], tags: [{ key: "shop", val: "hairdresser" }, { key: "shop", val: "beauty" }, { key: "shop", val: "massage" }], label: "Salão / Barbearia / Estética" },
  { keywords: ["academia", "fitness", "pilates", "crossfit", "musculação", "musculacao", "esporte"], tags: [{ key: "leisure", val: "fitness_centre" }, { key: "leisure", val: "sports_centre" }], label: "Academia / Fitness" },
  { keywords: ["pet", "petshop", "pet shop", "veterinário", "veterinario", "veterinária", "veterinaria", "banho e tosa"], tags: [{ key: "shop", val: "pet" }, { key: "amenity", val: "veterinary" }], label: "Pet Shop / Veterinária" },
  { keywords: ["advocacia", "advogado", "escritório", "escritorio", "contabilidade", "contador", "imobiliária", "imobiliaria", "corretor"], tags: [{ key: "office", val: "lawyer" }, { key: "office", val: "accountant" }, { key: "office", val: "estate_agent" }, { key: "office", val: "company" }], label: "Escritório / Serviços" },
  { keywords: ["oficina", "mecânica", "mecanica", "auto elétrica", "auto eletrica", "funilaria", "pneu", "borracharia", "lava rápido", "lava rapido", "carro", "auto"], tags: [{ key: "shop", val: "car_repair" }, { key: "shop", val: "car_parts" }, { key: "shop", val: "tyres" }, { key: "amenity", val: "car_wash" }], label: "Automotivo / Oficina" },
  { keywords: ["loja", "roupa", "roupas", "moda", "calçados", "calcados", "boutique", "ótica", "otica"], tags: [{ key: "shop", val: "clothes" }, { key: "shop", val: "shoes" }, { key: "shop", val: "optician" }, { key: "shop", val: "jewelry" }], label: "Varejo / Moda" },
  { keywords: ["farmácia", "farmacia", "drogaria", "suplemento"], tags: [{ key: "amenity", val: "pharmacy" }], label: "Farmácia / Drogaria" },
  { keywords: ["mercado", "supermercado", "hortifruti", "açougue", "acougue", "empório", "emporio"], tags: [{ key: "shop", val: "supermarket" }, { key: "shop", val: "convenience" }, { key: "shop", val: "greengrocer" }, { key: "shop", val: "butcher" }], label: "Mercado / Empório" },
  { keywords: ["hotel", "pousada", "hospedagem"], tags: [{ key: "tourism", val: "hotel" }, { key: "tourism", val: "guest_house" }, { key: "tourism", val: "hostel" }], label: "Hotelaria / Pousada" },
  { keywords: ["escola", "curso", "idiomas", "inglês", "ingles", "autoescola"], tags: [{ key: "amenity", val: "language_school" }, { key: "amenity", val: "driving_school" }, { key: "amenity", val: "music_school" }, { key: "amenity", val: "prep_school" }], label: "Cursos / Educação" },
  { keywords: ["construção", "construcao", "móveis", "moveis", "decoração", "decoracao", "ferragem", "tintas"], tags: [{ key: "shop", val: "hardware" }, { key: "shop", val: "furniture" }, { key: "shop", val: "doityourself" }, { key: "shop", val: "interior_decoration" }], label: "Casa / Construção / Móveis" }
];

const SOCIAL_OR_BIO_DOMAINS = [
  "instagram.com",
  "facebook.com",
  "fb.com",
  "linktr.ee",
  "linktree.com",
  "bio.link",
  "beacons.ai",
  "taplink.cc",
  "campsite.bio",
  "wa.me",
  "api.whatsapp.com",
  "bit.ly",
  "tiktok.com"
];

function classifyWebsite(rawUrl, options = {}) {
  const missingMeans = options.missingMeans === "unverified" ? "unverified" : "none";
  const url = String(rawUrl || "").trim();
  if (!url) {
    return {
      hasWebsite: false,
      websiteType: missingMeans,
      websiteStatus: missingMeans,
      cleanUrl: "",
      extractedInstagram: ""
    };
  }
  const normalized = /^https?:\/\//i.test(url) ? url : "https://" + url;
  let host = "";
  try {
    host = new URL(normalized).hostname.toLowerCase().replace(/^www\./, "");
  } catch (_) {
    return { hasWebsite: true, websiteType: "website", websiteStatus: "website", cleanUrl: normalized, extractedInstagram: "" };
  }

  let extractedInstagram = "";
  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    extractedInstagram = normalized;
  }

  const isSocialOrLinktree = SOCIAL_OR_BIO_DOMAINS.some((d) => host === d || host.endsWith("." + d));
  const websiteType = isSocialOrLinktree ? "social_or_linktree" : "website";
  return {
    hasWebsite: !isSocialOrLinktree,
    websiteType,
    websiteStatus: websiteType,
    cleanUrl: normalized,
    extractedInstagram
  };
}

function extractInstagramHandle(rawIg, fallbackUrl) {
  const raw = String(rawIg || fallbackUrl || "").trim();
  if (!raw) return { handle: "", url: "" };
  if (raw.startsWith("@")) {
    const clean = raw.slice(1).split(/[\s/?]/)[0];
    return { handle: "@" + clean, url: "https://www.instagram.com/" + clean + "/" };
  }
  if (/instagram\.com/i.test(raw)) {
    const normalized = /^https?:\/\//i.test(raw) ? raw : "https://" + raw;
    try {
      const parts = new URL(normalized).pathname.split("/").filter(Boolean);
      const handle = parts[0] && !["p", "reel", "explore", "stories"].includes(parts[0]) ? "@" + parts[0] : "";
      return { handle, url: normalized };
    } catch (_) {
      return { handle: "", url: normalized };
    }
  }
  if (/^[a-zA-Z0-9._]{2,30}$/.test(raw)) {
    return { handle: "@" + raw, url: "https://www.instagram.com/" + raw + "/" };
  }
  return { handle: raw, url: "" };
}

function formatOsmAddress(tags) {
  const parts = [];
  if (tags["addr:street"]) {
    parts.push(tags["addr:street"] + (tags["addr:housenumber"] ? ", " + tags["addr:housenumber"] : ""));
  }
  if (tags["addr:suburb"] || tags["addr:neighbourhood"]) {
    parts.push(tags["addr:suburb"] || tags["addr:neighbourhood"]);
  }
  if (tags["addr:city"]) {
    parts.push(tags["addr:city"]);
  }
  return parts.join(" - ");
}

function translateOsmCategory(tags) {
  const raw = tags.amenity || tags.shop || tags.office || tags.healthcare || tags.leisure || tags.tourism || "negócio local";
  const map = {
    dentist: "Dentista",
    clinic: "Clínica",
    doctors: "Consultório Médico",
    doctor: "Médico",
    physiotherapist: "Fisioterapia",
    restaurant: "Restaurante",
    fast_food: "Lanchonete / Fast Food",
    cafe: "Cafeteria",
    bakery: "Padaria",
    pastry: "Confeitaria",
    confectionery: "Doceria",
    bar: "Bar",
    pub: "Pub",
    hairdresser: "Salão / Barbearia",
    beauty: "Estética / Beleza",
    massage: "Estética / Massagem",
    fitness_centre: "Academia",
    sports_centre: "Centro Esportivo",
    pet: "Pet Shop",
    veterinary: "Clínica Veterinária",
    lawyer: "Advocacia",
    accountant: "Contabilidade",
    estate_agent: "Imobiliária",
    company: "Empresa / Escritório",
    car_repair: "Oficina Mecânica",
    car_parts: "Autopeças",
    tyres: "Borracharia / Pneus",
    car_wash: "Lava Rápido",
    clothes: "Loja de Roupas",
    shoes: "Loja de Calçados",
    optician: "Ótica",
    jewelry: "Joalheria",
    pharmacy: "Farmácia",
    supermarket: "Supermercado",
    convenience: "Conveniência",
    greengrocer: "Hortifruti",
    butcher: "Açougue",
    hotel: "Hotel",
    guest_house: "Pousada",
    hardware: "Material de Construção",
    furniture: "Loja de Móveis"
  };
  const base = map[raw] || raw.replace(/_/g, " ");
  if (tags.cuisine) {
    return base + " (" + tags.cuisine.replace(/;/g, ", ").replace(/_/g, " ") + ")";
  }
  return base;
}

function matchNicheTags(niche) {
  const clean = String(niche || "").trim().toLowerCase();
  if (!clean) return null;
  for (const entry of NICHE_OSM_MAP) {
    if (entry.keywords.some((kw) => clean.includes(kw) || kw.includes(clean))) {
      return entry;
    }
  }
  return null;
}

const NOMINATIM_MAX_LIMIT = 40;
const OVERPASS_MAX_RESULTS = 100;
const GOOGLE_PAGE_SIZE = 20;
const GOOGLE_MAX_PAGES = 3;
const GOOGLE_PHOTO_MAX = 10;
const REGION_CATEGORY_QUERIES = [
  "restaurante",
  "padaria",
  "farmácia",
  "supermercado",
  "salão de beleza",
  "oficina",
  "clínica",
  "academia",
  "loja",
  "dentista"
];

let lastNominatimAt = 0;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 18000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const external = options.signal;
  if (external) {
    if (external.aborted) controller.abort();
    else external.addEventListener("abort", () => controller.abort(), { once: true });
  }
  const rest = { ...options };
  delete rest.signal;
  try {
    return await fetch(url, { ...rest, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function nominatimPause() {
  const wait = 1100 - (Date.now() - lastNominatimAt);
  if (wait > 0) await sleep(wait);
  lastNominatimAt = Date.now();
}

function chooseGeocodeHit(items) {
  const ranked = items.map((item) => {
    const kind = String(item.addresstype || item.type || "").toLowerCase();
    let bias = 0;
    if (["city", "town", "village", "suburb", "neighbourhood", "quarter", "hamlet"].includes(kind)) bias += 2;
    else if (kind === "municipality") bias += 0.4;
    else if (kind === "administrative" || kind === "boundary") bias += 0.2;
    const bb = Array.isArray(item.boundingbox) ? item.boundingbox.map(Number) : null;
    let area = Number.POSITIVE_INFINITY;
    if (bb && bb.length === 4 && bb.every((n) => Number.isFinite(n))) {
      const [south, north, west, east] = bb;
      area = Math.abs(north - south) * Math.abs(east - west);
    }
    return { item, bias, area, importance: Number(item.importance || 0) };
  });
  ranked.sort((a, b) => {
    if (b.bias !== a.bias) return b.bias - a.bias;
    if (a.area !== b.area) return a.area - b.area;
    return b.importance - a.importance;
  });
  return ranked[0].item;
}

async function geocodeRegion(region) {
  await nominatimPause();
  const url = "https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=br&q=" + encodeURIComponent(region);
  const res = await fetchWithTimeout(url, {
    headers: { "User-Agent": USER_AGENT, "Accept-Language": "pt-BR,pt;q=0.9" }
  }, 15000);
  if (!res.ok) {
    throw new Error("Não foi possível geocodificar a região (HTTP " + res.status + ").");
  }
  const data = await res.json();
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("Região não encontrada no OpenStreetMap. Tente informar cidade e estado, ex.: São José dos Campos, SP.");
  }
  const item = chooseGeocodeHit(data);
  return {
    displayName: item.display_name,
    lat: parseFloat(item.lat),
    lon: parseFloat(item.lon),
    osmType: item.osm_type || "",
    osmId: item.osm_id ? Number(item.osm_id) : null,
    boundingbox: item.boundingbox ? item.boundingbox.map(Number) : null,
    addresstype: item.addresstype || item.type || ""
  };
}

function viewboxForRadius(geo, radiusKm) {
  const lat = Number(geo.lat);
  const lon = Number(geo.lon);
  const km = Math.min(20, Math.max(1, Number(radiusKm) || 5));
  const dLat = km / 111.32;
  const cos = Math.cos((lat * Math.PI) / 180) || 1;
  const dLon = km / (111.32 * cos);
  return [
    (lon - dLon).toFixed(5),
    (lat + dLat).toFixed(5),
    (lon + dLon).toFixed(5),
    (lat - dLat).toFixed(5)
  ].join(",");
}

function buildOverpassQuery(geo, radiusMeters, niche, limit = OVERPASS_MAX_RESULTS) {
  const matched = matchNicheTags(niche);
  const filter = `(around:${radiusMeters},${geo.lat},${geo.lon})`;
  const blocks = [];

  if (matched) {
    for (const t of matched.tags) {
      blocks.push(`node${filter}["${t.key}"="${t.val}"]["name"];`);
      blocks.push(`way${filter}["${t.key}"="${t.val}"]["name"];`);
    }
  } else if (niche && niche.trim()) {
    const escaped = niche.trim().replace(/["\\]/g, "");
    blocks.push(`node${filter}["name"~"${escaped}",i];`);
    blocks.push(`way${filter}["name"~"${escaped}",i];`);
    blocks.push(`node${filter}["shop"]["name"~"${escaped}",i];`);
    blocks.push(`node${filter}["amenity"]["name"~"${escaped}",i];`);
  } else {
    blocks.push(`node${filter}["shop"]["name"];`);
    blocks.push(`way${filter}["shop"]["name"];`);
    blocks.push(`node${filter}["amenity"~"^(restaurant|cafe|fast_food|bar|dentist|clinic|doctors|pharmacy|veterinary|car_wash)$"]["name"];`);
    blocks.push(`way${filter}["amenity"~"^(restaurant|cafe|fast_food|bar|dentist|clinic|doctors|pharmacy|veterinary|car_wash)$"]["name"];`);
    blocks.push(`node${filter}["office"~"^(lawyer|accountant|estate_agent|company)$"]["name"];`);
    blocks.push(`way${filter}["office"~"^(lawyer|accountant|estate_agent|company)$"]["name"];`);
    blocks.push(`node${filter}["leisure"="fitness_centre"]["name"];`);
    blocks.push(`way${filter}["leisure"="fitness_centre"]["name"];`);
  }

  const capped = Math.min(OVERPASS_MAX_RESULTS, Math.max(1, Number(limit) || OVERPASS_MAX_RESULTS));
  return `[out:json][timeout:12];(${blocks.join("")});out center ${capped};`;
}

function overpassResponseUsable(json) {
  if (!json || !Array.isArray(json.elements) || json.elements.length === 0) return false;
  return true;
}

async function queryOverpass(query) {
  const timeoutMs = 7000;
  const controllers = OVERPASS_ENDPOINTS.map(() => new AbortController());
  const attempts = OVERPASS_ENDPOINTS.map((endpoint, index) => (async () => {
    const body = new URLSearchParams({ data: query });
    const res = await fetchWithTimeout(endpoint, {
      method: "POST",
      headers: {
        "User-Agent": USER_AGENT,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: body.toString(),
      signal: controllers[index].signal
    }, timeoutMs);
    if (!res.ok) throw new Error(endpoint + " retornou HTTP " + res.status);
    const text = await res.text();
    if (!text.trim().startsWith("{")) throw new Error(endpoint + " retornou resposta não-JSON");
    const json = JSON.parse(text);
    if (!overpassResponseUsable(json)) throw new Error(endpoint + " não retornou estabelecimentos");
    return { elements: json.elements, endpoint };
  })());

  try {
    const winner = await Promise.any(attempts);
    controllers.forEach((controller) => controller.abort());
    return winner;
  } catch (err) {
    controllers.forEach((controller) => controller.abort());
    const message = err instanceof AggregateError
      ? err.errors.map((item) => item.message).filter(Boolean).join("; ")
      : (err.message || "Todos os servidores Overpass falharam.");
    throw new Error(message || "Todos os servidores Overpass falharam.");
  }
}

function dedupeResults(items) {
  const seen = new Set();
  const results = [];
  for (const item of items) {
    const idKey = item.externalId || "";
    const placeKey = String(item.name || "").toLowerCase() + "|" + Number(item.lat || 0).toFixed(3) + "|" + Number(item.lon || 0).toFixed(3);
    if ((idKey && seen.has(idKey)) || seen.has(placeKey)) continue;
    if (idKey) seen.add(idKey);
    seen.add(placeKey);
    results.push(item);
  }
  return results;
}

async function fallbackNominatimSearch(geo, niche, region, limit = NOMINATIM_MAX_LIMIT, radiusKm = 5) {
  const capped = Math.min(NOMINATIM_MAX_LIMIT, Math.max(1, Number(limit) || NOMINATIM_MAX_LIMIT));
  const viewbox = viewboxForRadius(geo, radiusKm);
  const q = String(niche || "").trim();
  if (!q) return { items: [], hitLimit: false };
  await nominatimPause();
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&addressdetails=1&bounded=1&countrycodes=br&viewbox=${viewbox}&limit=${capped}&q=${encodeURIComponent(q)}`;
  const res = await fetchWithTimeout(url, {
    headers: { "User-Agent": USER_AGENT, "Accept-Language": "pt-BR,pt;q=0.9" }
  }, 15000);
  if (!res.ok) return { items: [], hitLimit: false };
  const rows = await res.json();
  const list = Array.isArray(rows) ? rows : [];
  const items = list.filter((r) => r.name).map((r) => {
    const ext = r.extratags || {};
    const siteInfo = classifyWebsite(ext.website || ext["contact:website"] || ext.url || "", { missingMeans: "unverified" });
    const igInfo = extractInstagramHandle(ext["contact:instagram"] || ext.instagram || "", siteInfo.extractedInstagram);
    const address = [r.address?.road, r.address?.house_number, r.address?.suburb, r.address?.city].filter(Boolean).join(", ");
    return {
      externalId: "osm-" + r.osm_type + "-" + r.osm_id,
      source: "openstreetmap",
      name: r.name,
      niche: niche || "",
      region,
      category: translateOsmCategory({ [r.category]: r.type, cuisine: ext.cuisine }),
      address: address || r.display_name || region,
      phone: ext.phone || ext["contact:phone"] || ext["contact:whatsapp"] || "",
      email: ext.email || ext["contact:email"] || "",
      lat: parseFloat(r.lat),
      lon: parseFloat(r.lon),
      website: siteInfo.cleanUrl,
      hasWebsite: siteInfo.hasWebsite,
      websiteType: siteInfo.websiteStatus,
      websiteStatus: siteInfo.websiteStatus,
      gbp: {
        rating: null,
        reviewCount: null,
        categories: [translateOsmCategory({ [r.category]: r.type })],
        openingHours: ext.opening_hours || "",
        hoursStatus: ext.opening_hours ? "present" : "unverified",
        photoCount: null,
        photoStatus: "unverified",
        photoCountCapped: false,
        description: ext.description || "",
        descriptionStatus: ext.description ? "present" : "unverified",
        dataOrigin: "osm_parcial"
      },
      instagram: {
        handle: igInfo.handle,
        url: igInfo.url,
        weakBio: "unknown",
        consistentActivity: "unknown"
      }
    };
  });
  return { items, hitLimit: list.length >= capped };
}

function mapOverpassElement(el, { niche, region }) {
  const tags = el.tags || {};
  const name = String(tags.name || "").trim();
  if (!name) return null;
  const rawWebsite = tags.website || tags["contact:website"] || tags.url || "";
  const siteInfo = classifyWebsite(rawWebsite, { missingMeans: "unverified" });
  const igInfo = extractInstagramHandle(
    tags["contact:instagram"] || tags.instagram || "",
    siteInfo.extractedInstagram
  );
  const category = translateOsmCategory(tags);
  const description = tags.description || tags["description:pt"] || "";
  const openingHours = tags.opening_hours || "";
  return {
    externalId: "osm-" + el.type + "-" + el.id,
    source: "openstreetmap",
    name,
    niche: niche || "",
    region,
    category,
    address: formatOsmAddress(tags) || region,
    phone: tags.phone || tags["contact:phone"] || tags["contact:whatsapp"] || tags["contact:mobile"] || "",
    email: tags.email || tags["contact:email"] || "",
    lat: el.lat ?? el.center?.lat ?? null,
    lon: el.lon ?? el.center?.lon ?? null,
    website: siteInfo.cleanUrl,
    hasWebsite: siteInfo.hasWebsite,
    websiteType: siteInfo.websiteStatus,
    websiteStatus: siteInfo.websiteStatus,
    gbp: {
      rating: null,
      reviewCount: null,
      categories: [category],
      openingHours,
      hoursStatus: openingHours ? "present" : "unverified",
      photoCount: null,
      photoStatus: "unverified",
      photoCountCapped: false,
      description,
      descriptionStatus: description ? "present" : "unverified",
      dataOrigin: "osm_parcial"
    },
    instagram: {
      handle: igInfo.handle,
      url: igInfo.url,
      weakBio: "unknown",
      consistentActivity: "unknown"
    }
  };
}

async function fallbackByCategories(geo, region, radiusKm) {
  const collected = [];
  let limitReached = false;
  for (const term of REGION_CATEGORY_QUERIES) {
    const page = await fallbackNominatimSearch(geo, term, region, NOMINATIM_MAX_LIMIT, radiusKm);
    if (page.hitLimit) limitReached = true;
    collected.push(...page.items);
  }
  return { results: dedupeResults(collected), limitReached };
}

async function searchOpenStreetMap({ region, niche, radiusKm = 5, limit = OVERPASS_MAX_RESULTS }) {
  const geo = await geocodeRegion(region);
  const radiusMeters = Math.min(20000, Math.max(1000, Math.round(Number(radiusKm || 5) * 1000)));
  const overpassLimit = Math.min(OVERPASS_MAX_RESULTS, Math.max(20, Number(limit) || OVERPASS_MAX_RESULTS));
  const query = buildOverpassQuery(geo, radiusMeters, niche, overpassLimit);
  const nicheText = String(niche || "").trim();

  try {
    const ov = await queryOverpass(query);
    const mapped = dedupeResults(
      ov.elements.map((el) => mapOverpassElement(el, { niche: nicheText, region })).filter(Boolean)
    );
    if (mapped.length > 0) {
      const limitReached = ov.elements.length >= overpassLimit || mapped.length >= overpassLimit;
      return {
        geo,
        sourceNote: "OpenStreetMap Overpass (" + new URL(ov.endpoint).hostname + ")",
        results: mapped,
        resultLimit: overpassLimit,
        limitReached,
        limitNote: limitReached
          ? `Limite do Overpass nesta consulta: ${overpassLimit} resultados.`
          : `Overpass: até ${overpassLimit} resultados neste raio de ${radiusKm} km.`
      };
    }
  } catch (err) {
    console.warn("Overpass indisponível, usando fallback Nominatim:", err.message);
  }

  if (!nicheText) {
    const regionFallback = await fallbackByCategories(geo, region, radiusKm);
    return {
      geo,
      sourceNote: "OpenStreetMap Nominatim (várias categorias)",
      results: regionFallback.results,
      resultLimit: NOMINATIM_MAX_LIMIT,
      limitReached: regionFallback.limitReached,
      limitNote: "Nominatim: no máximo 40 resultados por categoria. A busca só por região consulta várias categorias de comércio e serviço e remove duplicatas."
    };
  }

  const page = await fallbackNominatimSearch(geo, nicheText, region, NOMINATIM_MAX_LIMIT, radiusKm);
  return {
    geo,
    sourceNote: "OpenStreetMap Nominatim (fallback)",
    results: page.items,
    resultLimit: NOMINATIM_MAX_LIMIT,
    limitReached: page.hitLimit,
    limitNote: "Nominatim aceita no máximo 40 resultados por consulta."
  };
}

function interpretGooglePhotos(photos) {
  if (!Array.isArray(photos)) {
    return { photoCount: null, photoStatus: "unverified", photoCountCapped: false };
  }
  const count = photos.length;
  if (count >= GOOGLE_PHOTO_MAX) {
    return { photoCount: count, photoStatus: "ok", photoCountCapped: true };
  }
  if (count < 5) {
    return { photoCount: count, photoStatus: "few", photoCountCapped: false };
  }
  return { photoCount: count, photoStatus: "ok", photoCountCapped: false };
}

function mapGooglePlace(pl, { niche, region }) {
  const siteInfo = classifyWebsite(pl.websiteUri || "", { missingMeans: "none" });
  const igInfo = extractInstagramHandle("", siteInfo.extractedInstagram);
  const hours = Array.isArray(pl.regularOpeningHours?.weekdayDescriptions)
    ? pl.regularOpeningHours.weekdayDescriptions.join(" | ")
    : "";
  const description = pl.editorialSummary?.text || "";
  const photos = interpretGooglePhotos(pl.photos);
  const primaryCat = pl.primaryTypeDisplayName?.text || (pl.types?.[0] || "Negócio local").replace(/_/g, " ");
  return {
    externalId: "gplaces-" + pl.id,
    source: "google_places",
    name: pl.displayName?.text || "Empresa sem nome",
    niche: niche || "",
    region,
    category: primaryCat,
    address: pl.formattedAddress || region,
    phone: pl.nationalPhoneNumber || pl.internationalPhoneNumber || "",
    email: "",
    lat: pl.location?.latitude ?? null,
    lon: pl.location?.longitude ?? null,
    website: siteInfo.cleanUrl,
    hasWebsite: siteInfo.hasWebsite,
    websiteType: siteInfo.websiteStatus,
    websiteStatus: siteInfo.websiteStatus,
    googleMapsUrl: pl.googleMapsUri || "",
    gbp: {
      rating: pl.rating ?? null,
      reviewCount: pl.userRatingCount ?? null,
      categories: [primaryCat, ...(pl.types || []).slice(0, 3).map((t) => t.replace(/_/g, " "))],
      openingHours: hours,
      hoursStatus: hours ? "present" : "absent",
      photoCount: photos.photoCount,
      photoStatus: photos.photoStatus,
      photoCountCapped: photos.photoCountCapped,
      description,
      descriptionStatus: description ? "present" : "unverified",
      dataOrigin: "google_places"
    },
    instagram: {
      handle: igInfo.handle,
      url: igInfo.url,
      weakBio: "unknown",
      consistentActivity: "unknown"
    }
  };
}

async function searchGooglePlaces({ region, niche, radiusKm = 5, apiKey, limit = 60 }) {
  if (!apiKey || !apiKey.trim()) {
    throw new Error("Chave da Google Places API não configurada. Adicione nas Configurações ou use OpenStreetMap (Gratuito).");
  }
  const textQuery = niche && niche.trim()
    ? `${niche.trim()} em ${region.trim()}`
    : `empresas e comércios em ${region.trim()}`;
  const target = Math.min(GOOGLE_PAGE_SIZE * GOOGLE_MAX_PAGES, Math.max(GOOGLE_PAGE_SIZE, Number(limit) || 60));
  const fieldMask = [
    "places.id",
    "places.displayName",
    "places.formattedAddress",
    "places.nationalPhoneNumber",
    "places.internationalPhoneNumber",
    "places.websiteUri",
    "places.googleMapsUri",
    "places.rating",
    "places.userRatingCount",
    "places.primaryTypeDisplayName",
    "places.types",
    "places.regularOpeningHours.weekdayDescriptions",
    "places.photos",
    "places.editorialSummary",
    "places.location",
    "nextPageToken"
  ].join(",");

  const places = [];
  const seen = new Set();
  let pageToken = "";
  let pagesFetched = 0;
  let limitReached = false;

  while (places.length < target && pagesFetched < GOOGLE_MAX_PAGES) {
    const payload = {
      textQuery,
      languageCode: "pt-BR",
      regionCode: "BR",
      pageSize: GOOGLE_PAGE_SIZE
    };
    if (pageToken) payload.pageToken = pageToken;

    const res = await fetchWithTimeout("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey.trim(),
        "X-Goog-FieldMask": fieldMask
      },
      body: JSON.stringify(payload)
    }, 20000);

    if (!res.ok) {
      const errText = await res.text();
      if (pagesFetched > 0) break;
      throw new Error("Google Places API retornou HTTP " + res.status + ": " + errText.slice(0, 220));
    }

    const data = await res.json();
    pagesFetched += 1;
    for (const pl of data.places || []) {
      if (!pl.id || seen.has(pl.id)) continue;
      seen.add(pl.id);
      places.push(pl);
    }
    if (!data.nextPageToken) {
      limitReached = false;
      break;
    }
    pageToken = data.nextPageToken;
    limitReached = true;
    if (places.length >= target || pagesFetched >= GOOGLE_MAX_PAGES) break;
    await sleep(1500);
  }

  const googleLimit = GOOGLE_PAGE_SIZE * GOOGLE_MAX_PAGES;
  return {
    geo: { displayName: region, radiusKm },
    sourceNote: "Google Places API (New)",
    results: places.slice(0, target).map((pl) => mapGooglePlace(pl, { niche, region })),
    resultLimit: googleLimit,
    limitReached: limitReached && places.length >= googleLimit,
    limitNote: "Google Places: até 60 resultados (3 páginas de 20)."
  };
}

module.exports = {
  searchOpenStreetMap,
  searchGooglePlaces,
  classifyWebsite,
  extractInstagramHandle,
  interpretGooglePhotos,
  chooseGeocodeHit
};
