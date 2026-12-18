const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const {
  loadDb,
  saveDb,
  uid,
  normalizeProspect,
  recalculateProspect,
  applyWebsiteChoice,
  applyGbpChoice,
  websiteStatusOf,
  websiteStatusLabel,
  fieldStatusLabel
} = require("./lib/db");
const { searchOpenStreetMap, searchGooglePlaces, classifyWebsite, extractInstagramHandle } = require("./lib/search");

const PORT = Number(process.env.PORT || 3456);
const HOST = process.env.HOST || "127.0.0.1";
const PUBLIC_DIR = path.join(__dirname, "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
        reject(new Error("Corpo da requisição excede 2MB."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (err) {
        reject(new Error("JSON inválido na requisição."));
      }
    });
    req.on("error", reject);
  });
}

function formatSafeSettings(settings) {
  const key = String(settings.googlePlacesApiKey || "").trim();
  return {
    defaultRegion: settings.defaultRegion || "São José dos Campos, SP",
    defaultRadiusKm: settings.defaultRadiusKm || 5,
    agencyName: settings.agencyName || "Agência Guilherme Simara",
    hasGooglePlacesApiKey: Boolean(key),
    googlePlacesApiKeyPreview: key ? key.slice(0, 6) + "..." + key.slice(-4) : ""
  };
}

function csvEscape(val) {
  const s = String(val ?? "").replace(/"/g, '""');
  return '"' + s + '"';
}

function buildCsv(db) {
  const stageMap = new Map(db.stages.map((s) => [s.id, s.name]));
  const headers = [
    "Nome",
    "Status",
    "Etapa CRM",
    "Região",
    "Nicho",
    "Categoria",
    "Endereço",
    "Telefone",
    "Site",
    "Tipo Site",
    "Score",
    "Motivos do score",
    "Itens não verificados",
    "Instagram",
    "Bio Fraca",
    "Instagram Ativo",
    "Nota GMN",
    "Avaliações GMN",
    "Fotos GMN",
    "Situação das fotos",
    "Horários",
    "Situação dos horários",
    "Situação da descrição",
    "Ofertas",
    "Valor Estimado (R$)",
    "Próximo Follow-up",
    "Notas"
  ];
  const rows = [headers.map(csvEscape).join(";")];
  for (const p of db.prospects) {
    rows.push([
      p.name,
      p.status,
      p.stageId ? (stageMap.get(p.stageId) || "") : "",
      p.region,
      p.niche,
      p.category,
      p.address,
      p.phone,
      p.website,
      websiteStatusLabel(websiteStatusOf(p)),
      p.opportunityScore ?? "",
      (p.opportunityReasons || []).join(" | "),
      (p.unverifiedItems || []).join(", "),
      p.instagram?.handle || p.instagram?.url || "",
      p.instagram?.weakBio || "unknown",
      p.instagram?.consistentActivity || "unknown",
      p.gbp?.rating ?? "não verificado",
      p.gbp?.reviewCount ?? "não verificado",
      p.gbp?.photoStatus === "unverified" || p.gbp?.photoCount === null || p.gbp?.photoCount === undefined
        ? "não verificado"
        : (p.gbp?.photoCountCapped ? "pelo menos " + p.gbp.photoCount : p.gbp.photoCount),
      fieldStatusLabel(p.gbp?.photoStatus, p.gbp?.photoCountCapped ? "pelo menos " + (p.gbp?.photoCount ?? "") : String(p.gbp?.photoCount ?? "")),
      p.gbp?.hoursStatus === "absent" ? "confirmado: sem horários" : (p.gbp?.openingHours || "não verificado"),
      fieldStatusLabel(p.gbp?.hoursStatus, p.gbp?.openingHours || ""),
      fieldStatusLabel(p.gbp?.descriptionStatus, p.gbp?.description || ""),
      (p.offers || []).join(", "),
      p.estimatedValue ?? "",
      p.nextFollowUpDate || "",
      p.notes || ""
    ].map(csvEscape).join(";"));
  }
  return "\uFEFF" + rows.join("\n");
}

function serveStatic(req, res, pathname) {
  const target = pathname === "/" ? "/index.html" : pathname;
  const safePath = path.normalize(target).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(PUBLIC_DIR, safePath);
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Acesso negado");
    return;
  }
  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404);
    res.end("Não encontrado");
    return;
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
  fs.createReadStream(fullPath).pipe(res);
}

async function handleApi(req, res, pathname) {
  const method = req.method;

  // GET /api/state
  if (method === "GET" && pathname === "/api/state") {
    const db = loadDb();
    return sendJson(res, 200, {
      settings: formatSafeSettings(db.settings),
      stages: db.stages,
      prospects: db.prospects,
      searches: db.searches.slice(0, 15)
    });
  }

  // POST /api/search
  if (method === "POST" && pathname === "/api/search") {
    const body = await readJsonBody(req);
    const region = String(body.region || "").trim();
    const niche = String(body.niche || "").trim();
    const radiusKm = Number(body.radiusKm || 5);
    const source = body.source === "google_places" ? "google_places" : "openstreetmap";

    if (!region) {
      return sendJson(res, 400, { error: "Informe uma região para buscar (ex.: São José dos Campos, SP)." });
    }

    const db = loadDb();
    let searchRes;
    if (source === "google_places") {
      searchRes = await searchGooglePlaces({
        region,
        niche,
        radiusKm,
        apiKey: db.settings.googlePlacesApiKey,
        limit: 60
      });
    } else {
      searchRes = await searchOpenStreetMap({
        region,
        niche,
        radiusKm,
        limit: 100
      });
    }

    const existingExternalIds = new Set(db.prospects.map((p) => p.externalId).filter(Boolean));
    const existingNames = new Set(db.prospects.map((p) => (p.name + "|" + p.region).toLowerCase()));

    const normalizedResults = searchRes.results.map((item) => {
      const p = normalizeProspect({ ...item, status: "review" });
      const alreadySaved =
        (p.externalId && existingExternalIds.has(p.externalId)) ||
        existingNames.has((p.name + "|" + p.region).toLowerCase());
      return { ...p, alreadySaved };
    });

    // Ordenar por maior score de oportunidade primeiro
    normalizedResults.sort((a, b) => b.opportunityScore - a.opportunityScore);

    db.searches.unshift({
      id: uid("srch"),
      region,
      niche,
      radiusKm,
      source,
      sourceNote: searchRes.sourceNote,
      totalFound: normalizedResults.length,
      createdAt: new Date().toISOString()
    });
    db.searches = db.searches.slice(0, 25);
    saveDb(db);

    return sendJson(res, 200, {
      geo: searchRes.geo,
      sourceNote: searchRes.sourceNote,
      resultCount: normalizedResults.length,
      resultLimit: searchRes.resultLimit ?? null,
      limitReached: Boolean(searchRes.limitReached),
      limitNote: searchRes.limitNote || "",
      results: normalizedResults
    });
  }

  // POST /api/prospects/import
  if (method === "POST" && pathname === "/api/prospects/import") {
    const body = await readJsonBody(req);
    const items = Array.isArray(body.prospects) ? body.prospects : [];
    const autoApprove = Boolean(body.autoApprove);
    const db = loadDb();

    const firstStage = db.stages[0];
    const existingExternalIds = new Set(db.prospects.map((p) => p.externalId).filter(Boolean));
    const existingNames = new Set(db.prospects.map((p) => (p.name + "|" + p.region).toLowerCase()));

    const added = [];
    let skipped = 0;

    for (const raw of items) {
      const nameKey = (String(raw.name || "").trim() + "|" + String(raw.region || "").trim()).toLowerCase();
      if ((raw.externalId && existingExternalIds.has(raw.externalId)) || existingNames.has(nameKey)) {
        skipped++;
        continue;
      }
      const p = normalizeProspect({
        ...raw,
        id: uid("pr"),
        status: autoApprove ? "approved" : "review",
        stageId: autoApprove && firstStage ? firstStage.id : null,
        history: autoApprove
          ? [{
              id: uid("h"),
              channel: "sistema",
              summary: 'Prospect aprovado e movido para "' + (firstStage ? firstStage.name : "Primeiro contato") + '".',
              createdAt: new Date().toISOString()
            }]
          : []
      });
      db.prospects.unshift(p);
      if (p.externalId) existingExternalIds.add(p.externalId);
      existingNames.add(nameKey);
      added.push(p);
    }

    saveDb(db);
    return sendJson(res, 200, { addedCount: added.length, skippedCount: skipped, added });
  }

  // POST /api/prospects (criação manual)
  if (method === "POST" && pathname === "/api/prospects") {
    const body = await readJsonBody(req);
    if (!body.name || !String(body.name).trim()) {
      return sendJson(res, 400, { error: "O nome da empresa é obrigatório." });
    }
    const db = loadDb();
    const siteInfo = classifyWebsite(body.website || "", { missingMeans: "unverified" });
    const requestedStatus = body.websiteStatus === "none" || body.websiteStatus === "social_or_linktree"
      ? body.websiteStatus
      : siteInfo.websiteStatus;
    const igInfo = extractInstagramHandle(body.instagram?.handle || body.instagram?.url || "", siteInfo.extractedInstagram);
    const p = normalizeProspect({
      ...body,
      source: "manual",
      website: requestedStatus === "none" ? "" : siteInfo.cleanUrl,
      hasWebsite: siteInfo.hasWebsite,
      websiteType: requestedStatus,
      websiteStatus: requestedStatus,
      instagram: {
        handle: igInfo.handle,
        url: igInfo.url,
        weakBio: body.instagram?.weakBio || "unknown",
        consistentActivity: body.instagram?.consistentActivity || "unknown"
      },
      status: body.status || "review",
      stageId: body.status === "approved" ? (body.stageId || db.stages[0]?.id || null) : null
    });
    db.prospects.unshift(p);
    saveDb(db);
    return sendJson(res, 201, p);
  }

  // Prospect routes by ID: /api/prospects/:id[/action]
  const prospectMatch = pathname.match(/^\/api\/prospects\/([^/]+)(?:\/(approve|reject|restore|history))?$/);
  if (prospectMatch) {
    const id = decodeURIComponent(prospectMatch[1]);
    const action = prospectMatch[2] || null;
    const db = loadDb();
    const idx = db.prospects.findIndex((p) => p.id === id);
    if (idx === -1) {
      return sendJson(res, 404, { error: "Prospect não encontrado." });
    }
    const prospect = db.prospects[idx];

    if (method === "POST" && action === "approve") {
      const firstStage = db.stages[0];
      prospect.status = "approved";
      prospect.stageId = firstStage ? firstStage.id : null;
      prospect.rejectedReason = "";
      prospect.updatedAt = new Date().toISOString();
      prospect.history = prospect.history || [];
      prospect.history.unshift({
        id: uid("h"),
        channel: "sistema",
        summary: 'Aprovado na revisão → entrou na etapa "' + (firstStage ? firstStage.name : "Primeiro contato") + '".',
        createdAt: new Date().toISOString()
      });
      saveDb(db);
      return sendJson(res, 200, prospect);
    }

    if (method === "POST" && action === "reject") {
      const body = await readJsonBody(req);
      prospect.status = "rejected";
      prospect.stageId = null;
      prospect.rejectedReason = String(body.reason || "").trim();
      prospect.updatedAt = new Date().toISOString();
      prospect.history = prospect.history || [];
      prospect.history.unshift({
        id: uid("h"),
        channel: "sistema",
        summary: "Prospect rejeitado" + (prospect.rejectedReason ? ": " + prospect.rejectedReason : "."),
        createdAt: new Date().toISOString()
      });
      saveDb(db);
      return sendJson(res, 200, prospect);
    }

    if (method === "POST" && action === "restore") {
      prospect.status = "review";
      prospect.stageId = null;
      prospect.rejectedReason = "";
      prospect.updatedAt = new Date().toISOString();
      saveDb(db);
      return sendJson(res, 200, prospect);
    }

    if (method === "POST" && action === "history") {
      const body = await readJsonBody(req);
      const summary = String(body.summary || "").trim();
      if (!summary) {
        return sendJson(res, 400, { error: "Descreva o contato ou anotação." });
      }
      const entry = {
        id: uid("h"),
        channel: String(body.channel || "whatsapp"),
        summary,
        createdAt: new Date().toISOString()
      };
      prospect.history = prospect.history || [];
      prospect.history.unshift(entry);
      prospect.updatedAt = new Date().toISOString();
      saveDb(db);
      return sendJson(res, 201, prospect);
    }

    if (method === "PATCH" && !action) {
      const body = await readJsonBody(req);
      const prevStageId = prospect.stageId;

      if (body.name !== undefined) prospect.name = String(body.name).trim() || prospect.name;
      if (body.niche !== undefined) prospect.niche = String(body.niche).trim();
      if (body.region !== undefined) prospect.region = String(body.region).trim();
      if (body.category !== undefined) prospect.category = String(body.category).trim();
      if (body.address !== undefined) prospect.address = String(body.address).trim();
      if (body.phone !== undefined) prospect.phone = String(body.phone).trim();
      if (body.email !== undefined) prospect.email = String(body.email).trim();
      if (body.googleMapsUrl !== undefined) prospect.googleMapsUrl = String(body.googleMapsUrl).trim();
      if (body.notes !== undefined) prospect.notes = String(body.notes);
      if (body.nextFollowUpDate !== undefined) prospect.nextFollowUpDate = String(body.nextFollowUpDate || "").trim();
      if (body.estimatedValue !== undefined) prospect.estimatedValue = Number(body.estimatedValue) || 0;
      if (Array.isArray(body.offers)) prospect.offers = body.offers;

      if (body.website !== undefined || body.websiteStatus !== undefined) {
        applyWebsiteChoice(prospect, {
          website: body.website !== undefined ? body.website : prospect.website,
          websiteStatus: body.websiteStatus
        });
        prospect.offers = Array.isArray(prospect.offers) ? prospect.offers : [];
        if (prospect.websiteStatus === "none" && !prospect.offers.includes("site")) {
          prospect.offers.push("site");
        }
        if (prospect.websiteStatus === "social_or_linktree") {
          if (!prospect.offers.includes("site")) prospect.offers.push("site");
          if (!prospect.offers.includes("biosite")) prospect.offers.push("biosite");
        }
      }

      if (body.instagram && typeof body.instagram === "object") {
        const ig = { ...(prospect.instagram || {}) };
        if (body.instagram.handle !== undefined || body.instagram.url !== undefined) {
          const parsed = extractInstagramHandle(body.instagram.handle ?? ig.handle, body.instagram.url ?? ig.url);
          ig.handle = parsed.handle;
          ig.url = parsed.url;
        }
        if (body.instagram.weakBio !== undefined) ig.weakBio = body.instagram.weakBio;
        if (body.instagram.consistentActivity !== undefined) ig.consistentActivity = body.instagram.consistentActivity;
        prospect.instagram = ig;
      }

      if (body.gbp && typeof body.gbp === "object") {
        prospect.gbp = applyGbpChoice(prospect.gbp || {}, body.gbp);
      }

      if (body.stageId !== undefined && body.stageId !== prevStageId) {
        const validStage = db.stages.find((s) => s.id === body.stageId);
        if (!validStage) {
          return sendJson(res, 400, { error: "Etapa do CRM inválida." });
        }
        const prevStage = db.stages.find((s) => s.id === prevStageId);
        prospect.stageId = validStage.id;
        prospect.status = "approved";
        prospect.history = prospect.history || [];
        prospect.history.unshift({
          id: uid("h"),
          channel: "sistema",
          summary: `Movido de "${prevStage ? prevStage.name : "Sem etapa"}" para "${validStage.name}".`,
          createdAt: new Date().toISOString()
        });
      }

      recalculateProspect(prospect);
      prospect.updatedAt = new Date().toISOString();

      saveDb(db);
      return sendJson(res, 200, prospect);
    }

    if (method === "DELETE" && !action) {
      db.prospects.splice(idx, 1);
      saveDb(db);
      return sendJson(res, 200, { ok: true });
    }
  }

  // Stages routes
  if (method === "POST" && pathname === "/api/stages/reorder") {
    const body = await readJsonBody(req);
    const orderedIds = Array.isArray(body.orderedIds) ? body.orderedIds : [];
    const db = loadDb();
    const map = new Map(db.stages.map((s) => [s.id, s]));
    const next = [];
    for (const sid of orderedIds) {
      if (map.has(sid)) {
        next.push(map.get(sid));
        map.delete(sid);
      }
    }
    for (const rest of map.values()) next.push(rest);
    next.forEach((s, i) => { s.order = i; });
    db.stages = next;
    saveDb(db);
    return sendJson(res, 200, { stages: db.stages });
  }

  if (method === "POST" && pathname === "/api/stages") {
    const body = await readJsonBody(req);
    const name = String(body.name || "").trim();
    if (!name) return sendJson(res, 400, { error: "Informe o nome da etapa." });
    const db = loadDb();
    const newStage = {
      id: uid("stage"),
      name,
      color: String(body.color || "#2563eb"),
      order: db.stages.length
    };
    db.stages.push(newStage);
    saveDb(db);
    return sendJson(res, 201, { stage: newStage, stages: db.stages });
  }

  const stageMatch = pathname.match(/^\/api\/stages\/([^/]+)$/);
  if (stageMatch) {
    const stageId = decodeURIComponent(stageMatch[1]);
    const db = loadDb();
    const idx = db.stages.findIndex((s) => s.id === stageId);
    if (idx === -1) return sendJson(res, 404, { error: "Etapa não encontrada." });

    if (method === "PATCH") {
      const body = await readJsonBody(req);
      if (body.name !== undefined && String(body.name).trim()) {
        db.stages[idx].name = String(body.name).trim();
      }
      if (body.color !== undefined) {
        db.stages[idx].color = String(body.color);
      }
      saveDb(db);
      return sendJson(res, 200, { stage: db.stages[idx], stages: db.stages });
    }

    if (method === "DELETE") {
      if (db.stages.length <= 1) {
        return sendJson(res, 400, { error: "O CRM precisa manter pelo menos uma etapa." });
      }
      const urlObj = new URL(req.url, "http://localhost");
      const moveToId = urlObj.searchParams.get("moveTo");
      db.stages.splice(idx, 1);
      db.stages.forEach((s, i) => { s.order = i; });
      const fallbackStage = db.stages.find((s) => s.id === moveToId) || db.stages[0];
      for (const p of db.prospects) {
        if (p.stageId === stageId) {
          p.stageId = fallbackStage.id;
        }
      }
      saveDb(db);
      return sendJson(res, 200, { stages: db.stages, movedTo: fallbackStage.id });
    }
  }

  // Settings
  if (method === "PATCH" && pathname === "/api/settings") {
    const body = await readJsonBody(req);
    const db = loadDb();
    if (body.defaultRegion !== undefined) db.settings.defaultRegion = String(body.defaultRegion).trim();
    if (body.defaultRadiusKm !== undefined) db.settings.defaultRadiusKm = Number(body.defaultRadiusKm) || 5;
    if (body.agencyName !== undefined) db.settings.agencyName = String(body.agencyName).trim();
    if (body.googlePlacesApiKey !== undefined) {
      db.settings.googlePlacesApiKey = String(body.googlePlacesApiKey).trim();
    }
    saveDb(db);
    return sendJson(res, 200, { settings: formatSafeSettings(db.settings) });
  }

  // Exports
  if (method === "GET" && pathname === "/api/export/csv") {
    const db = loadDb();
    const csv = buildCsv(db);
    res.writeHead(200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="prospequiao-crm.csv"'
    });
    res.end(csv);
    return;
  }

  if (method === "GET" && pathname === "/api/export/json") {
    const db = loadDb();
    const safeCopy = { ...db, settings: formatSafeSettings(db.settings) };
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="prospequiao-crm-backup.json"'
    });
    res.end(JSON.stringify(safeCopy, null, 2));
    return;
  }

  return sendJson(res, 404, { error: "Rota de API não encontrada." });
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${HOST}:${PORT}`);
    if (urlObj.pathname.startsWith("/api/")) {
      await handleApi(req, res, urlObj.pathname);
    } else {
      serveStatic(req, res, urlObj.pathname);
    }
  } catch (err) {
    console.error("Erro na requisição:", err);
    sendJson(res, 500, { error: err.message || "Erro interno do servidor." });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`ProspeQUIÃO CRM rodando em http://${HOST}:${PORT}`);
});
