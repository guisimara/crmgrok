const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter"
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

function classifyWebsite(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!url) {
    return { hasWebsite: false, websiteType: "none", cleanUrl: "", extractedInstagram: "" };
  }
  const normalized = /^https?:\/\//i.test(url) ? url : "https://" + url;
  let host = "";
  try {
    host = new URL(normalized).hostname.toLowerCase().replace(/^www\./, "");
  } catch (_) {
    return { hasWebsite: true, websiteType: "website", cleanUrl: normalized, extractedInstagram: "" };
  }

  let extractedInstagram = "";
  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    extractedInstagram = normalized;
  }

  const isSocialOrLinktree = SOCIAL_OR_BIO_DOMAINS.some((d) => host === d || host.endsWith("." + d));
  return {
    hasWebsite: !isSocialOrLinktree,
    websiteType: isSocialOrLinktree ? "social_or_linktree" : "website",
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

async function fetchWithTimeout(url, options = {}, timeoutMs = 18000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function geocodeRegion(region) {
  const url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=" + encodeURIComponent(region);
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
  const item = data[0];
  return {
    displayName: item.display_name,
    lat: parseFloat(item.lat),
    lon: parseFloat(item.lon),
    osmType: item.osm_type || "",
    osmId: item.osm_id ? Number(item.osm_id) : null,
    boundingbox: item.boundingbox ? item.boundingbox.map(Number) : null
  };
}

function buildOverpassQuery(geo, radiusMeters, niche, limit = 40) {
  const matched = matchNicheTags(niche);
  const useArea = geo.osmType === "relation" && geo.osmId;
  const areaPrefix = useArea ? `area(id:${3600000000 + geo.osmId})->.a;` : "";
  const filter = useArea ? "(area.a)" : `(around:${radiusMeters},${geo.lat},${geo.lon})`;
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
    // Busca geral por região: principais estabelecimentos comerciais locais
    blocks.push(`node${filter}["shop"]["name"];`);
    blocks.push(`node${filter}["amenity"~"^(restaurant|cafe|fast_food|bar|dentist|clinic|doctors|pharmacy|veterinary|car_wash)$"]["name"];`);
    blocks.push(`node${filter}["office"~"^(lawyer|accountant|estate_agent|company)$"]["name"];`);
    blocks.push(`node${filter}["leisure"="fitness_centre"]["name"];`);
  }

  return `[out:json][timeout:18];${areaPrefix}(${blocks.join("")});out center ${limit};`;
}

async function queryOverpass(query) {
  let lastError = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const body = new URLSearchParams({ data: query });
      const res = await fetchWithTimeout(endpoint, {
        method: "POST",
        headers: {
          "User-Agent": USER_AGENT,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: body.toString()
      }, 9000);

      if (!res.ok) {
        lastError = new Error(endpoint + " retornou HTTP " + res.status);
        continue;
      }
      const text = await res.text();
      if (!text.trim().startsWith("{")) {
        lastError = new Error(endpoint + " retornou resposta não-JSON");
        continue;
      }
      const json = JSON.parse(text);
      return { elements: json.elements || [], endpoint };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("Todos os servidores Overpass falharam.");
}

async function fallbackNominatimSearch(geo, niche, region, limit = 25) {
  let viewbox;
  if (Array.isArray(geo.boundingbox) && geo.boundingbox.length === 4) {
    const [south, north, west, east] = geo.boundingbox;
    viewbox = [west.toFixed(5), north.toFixed(5), east.toFixed(5), south.toFixed(5)].join(",");
  } else {
    const delta = 0.08;
    viewbox = [
      (geo.lon - delta).toFixed(5),
      (geo.lat + delta).toFixed(5),
      (geo.lon + delta).toFixed(5),
      (geo.lat - delta).toFixed(5)
    ].join(",");
  }
  const q = (niche && niche.trim()) ? niche.trim() : "comércio";
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&addressdetails=1&bounded=1&viewbox=${viewbox}&limit=${limit}&q=${encodeURIComponent(q)}`;
  const res = await fetchWithTimeout(url, {
    headers: { "User-Agent": USER_AGENT, "Accept-Language": "pt-BR,pt;q=0.9" }
  }, 15000);
  if (!res.ok) return [];
  const rows = await res.json();
  return (rows || []).filter((r) => r.name).map((r) => {
    const ext = r.extratags || {};
    const siteInfo = classifyWebsite(ext.website || ext["contact:website"] || ext.url || "");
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
      websiteType: siteInfo.websiteType,
      gbp: {
        rating: null,
        reviewCount: null,
        categories: [translateOsmCategory({ [r.category]: r.type })],
        openingHours: ext.opening_hours || "",
        photoCount: null,
        description: ext.description || "",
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
}

async function searchOpenStreetMap({ region, niche, radiusKm = 5, limit = 40 }) {
  const geo = await geocodeRegion(region);
  const radiusMeters = Math.min(20000, Math.max(1000, Math.round(Number(radiusKm || 5) * 1000)));
  const query = buildOverpassQuery(geo, radiusMeters, niche, limit);

  let elements = [];
  let usedSourceNote = "";

  try {
    const ov = await queryOverpass(query);
    elements = ov.elements;
    usedSourceNote = "OpenStreetMap Overpass (" + new URL(ov.endpoint).hostname + ")";
  } catch (err) {
    console.warn("Overpass indisponível, usando fallback Nominatim:", err.message);
    const fallbackItems = await fallbackNominatimSearch(geo, niche, region, Math.min(limit, 25));
    return {
      geo,
      sourceNote: "OpenStreetMap Nominatim (fallback)",
      results: fallbackItems
    };
  }

  // Se nicho livre não casou por nome no Overpass, tenta Nominatim viewbox
  if (elements.length === 0 && niche && niche.trim()) {
    const fallbackItems = await fallbackNominatimSearch(geo, niche, region, Math.min(limit, 25));
    if (fallbackItems.length > 0) {
      return {
        geo,
        sourceNote: "OpenStreetMap Nominatim (busca por termo)",
        results: fallbackItems
      };
    }
  }

  const seenNames = new Set();
  const results = [];

  for (const el of elements) {
    const tags = el.tags || {};
    const name = String(tags.name || "").trim();
    if (!name) continue;
    const dedupeKey = name.toLowerCase();
    if (seenNames.has(dedupeKey)) continue;
    seenNames.add(dedupeKey);

    const rawWebsite = tags.website || tags["contact:website"] || tags.url || "";
    const siteInfo = classifyWebsite(rawWebsite);
    const igInfo = extractInstagramHandle(
      tags["contact:instagram"] || tags.instagram || "",
      siteInfo.extractedInstagram
    );
    const category = translateOsmCategory(tags);
    const lat = el.lat ?? el.center?.lat ?? null;
    const lon = el.lon ?? el.center?.lon ?? null;

    results.push({
      externalId: "osm-" + el.type + "-" + el.id,
      source: "openstreetmap",
      name,
      niche: niche || "",
      region,
      category,
      address: formatOsmAddress(tags) || region,
      phone: tags.phone || tags["contact:phone"] || tags["contact:whatsapp"] || tags["contact:mobile"] || "",
      email: tags.email || tags["contact:email"] || "",
      lat,
      lon,
      website: siteInfo.cleanUrl,
      hasWebsite: siteInfo.hasWebsite,
      websiteType: siteInfo.websiteType,
      gbp: {
        rating: null,
        reviewCount: null,
        categories: [category],
        openingHours: tags.opening_hours || "",
        photoCount: null,
        description: tags.description || tags["description:pt"] || "",
        dataOrigin: "osm_parcial"
      },
      instagram: {
        handle: igInfo.handle,
        url: igInfo.url,
        weakBio: "unknown",
        consistentActivity: "unknown"
      }
    });
  }

  return {
    geo,
    sourceNote: usedSourceNote,
    results
  };
}

async function searchGooglePlaces({ region, niche, radiusKm = 5, apiKey, limit = 20 }) {
  if (!apiKey || !apiKey.trim()) {
    throw new Error("Chave da Google Places API não configurada. Adicione nas Configurações ou use OpenStreetMap (Gratuito).");
  }
  const textQuery = niche && niche.trim()
    ? `${niche.trim()} em ${region.trim()}`
    : `empresas e comércios em ${region.trim()}`;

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
    "places.location"
  ].join(",");

  const res = await fetchWithTimeout("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey.trim(),
      "X-Goog-FieldMask": fieldMask
    },
    body: JSON.stringify({
      textQuery,
      languageCode: "pt-BR",
      regionCode: "BR",
      maxResultCount: Math.min(20, Math.max(5, Number(limit || 20)))
    })
  }, 20000);

  if (!res.ok) {
    const errText = await res.text();
    throw new Error("Google Places API retornou HTTP " + res.status + ": " + errText.slice(0, 220));
  }

  const data = await res.json();
  const places = data.places || [];
  const results = places.map((pl) => {
    const siteInfo = classifyWebsite(pl.websiteUri || "");
    const igInfo = extractInstagramHandle("", siteInfo.extractedInstagram);
    const hours = Array.isArray(pl.regularOpeningHours?.weekdayDescriptions)
      ? pl.regularOpeningHours.weekdayDescriptions.join(" | ")
      : "";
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
      websiteType: siteInfo.websiteType,
      googleMapsUrl: pl.googleMapsUri || "",
      gbp: {
        rating: pl.rating ?? null,
        reviewCount: pl.userRatingCount ?? null,
        categories: [primaryCat, ...(pl.types || []).slice(0, 3).map((t) => t.replace(/_/g, " "))],
        openingHours: hours,
        photoCount: Array.isArray(pl.photos) ? pl.photos.length : 0,
        description: pl.editorialSummary?.text || "",
        dataOrigin: "google_places"
      },
      instagram: {
        handle: igInfo.handle,
        url: igInfo.url,
        weakBio: "unknown",
        consistentActivity: "unknown"
      }
    };
  });

  return {
    geo: { displayName: region },
    sourceNote: "Google Places API (New)",
    results
  };
}

module.exports = {
  searchOpenStreetMap,
  searchGooglePlaces,
  classifyWebsite,
  extractInstagramHandle
};
