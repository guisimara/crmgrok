const state = {
  tab: "search",
  reviewMode: "review", // "review" | "rejected"
  crmView: "kanban", // "kanban" | "list"
  settings: {},
  stages: [],
  prospects: [],
  searches: [],
  searchResults: [],
  searchMeta: null,
  activeProspectId: null
};

const OFFER_LABELS = {
  gmn_350: "GMN R$ 350",
  site: "Site",
  biosite: "Biosite"
};

const OFFER_FULL = {
  gmn_350: "Otimização GMN (R$ 350)",
  site: "Site Completo",
  biosite: "Biosite Instagram"
};

const CHANNEL_LABELS = {
  whatsapp: "WhatsApp",
  instagram: "Instagram Direct",
  email: "E-mail",
  ligacao: "Ligação",
  reuniao: "Reunião",
  nota: "Nota interna",
  sistema: "Sistema"
};

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatMoney(v) {
  const num = Number(v || 0);
  return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

function formatDateTime(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch (_) {
    return iso;
  }
}

function todayYmd() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateBr(ymd) {
  if (!ymd) return "";
  const [y, m, d] = ymd.split("-");
  if (!y || !m || !d) return ymd;
  return `${d}/${m}/${y}`;
}

function followUpStatus(ymd) {
  if (!ymd) return null;
  const today = todayYmd();
  if (ymd < today) return { kind: "overdue", label: "Atrasado: " + formatDateBr(ymd), cls: "badge-red" };
  if (ymd === today) return { kind: "today", label: "Hoje: " + formatDateBr(ymd), cls: "badge-amber" };
  return { kind: "future", label: "Follow-up: " + formatDateBr(ymd), cls: "badge-gray" };
}

function websiteStatusOf(p) {
  const status = p?.websiteStatus || p?.websiteType;
  if (["unverified", "none", "social_or_linktree", "website"].includes(status)) return status;
  if (p?.hasWebsite) return "website";
  return "unverified";
}

function scoreClass(score, lowInformation) {
  if (lowInformation && score < 35) return "score-unknown";
  if (score >= 60) return "score-high";
  if (score >= 35) return "score-med";
  return "score-low";
}

function scoreTitle(p) {
  const base = "Score só com deficiência confirmada. Itens não verificados não somam pontos.";
  if (p.lowInformation) return "Pouca informação verificada. " + base;
  if (!p.opportunityScore) return "Nenhuma deficiência confirmada. " + base;
  return base;
}

function instagramSearchUrl(p) {
  if (p.instagram?.url) return p.instagram.url;
  const q = encodeURIComponent(`site:instagram.com "${p.name}" ${p.region || ""}`);
  return `https://www.google.com/search?q=${q}`;
}

function showToast(msg, type = "info") {
  const box = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = "toast " + (type === "error" ? "error" : type === "success" ? "success" : "");
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Erro HTTP " + res.status);
  }
  return data;
}

async function loadState() {
  const data = await api("/api/state");
  state.settings = data.settings || {};
  state.stages = data.stages || [];
  state.prospects = data.prospects || [];
  state.searches = data.searches || [];

  const regInput = document.getElementById("search-region");
  if (regInput && !regInput.value && state.settings.defaultRegion) {
    regInput.value = state.settings.defaultRegion;
  }
  const radInput = document.getElementById("search-radius");
  if (radInput && state.settings.defaultRadiusKm) {
    radInput.value = String(state.settings.defaultRadiusKm);
  }

  renderAll();
}

function setTab(tabName) {
  state.tab = tabName;
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === "tab-" + tabName);
  });
  renderAll();
}

function renderSidebarStats() {
  const pendingReview = state.prospects.filter((p) => p.status === "review").length;
  const approved = state.prospects.filter((p) => p.status === "approved");
  const today = todayYmd();
  const dueFollowups = approved.filter((p) => p.nextFollowUpDate && p.nextFollowUpDate <= today).length;
  const pipelineVal = approved.reduce((sum, p) => sum + (Number(p.estimatedValue) || 0), 0);

  document.getElementById("badge-review").textContent = String(pendingReview);
  document.getElementById("badge-crm").textContent = String(approved.length);
  document.getElementById("stat-followups").textContent = String(dueFollowups);
  document.getElementById("stat-pipeline").textContent = formatMoney(pipelineVal);
  document.getElementById("stat-source-pill").textContent = state.settings.hasGooglePlacesApiKey
    ? "OSM + Google Places"
    : "OpenStreetMap (Grátis)";
}

function renderWebsiteBadge(p) {
  const status = websiteStatusOf(p);
  if (status === "unverified") return '<span class="badge badge-gray">Site não verificado</span>';
  if (status === "none") return '<span class="badge badge-red">Sem site</span>';
  if (status === "social_or_linktree") return '<span class="badge badge-amber">Só Linktree / Social</span>';
  return '<span class="badge badge-green">Tem site</span>';
}

function renderGbpBadges(p) {
  const gbp = p.gbp || {};
  const parts = [];
  if (gbp.rating !== null && gbp.rating !== undefined && gbp.rating !== "") {
    const reviews = gbp.reviewCount === null || gbp.reviewCount === undefined || gbp.reviewCount === ""
      ? "avaliações não verificadas"
      : esc(gbp.reviewCount);
    parts.push(`<span class="badge badge-blue">★ ${esc(gbp.rating)} (${reviews})</span>`);
  }
  if (gbp.photoStatus === "few") {
    parts.push('<span class="badge badge-amber">Poucas fotos</span>');
  } else if (gbp.photoStatus === "ok" && gbp.photoCount !== null && gbp.photoCount !== undefined) {
    const label = gbp.photoCountCapped ? `pelo menos ${gbp.photoCount} fotos` : `${gbp.photoCount} fotos`;
    parts.push(`<span class="badge badge-gray">📷 ${esc(label)}</span>`);
  }
  if (gbp.hoursStatus === "absent") parts.push('<span class="badge badge-amber">Sem horário</span>');
  if (gbp.descriptionStatus === "absent") parts.push('<span class="badge badge-gray">Sem descrição</span>');
  if (p.instagram?.weakBio === "yes") parts.push('<span class="badge badge-purple">Bio fraca</span>');
  if (p.instagram?.consistentActivity === "no") parts.push('<span class="badge badge-purple">IG inativo</span>');
  return parts.join("");
}

function renderUnverifiedLine(p) {
  const items = p.unverifiedItems || [];
  if (!items.length) return "";
  const note = p.lowInformation ? "Pouca informação verificada. " : "";
  return `<div class="unverified-line">${esc(note)}Não verificado: ${esc(items.join(", "))}</div>`;
}

function renderOfferHints(p) {
  const hints = p.offerHints || [];
  if (!hints.length) return "";
  return `<div class="offer-hint">${hints.map((hint) => esc(hint)).join(" ")}</div>`;
}

function renderScorePill(p) {
  return `<span class="score-pill ${scoreClass(p.opportunityScore, p.lowInformation)}" title="${esc(scoreTitle(p))}">Score ${esc(p.opportunityScore ?? 0)}</span>`;
}

/* ==================== ABA 1: BUSCA ==================== */
function getFilteredSearchResults() {
  const siteF = document.getElementById("sf-website").value;
  const gmnF = document.getElementById("sf-gmn").value;
  const textF = document.getElementById("sf-text").value.trim().toLowerCase();

  return state.searchResults.filter((p) => {
    if (siteF !== "all" && websiteStatusOf(p) !== siteF) return false;
    if (gmnF === "no_hours" && p.gbp?.hoursStatus !== "absent") return false;
    if (gmnF === "hours_unverified" && (p.gbp?.hoursStatus || "unverified") !== "unverified") return false;
    if (gmnF === "no_desc" && p.gbp?.descriptionStatus !== "absent") return false;
    if (gmnF === "desc_unverified" && (p.gbp?.descriptionStatus || "unverified") !== "unverified") return false;
    if (gmnF === "high_score" && p.opportunityScore < 50) return false;
    if (textF) {
      const hay = (p.name + " " + p.category + " " + p.address).toLowerCase();
      if (!hay.includes(textF)) return false;
    }
    return true;
  });
}

function renderSearchSection() {
  const recentBox = document.getElementById("recent-searches");
  if (state.searches.length > 0) {
    recentBox.innerHTML =
      '<span class="quick-label">Buscas recentes:</span>' +
      state.searches.slice(0, 6).map((s) =>
        `<button type="button" class="chip-btn recent-search-btn" data-region="${esc(s.region)}" data-niche="${esc(s.niche || "")}">${esc(s.region)}${s.niche ? " · " + esc(s.niche) : ""} (${s.totalFound})</button>`
      ).join("");
  } else {
    recentBox.innerHTML = "";
  }

  const resultsSec = document.getElementById("search-results-section");
  const emptySec = document.getElementById("search-empty-state");
  if (!state.searchMeta) {
    resultsSec.classList.add("hidden");
    emptySec.classList.remove("hidden");
    return;
  }

  resultsSec.classList.remove("hidden");
  emptySec.classList.add("hidden");

  const filtered = getFilteredSearchResults();
  document.getElementById("search-meta-title").textContent =
    `${filtered.length} de ${state.searchResults.length} empresas exibidas`;
  const metaBits = [
    `${state.searchResults.length} resultados`,
    `Fonte: ${state.searchMeta.sourceNote || "não informada"}`,
    state.searchMeta.geo?.displayName ? `Região: ${state.searchMeta.geo.displayName}` : "",
    state.searchMeta.limitNote || ""
  ];
  if (state.searchMeta.limitReached) metaBits.push("limite desta fonte atingido");
  document.getElementById("search-meta-source").textContent = metaBits.filter(Boolean).join(" · ");

  const listEl = document.getElementById("search-results-list");
  if (filtered.length === 0) {
    listEl.innerHTML = '<div class="card empty-state"><p>Nenhuma empresa corresponde aos filtros selecionados.</p></div>';
    return;
  }

  listEl.innerHTML = filtered.map((p, idx) => {
    const extKey = esc(p.externalId || String(idx));
    return `
      <div class="result-card" data-ext="${extKey}">
        <div class="result-head">
          <div>
            <div class="result-name">${esc(p.name)}</div>
            <div class="muted small">${esc(p.category || "Negócio local")}</div>
          </div>
          ${renderScorePill(p)}
        </div>

        <div class="result-meta">
          <div>📍 ${esc(p.address || p.region)}</div>
          ${p.phone ? `<div>📞 ${esc(p.phone)}</div>` : '<div class="muted">📞 Sem telefone listado</div>'}
          ${p.gbp?.openingHours ? `<div>🕒 ${esc(p.gbp.openingHours.slice(0, 85))}</div>` : ""}
        </div>

        <div class="badges-row">
          ${renderWebsiteBadge(p)}
          ${renderGbpBadges(p)}
        </div>
        ${renderUnverifiedLine(p)}
        ${renderOfferHints(p)}

        <div class="result-actions">
          <div class="ext-links">
            <a class="ext-link" href="${esc(p.googleMapsUrl)}" target="_blank" rel="noopener">Google Maps ↗</a>
            <a class="ext-link" href="${esc(instagramSearchUrl(p))}" target="_blank" rel="noopener">Instagram ↗</a>
            ${p.website ? `<a class="ext-link" href="${esc(p.website)}" target="_blank" rel="noopener">Site ↗</a>` : ""}
          </div>
          <div class="row-actions">
            ${p.alreadySaved
              ? '<span class="badge badge-green">✓ Já salvo</span>'
              : `
                <button class="btn btn-secondary btn-xs btn-send-review" data-ext="${extKey}">+ Fila de Revisão</button>
                <button class="btn btn-primary btn-xs btn-send-approve" data-ext="${extKey}">Aprovar direto</button>
              `}
          </div>
        </div>
      </div>
    `;
  }).join("");
}

/* ==================== ABA 2: FILA DE REVISÃO ==================== */
function renderReviewSection() {
  const pending = state.prospects.filter((p) => p.status === "review");
  const rejected = state.prospects.filter((p) => p.status === "rejected");
  document.getElementById("count-pending-review").textContent = String(pending.length);
  document.getElementById("count-rejected").textContent = String(rejected.length);

  const siteF = document.getElementById("rf-website").value;
  const bioF = document.getElementById("rf-weak-bio").value;
  const igF = document.getElementById("rf-ig-active").value;
  const textF = document.getElementById("rf-text").value.trim().toLowerCase();

  const sourceList = state.reviewMode === "review" ? pending : rejected;
  const filtered = sourceList.filter((p) => {
    if (siteF !== "all" && websiteStatusOf(p) !== siteF) return false;
    if (bioF !== "all" && (p.instagram?.weakBio || "unknown") !== bioF) return false;
    if (igF !== "all" && (p.instagram?.consistentActivity || "unknown") !== igF) return false;
    if (textF) {
      const hay = (p.name + " " + p.category + " " + p.address + " " + p.region).toLowerCase();
      if (!hay.includes(textF)) return false;
    }
    return true;
  });

  const container = document.getElementById("review-list");
  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="card empty-state">
        <div class="empty-icon">${state.reviewMode === "review" ? "✅" : "🗂️"}</div>
        <h3>${state.reviewMode === "review" ? "Nenhum prospect aguardando revisão" : "Nenhum prospect rejeitado"}</h3>
        <p>${state.reviewMode === "review"
          ? "Vá em Buscar Empresas para encontrar negócios na sua região e enviá-los para revisão."
          : "Prospects rejeitados aparecem aqui caso você queira recuperá-los depois."}</p>
      </div>
    `;
    return;
  }

  const firstStageName = state.stages[0]?.name || "Primeiro contato";

  container.innerHTML = filtered.map((p) => {
    const offers = p.offers || [];
    return `
      <div class="review-card" data-id="${esc(p.id)}">
        <div>
          <div class="result-head">
            <div>
              <div class="result-name">${esc(p.name)}</div>
              <div class="muted small">${esc(p.category || "Negócio local")} · ${esc(p.region || "")}</div>
            </div>
            ${renderScorePill(p)}
          </div>
          <div class="result-meta mt-10">
            <div>📍 ${esc(p.address || "Endereço não informado")}</div>
            <div>📞 ${esc(p.phone || "Sem telefone")} ${p.website ? `· 🌐 <a href="${esc(p.website)}" target="_blank" rel="noopener">${esc(p.website)}</a>` : ""}</div>
            ${p.gbp?.openingHours ? `<div>🕒 ${esc(p.gbp.openingHours.slice(0, 95))}</div>` : ""}
          </div>
          <div class="badges-row">
            ${renderWebsiteBadge(p)}
            ${renderGbpBadges(p)}
          </div>
          ${renderUnverifiedLine(p)}
          ${renderOfferHints(p)}
          <div class="ext-links mt-10">
            <a class="ext-link" href="${esc(p.googleMapsUrl)}" target="_blank" rel="noopener">Abrir Google Maps ↗</a>
            <a class="ext-link" href="${esc(instagramSearchUrl(p))}" target="_blank" rel="noopener">Buscar no Instagram ↗</a>
          </div>
        </div>

        <div class="review-qual">
          <div class="field">
            <label>Instagram (@perfil ou URL)</label>
            <input type="text" class="rq-ig-handle" data-id="${esc(p.id)}" value="${esc(p.instagram?.handle || "")}" placeholder="@perfil_empresa" />
          </div>
          <div class="review-qual-row">
            <div class="field">
              <label>Bio fraca?</label>
              <select class="rq-weak-bio" data-id="${esc(p.id)}">
                <option value="unknown" ${(p.instagram?.weakBio || "unknown") === "unknown" ? "selected" : ""}>Não verificado</option>
                <option value="yes" ${p.instagram?.weakBio === "yes" ? "selected" : ""}>Sim — Bio fraca</option>
                <option value="no" ${p.instagram?.weakBio === "no" ? "selected" : ""}>Não — Bio boa</option>
              </select>
            </div>
            <div class="field">
              <label>IG ativo c/ consistência?</label>
              <select class="rq-ig-active" data-id="${esc(p.id)}">
                <option value="unknown" ${(p.instagram?.consistentActivity || "unknown") === "unknown" ? "selected" : ""}>Não verificado</option>
                <option value="no" ${p.instagram?.consistentActivity === "no" ? "selected" : ""}>Não — Inativo</option>
                <option value="yes" ${p.instagram?.consistentActivity === "yes" ? "selected" : ""}>Sim — Ativo</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label>Ofertas recomendadas</label>
            <div class="offer-pills-inline">
              ${["gmn_350", "site", "biosite"].map((code) => `
                <button type="button" class="offer-toggle ${offers.includes(code) ? "active" : ""}" data-id="${esc(p.id)}" data-offer="${code}">
                  ${OFFER_LABELS[code]}
                </button>
              `).join("")}
            </div>
          </div>
        </div>

        <div class="review-actions">
          ${state.reviewMode === "review" ? `
            <button class="btn btn-success btn-sm btn-approve" data-id="${esc(p.id)}">✓ Aprovar → ${esc(firstStageName)}</button>
            <button class="btn btn-danger-outline btn-sm btn-reject" data-id="${esc(p.id)}">✕ Rejeitar</button>
          ` : `
            <button class="btn btn-primary btn-sm btn-restore" data-id="${esc(p.id)}">↺ Voltar p/ Revisão</button>
            <button class="btn btn-success btn-sm btn-approve" data-id="${esc(p.id)}">✓ Aprovar p/ CRM</button>
          `}
          <button class="btn btn-secondary btn-sm btn-open-detail" data-id="${esc(p.id)}">Detalhes / GMN</button>
          ${p.rejectedReason ? `<div class="muted small">Motivo: ${esc(p.rejectedReason)}</div>` : ""}
        </div>
      </div>
    `;
  }).join("");
}

/* ==================== ABA 3: CRM ==================== */
function getFilteredCrmProspects() {
  const offerF = document.getElementById("cf-offer").value;
  const followF = document.getElementById("cf-followup").value;
  const siteF = document.getElementById("cf-website").value;
  const textF = document.getElementById("cf-text").value.trim().toLowerCase();
  const today = todayYmd();

  return state.prospects.filter((p) => {
    if (p.status !== "approved") return false;
    if (offerF !== "all" && !(p.offers || []).includes(offerF)) return false;
    if (siteF !== "all" && websiteStatusOf(p) !== siteF) return false;
    if (followF === "due" && (!p.nextFollowUpDate || p.nextFollowUpDate > today)) return false;
    if (followF === "scheduled" && !p.nextFollowUpDate) return false;
    if (followF === "none" && p.nextFollowUpDate) return false;
    if (textF) {
      const hay = (p.name + " " + p.category + " " + p.region + " " + p.notes).toLowerCase();
      if (!hay.includes(textF)) return false;
    }
    return true;
  });
}

function renderCrmSection() {
  const items = getFilteredCrmProspects();
  const kanbanEl = document.getElementById("crm-kanban-view");
  const listEl = document.getElementById("crm-list-view");

  if (state.crmView === "kanban") {
    kanbanEl.classList.remove("hidden");
    listEl.classList.add("hidden");

    kanbanEl.innerHTML = state.stages.map((st, sIdx) => {
      const colItems = items.filter((p) => p.stageId === st.id);
      const colSum = colItems.reduce((acc, p) => acc + (Number(p.estimatedValue) || 0), 0);
      const nextStage = state.stages[sIdx + 1] || null;

      return `
        <div class="kanban-col" data-stage-id="${esc(st.id)}">
          <div class="kanban-col-head" style="border-bottom-color: ${esc(st.color || "#2563eb")}">
            <div class="kanban-col-title">
              <span class="stage-dot" style="background: ${esc(st.color || "#2563eb")}"></span>
              <span>${esc(st.name)}</span>
            </div>
            <div class="kanban-col-meta">${colItems.length} · ${formatMoney(colSum)}</div>
          </div>
          <div class="kanban-cards">
            ${colItems.length === 0 ? '<div class="muted small" style="text-align:center; padding: 18px 8px;">Sem prospects</div>' : ""}
            ${colItems.map((p) => {
              const fu = followUpStatus(p.nextFollowUpDate);
              return `
                <div class="kanban-card" draggable="true" data-id="${esc(p.id)}">
                  <div class="kanban-card-title">${esc(p.name)}</div>
                  <div class="kanban-card-sub">${esc(p.category || "Negócio local")} · ${esc(p.region || "")}</div>
                  <div class="badges-row">
                    ${(p.offers || []).map((o) => `<span class="badge badge-blue">${OFFER_LABELS[o] || o}</span>`).join("")}
                    ${renderWebsiteBadge(p)}
                    ${p.instagram?.weakBio === "yes" ? '<span class="badge badge-purple">Bio fraca</span>' : ""}
                    ${fu ? `<span class="badge ${fu.cls}">${esc(fu.label)}</span>` : ""}
                  </div>
                  <div class="kanban-card-foot">
                    <span class="value-tag">${formatMoney(p.estimatedValue || 350)}</span>
                    <div class="row-actions">
                      ${nextStage ? `<button type="button" class="btn btn-secondary btn-xs btn-advance-stage" data-id="${esc(p.id)}" data-next-stage="${esc(nextStage.id)}" title="Avançar para ${esc(nextStage.name)}">Avançar →</button>` : ""}
                    </div>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }).join("");

    attachKanbanDragEvents();
  } else {
    kanbanEl.classList.add("hidden");
    listEl.classList.remove("hidden");

    if (items.length === 0) {
      listEl.innerHTML = '<div class="empty-state"><p>Nenhum prospect no CRM para os filtros atuais.</p></div>';
      return;
    }

    listEl.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Empresa</th>
            <th>Etapa</th>
            <th>Ofertas</th>
            <th>Valor</th>
            <th>Follow-up</th>
            <th>Telefone</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${items.map((p) => {
            const fu = followUpStatus(p.nextFollowUpDate);
            return `
              <tr>
                <td>
                  <strong>${esc(p.name)}</strong><br/>
                  <span class="muted small">${esc(p.category || "")} · ${esc(p.region || "")}</span>
                </td>
                <td>
                  <select class="list-stage-select" data-id="${esc(p.id)}">
                    ${state.stages.map((st) => `<option value="${esc(st.id)}" ${p.stageId === st.id ? "selected" : ""}>${esc(st.name)}</option>`).join("")}
                  </select>
                </td>
                <td>${(p.offers || []).map((o) => `<span class="badge badge-blue">${OFFER_LABELS[o] || o}</span>`).join(" ")}</td>
                <td><strong>${formatMoney(p.estimatedValue || 350)}</strong></td>
                <td>${fu ? `<span class="badge ${fu.cls}">${esc(fu.label)}</span>` : '<span class="muted">—</span>'}</td>
                <td>${esc(p.phone || "—")}</td>
                <td><button class="btn btn-secondary btn-xs btn-open-detail" data-id="${esc(p.id)}">Abrir</button></td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    `;
  }
}

function attachKanbanDragEvents() {
  let draggedId = null;
  document.querySelectorAll(".kanban-card").forEach((card) => {
    card.addEventListener("dragstart", (e) => {
      draggedId = card.dataset.id;
      e.dataTransfer.setData("text/plain", draggedId);
    });
  });

  document.querySelectorAll(".kanban-col").forEach((col) => {
    col.addEventListener("dragover", (e) => {
      e.preventDefault();
      col.classList.add("drag-over");
    });
    col.addEventListener("dragleave", () => col.classList.remove("drag-over"));
    col.addEventListener("drop", async (e) => {
      e.preventDefault();
      col.classList.remove("drag-over");
      const id = e.dataTransfer.getData("text/plain") || draggedId;
      const targetStageId = col.dataset.stageId;
      if (!id || !targetStageId) return;
      const prospect = state.prospects.find((p) => p.id === id);
      if (!prospect || prospect.stageId === targetStageId) return;
      try {
        await api("/api/prospects/" + encodeURIComponent(id), {
          method: "PATCH",
          body: JSON.stringify({ stageId: targetStageId })
        });
        await loadState();
        showToast("Etapa atualizada!", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
}

/* ==================== ABA 4: CONFIGURAÇÕES ==================== */
function renderSettingsSection() {
  const mgr = document.getElementById("stages-manager");
  mgr.innerHTML = state.stages.map((st, idx) => {
    const count = state.prospects.filter((p) => p.status === "approved" && p.stageId === st.id).length;
    return `
      <div class="stage-row" data-stage-id="${esc(st.id)}">
        <span class="stage-order-tag">#${idx + 1}</span>
        <input type="color" class="st-color" value="${esc(st.color || "#2563eb")}" />
        <input type="text" class="st-name" value="${esc(st.name)}" />
        <span class="badge badge-gray" title="Leads nesta etapa">${count}</span>
        <button type="button" class="btn btn-secondary btn-xs btn-st-up" ${idx === 0 ? "disabled" : ""} title="Subir">↑</button>
        <button type="button" class="btn btn-secondary btn-xs btn-st-down" ${idx === state.stages.length - 1 ? "disabled" : ""} title="Descer">↓</button>
        <button type="button" class="btn btn-primary btn-xs btn-st-save">Salvar</button>
        <button type="button" class="btn btn-danger-outline btn-xs btn-st-del" ${state.stages.length <= 1 ? "disabled" : ""} title="Remover etapa">✕</button>
      </div>
    `;
  }).join("");

  document.getElementById("set-default-region").value = state.settings.defaultRegion || "";
  document.getElementById("set-default-radius").value = String(state.settings.defaultRadiusKm || 5);
  document.getElementById("set-gplaces-key").value = "";

  const hint = document.getElementById("gplaces-status-hint");
  if (state.settings.hasGooglePlacesApiKey) {
    hint.innerHTML = `<strong style="color:#166534;">Chave configurada (${esc(state.settings.googlePlacesApiKeyPreview)})</strong>. Você já pode selecionar "Google Places API" na aba Buscar Empresas.`;
  } else {
    hint.textContent = "Nenhuma chave configurada. Com ela, a busca puxa automaticamente nota, nº de avaliações, fotos, horários, descrição e link direto do Google Maps.";
  }
}

/* ==================== MODAL DETALHE PROSPECT ==================== */
function buildPitchDraft(p) {
  const gaps = [];
  const site = websiteStatusOf(p);
  if (site === "none") {
    gaps.push("não há um site próprio");
  } else if (site === "social_or_linktree") {
    gaps.push("o link atual aponta só para rede social ou Linktree em vez de um site próprio");
  }
  if (p.gbp?.hoursStatus === "absent") gaps.push("os horários de funcionamento não estão cadastrados");
  if (p.gbp?.descriptionStatus === "absent") gaps.push("falta uma descrição otimizada com palavras-chave do serviço");
  if (p.instagram?.weakBio === "yes") gaps.push("a bio do Instagram pode converter muito mais");

  const gapText = gaps.length > 0
    ? "Notei que " + gaps.slice(0, 2).join(" e ") + "."
    : "Vi alguns pontos rápidos de otimização no perfil de vocês no Google Maps.";

  return `Olá! Tudo bem? Vi a ${p.name} aqui no Google Maps (${p.region || "na região"}).

Recentemente o Google lançou o "Ask Maps" com o Gemini, que passou a recomendar empresas com base no nível de otimização do Google Meu Negócio. ${gapText}

Faço um pacote pontual de otimização completa do Google Meu Negócio (R$ 350) — e, se fizer sentido, já conecto com um site rápido para captar clientes direto no WhatsApp. Posso te mandar um print rápido com os 3 ajustes que fariam diferença pra vocês?`;
}

function checklistRow(stateName, label) {
  const cls = stateName === "ok" ? "check-ok" : stateName === "miss" ? "check-miss" : "check-unknown";
  const icon = stateName === "ok" ? "✓" : stateName === "miss" ? "•" : "–";
  const suffix = stateName === "unverified" ? " — não verificado" : "";
  return `<div class="check-item ${cls}">${icon} ${esc(label + suffix)}</div>`;
}

function renderGbpChecklist(p) {
  const gbp = p.gbp || {};
  const site = websiteStatusOf(p);
  const siteState = site === "website" ? "ok" : site === "unverified" ? "unverified" : "miss";
  const siteLabel = site === "none"
    ? "Sem site próprio (confirmado)"
    : site === "social_or_linktree"
      ? "Só rede social ou Linktree"
      : "Site próprio conectado ao perfil";
  const hoursState = gbp.hoursStatus === "present" ? "ok" : gbp.hoursStatus === "absent" ? "miss" : "unverified";
  const descState = gbp.descriptionStatus === "present" ? "ok" : gbp.descriptionStatus === "absent" ? "miss" : "unverified";
  let photoState = "unverified";
  let photoLabel = "Pelo menos 5 fotos no perfil";
  if (gbp.photoStatus === "ok") {
    photoState = "ok";
    photoLabel = gbp.photoCountCapped
      ? `Pelo menos ${gbp.photoCount} fotos (a busca traz no máximo 10)`
      : "Pelo menos 5 fotos no perfil";
  } else if (gbp.photoStatus === "few") {
    photoState = "miss";
    photoLabel = Number(gbp.photoCount) === 0 ? "Sem fotos no perfil (confirmado)" : "Poucas fotos no perfil (confirmado)";
  }
  const reviewState = gbp.reviewCount === null || gbp.reviewCount === undefined || gbp.reviewCount === ""
    ? "unverified"
    : (Number(gbp.reviewCount) >= 15 ? "ok" : "miss");
  const ratingState = gbp.rating === null || gbp.rating === undefined || gbp.rating === ""
    ? "unverified"
    : (Number(gbp.rating) >= 4.4 ? "ok" : "miss");
  return [
    checklistRow(siteState, siteLabel),
    checklistRow(hoursState, hoursState === "miss" ? "Sem horários cadastrados (confirmado)" : "Horários de funcionamento preenchidos"),
    checklistRow(descState, descState === "miss" ? "Sem descrição otimizada (confirmado)" : "Descrição otimizada para buscas e Ask Maps (Gemini)"),
    checklistRow(photoState, photoLabel),
    checklistRow(reviewState, reviewState === "miss" ? "Poucas avaliações no Google" : "Base consistente de avaliações (15+)"),
    checklistRow(ratingState, ratingState === "miss" ? "Nota abaixo de 4,4 no Google" : "Nota a partir de 4,4")
  ].join("");
}

function openProspectModal(id) {
  const p = state.prospects.find((x) => x.id === id);
  if (!p) return;
  state.activeProspectId = id;

  document.getElementById("pm-name").textContent = p.name;
  const sc = document.getElementById("pm-score");
  sc.textContent = "Score " + (p.opportunityScore ?? 0);
  sc.className = "score-pill " + scoreClass(p.opportunityScore, p.lowInformation);
  sc.title = scoreTitle(p);
  document.getElementById("pm-subtitle").textContent = [p.category, p.region].filter(Boolean).join(" · ");
  document.getElementById("pm-score-note").textContent = p.lowInformation
    ? "Pouca informação verificada — o score não sobe por dado que a busca não trouxe."
    : ((p.opportunityScore || 0) > 0 ? "O score soma só deficiência confirmada." : "Nenhuma deficiência confirmada.");
  const reasons = p.opportunityReasons || [];
  const unverified = p.unverifiedItems || [];
  const hints = p.offerHints || [];
  document.getElementById("pm-reasons").innerHTML = `
    <div><strong>Deficiências confirmadas:</strong> ${reasons.length ? esc(reasons.join(" · ")) : "nenhuma"}</div>
    <div><strong>Não verificado:</strong> ${unverified.length ? esc(unverified.join(", ")) : "nenhum item"}</div>
    ${hints.length ? `<div class="offer-hint">${hints.map((hint) => esc(hint)).join(" ")}</div>` : ""}
  `;

  document.getElementById("pm-links").innerHTML = `
    <a class="ext-link" href="${esc(p.googleMapsUrl)}" target="_blank" rel="noopener">Abrir no Google Maps ↗</a>
    <a class="ext-link" href="${esc(instagramSearchUrl(p))}" target="_blank" rel="noopener">Abrir / Buscar Instagram ↗</a>
    ${p.website ? `<a class="ext-link" href="${esc(p.website)}" target="_blank" rel="noopener">Abrir site atual ↗</a>` : ""}
  `;

  const stageSel = document.getElementById("pm-stage");
  stageSel.innerHTML =
    (p.status !== "approved" ? '<option value="">(Ainda na Fila de Revisão)</option>' : "") +
    state.stages.map((st) => `<option value="${esc(st.id)}" ${p.stageId === st.id ? "selected" : ""}>${esc(st.name)}</option>`).join("");

  document.getElementById("pm-followup").value = p.nextFollowUpDate || "";
  document.getElementById("pm-value").value = p.estimatedValue ?? 350;
  document.getElementById("pm-phone").value = p.phone || "";
  document.getElementById("pm-email").value = p.email || "";
  document.getElementById("pm-website-status").value = websiteStatusOf(p);
  document.getElementById("pm-website").value = p.website || "";
  document.getElementById("pm-address").value = p.address || "";

  document.getElementById("pm-rating").value = p.gbp?.rating ?? "";
  document.getElementById("pm-reviews").value = p.gbp?.reviewCount ?? "";
  document.getElementById("pm-photos").value = p.gbp?.photoStatus === "unverified" ? "" : (p.gbp?.photoCount ?? "");
  document.getElementById("pm-photos-status").value = p.gbp?.photoStatus === "few" ? "few" : (p.gbp?.photoStatus === "ok" ? "count" : "unverified");
  document.getElementById("pm-hours-status").value = p.gbp?.hoursStatus || "unverified";
  document.getElementById("pm-description-status").value = p.gbp?.descriptionStatus || "unverified";
  document.getElementById("pm-hours").value = p.gbp?.openingHours || "";
  document.getElementById("pm-description").value = p.gbp?.description || "";

  document.getElementById("pm-ig-handle").value = p.instagram?.handle || "";
  document.getElementById("pm-ig-bio").value = p.instagram?.weakBio || "unknown";
  document.getElementById("pm-ig-active").value = p.instagram?.consistentActivity || "unknown";
  document.getElementById("pm-notes").value = p.notes || "";

  const offersSet = new Set(p.offers || []);
  document.querySelectorAll('#pm-offers input[type="checkbox"]').forEach((cb) => {
    cb.checked = offersSet.has(cb.value);
  });

  document.getElementById("pm-gbp-checklist").innerHTML = renderGbpChecklist(p);
  document.getElementById("pm-pitch").value = buildPitchDraft(p);

  const histEl = document.getElementById("pm-history-list");
  const history = p.history || [];
  histEl.innerHTML = history.length === 0
    ? '<div class="muted small">Nenhum contato registrado ainda.</div>'
    : history.map((h) => `
      <div class="history-item">
        <div class="history-head">
          <strong>${esc(CHANNEL_LABELS[h.channel] || h.channel)}</strong>
          <span>${esc(formatDateTime(h.createdAt))}</span>
        </div>
        <div>${esc(h.summary)}</div>
      </div>
    `).join("");

  document.getElementById("prospect-modal").classList.remove("hidden");
}

function closeProspectModal() {
  state.activeProspectId = null;
  document.getElementById("prospect-modal").classList.add("hidden");
}

function renderAll() {
  renderSidebarStats();
  renderSearchSection();
  renderReviewSection();
  renderCrmSection();
  renderSettingsSection();
}

/* ==================== EVENT LISTENERS ==================== */
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => setTab(btn.dataset.tab));
});

// Chips rápidos de nicho
document.querySelectorAll(".chip-btn[data-niche]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.getElementById("search-niche").value = btn.dataset.niche;
  });
});

// Buscas recentes
document.getElementById("recent-searches").addEventListener("click", (e) => {
  const btn = e.target.closest(".recent-search-btn");
  if (!btn) return;
  document.getElementById("search-region").value = btn.dataset.region;
  document.getElementById("search-niche").value = btn.dataset.niche;
  document.getElementById("search-form").requestSubmit();
});

// Submit busca
document.getElementById("search-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const region = document.getElementById("search-region").value.trim();
  const niche = document.getElementById("search-niche").value.trim();
  const radiusKm = Number(document.getElementById("search-radius").value || 5);
  const source = document.getElementById("search-source").value;
  const submitBtn = document.getElementById("btn-search-submit");

  submitBtn.disabled = true;
  submitBtn.textContent = "Buscando...";
  try {
    const res = await api("/api/search", {
      method: "POST",
      body: JSON.stringify({ region, niche, radiusKm, source })
    });
    state.searchResults = res.results || [];
    state.searchMeta = {
      geo: res.geo,
      sourceNote: res.sourceNote,
      resultCount: res.resultCount,
      resultLimit: res.resultLimit,
      limitReached: res.limitReached,
      limitNote: res.limitNote
    };
    await loadState();
    const limitBit = res.limitReached ? " Limite da fonte atingido." : "";
    showToast(`${state.searchResults.length} resultados · ${res.sourceNote || "fonte não informada"}.${limitBit}`, "success");
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Buscar empresas";
  }
});

// Filtros da busca
["sf-website", "sf-gmn", "sf-text"].forEach((id) => {
  document.getElementById(id).addEventListener("input", renderSearchSection);
  document.getElementById(id).addEventListener("change", renderSearchSection);
});

// Importar todos filtrados
document.getElementById("btn-import-filtered").addEventListener("click", async () => {
  const toImport = getFilteredSearchResults().filter((p) => !p.alreadySaved);
  if (toImport.length === 0) {
    showToast("Todas as empresas filtradas já estão salvas.");
    return;
  }
  try {
    const res = await api("/api/prospects/import", {
      method: "POST",
      body: JSON.stringify({ prospects: toImport, autoApprove: false })
    });
    const importedExt = new Set(toImport.map((p) => p.externalId));
    state.searchResults.forEach((p) => {
      if (importedExt.has(p.externalId)) p.alreadySaved = true;
    });
    await loadState();
    showToast(`${res.addedCount} empresas enviadas para a Fila de Revisão!`, "success");
  } catch (err) {
    showToast(err.message, "error");
  }
});

// Ações em cada card de busca
document.getElementById("search-results-list").addEventListener("click", async (e) => {
  const revBtn = e.target.closest(".btn-send-review");
  const appBtn = e.target.closest(".btn-send-approve");
  if (!revBtn && !appBtn) return;

  const ext = (revBtn || appBtn).dataset.ext;
  const item = state.searchResults.find((p) => p.externalId === ext);
  if (!item) return;

  try {
    await api("/api/prospects/import", {
      method: "POST",
      body: JSON.stringify({ prospects: [item], autoApprove: Boolean(appBtn) })
    });
    item.alreadySaved = true;
    await loadState();
    showToast(appBtn ? "Aprovado direto para Etapa 1 do CRM!" : "Enviado para a Fila de Revisão!", "success");
  } catch (err) {
    showToast(err.message, "error");
  }
});

// Sub-abas da Fila de Revisão
document.querySelectorAll("[data-review-mode]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.reviewMode = btn.dataset.reviewMode;
    document.querySelectorAll("[data-review-mode]").forEach((b) => b.classList.toggle("active", b === btn));
    renderReviewSection();
  });
});

["rf-website", "rf-weak-bio", "rf-ig-active", "rf-text"].forEach((id) => {
  document.getElementById(id).addEventListener("input", renderReviewSection);
  document.getElementById(id).addEventListener("change", renderReviewSection);
});

// Ações inline na Fila de Revisão
document.getElementById("review-list").addEventListener("change", async (e) => {
  const el = e.target;
  const id = el.dataset.id;
  if (!id) return;
  let payload = null;
  if (el.classList.contains("rq-ig-handle")) payload = { instagram: { handle: el.value } };
  if (el.classList.contains("rq-weak-bio")) payload = { instagram: { weakBio: el.value } };
  if (el.classList.contains("rq-ig-active")) payload = { instagram: { consistentActivity: el.value } };
  if (!payload) return;

  try {
    await api("/api/prospects/" + encodeURIComponent(id), {
      method: "PATCH",
      body: JSON.stringify(payload)
    });
    await loadState();
  } catch (err) {
    showToast(err.message, "error");
  }
});

document.getElementById("review-list").addEventListener("click", async (e) => {
  const offerBtn = e.target.closest(".offer-toggle");
  if (offerBtn) {
    const id = offerBtn.dataset.id;
    const code = offerBtn.dataset.offer;
    const p = state.prospects.find((x) => x.id === id);
    if (!p) return;
    const next = new Set(p.offers || []);
    if (next.has(code)) next.delete(code); else next.add(code);
    try {
      await api("/api/prospects/" + encodeURIComponent(id), {
        method: "PATCH",
        body: JSON.stringify({ offers: Array.from(next) })
      });
      await loadState();
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }

  const appBtn = e.target.closest(".btn-approve");
  if (appBtn) {
    try {
      await api("/api/prospects/" + encodeURIComponent(appBtn.dataset.id) + "/approve", { method: "POST" });
      await loadState();
      showToast("Prospect aprovado! Movido para Etapa 1 (Primeiro contato).", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }

  const rejBtn = e.target.closest(".btn-reject");
  if (rejBtn) {
    const reason = prompt("Motivo da rejeição (opcional):", "") ?? "";
    try {
      await api("/api/prospects/" + encodeURIComponent(rejBtn.dataset.id) + "/reject", {
        method: "POST",
        body: JSON.stringify({ reason })
      });
      await loadState();
      showToast("Prospect rejeitado.");
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }

  const resBtn = e.target.closest(".btn-restore");
  if (resBtn) {
    try {
      await api("/api/prospects/" + encodeURIComponent(resBtn.dataset.id) + "/restore", { method: "POST" });
      await loadState();
      showToast("Prospect devolvido para a Fila de Revisão.", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }

  const detBtn = e.target.closest(".btn-open-detail");
  if (detBtn) {
    openProspectModal(detBtn.dataset.id);
  }
});

// CRM view switch & filters
document.querySelectorAll("[data-crm-view]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.crmView = btn.dataset.crmView;
    document.querySelectorAll("[data-crm-view]").forEach((b) => b.classList.toggle("active", b === btn));
    renderCrmSection();
  });
});

["cf-offer", "cf-followup", "cf-website", "cf-text"].forEach((id) => {
  document.getElementById(id).addEventListener("input", renderCrmSection);
  document.getElementById(id).addEventListener("change", renderCrmSection);
});

// CRM Kanban & List click actions
document.getElementById("crm-kanban-view").addEventListener("click", async (e) => {
  const advBtn = e.target.closest(".btn-advance-stage");
  if (advBtn) {
    e.stopPropagation();
    try {
      await api("/api/prospects/" + encodeURIComponent(advBtn.dataset.id), {
        method: "PATCH",
        body: JSON.stringify({ stageId: advBtn.dataset.nextStage })
      });
      await loadState();
      showToast("Prospect avançou de etapa!", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }
  const card = e.target.closest(".kanban-card");
  if (card) openProspectModal(card.dataset.id);
});

document.getElementById("crm-list-view").addEventListener("click", (e) => {
  const btn = e.target.closest(".btn-open-detail");
  if (btn) openProspectModal(btn.dataset.id);
});

document.getElementById("crm-list-view").addEventListener("change", async (e) => {
  const sel = e.target.closest(".list-stage-select");
  if (!sel) return;
  try {
    await api("/api/prospects/" + encodeURIComponent(sel.dataset.id), {
      method: "PATCH",
      body: JSON.stringify({ stageId: sel.value })
    });
    await loadState();
    showToast("Etapa atualizada!", "success");
  } catch (err) {
    showToast(err.message, "error");
  }
});

// Modal Detalhe do Prospect
document.getElementById("pm-website-status").addEventListener("change", () => {
  const value = document.getElementById("pm-website-status").value;
  if (value === "none" || value === "unverified") document.getElementById("pm-website").value = "";
});
document.getElementById("pm-hours-status").addEventListener("change", () => {
  if (document.getElementById("pm-hours-status").value === "absent") document.getElementById("pm-hours").value = "";
});
document.getElementById("pm-description-status").addEventListener("change", () => {
  if (document.getElementById("pm-description-status").value === "absent") document.getElementById("pm-description").value = "";
});
document.getElementById("pm-hours").addEventListener("input", () => {
  if (document.getElementById("pm-hours").value.trim()) document.getElementById("pm-hours-status").value = "present";
});
document.getElementById("pm-description").addEventListener("input", () => {
  if (document.getElementById("pm-description").value.trim()) document.getElementById("pm-description-status").value = "present";
});
document.getElementById("pm-photos").addEventListener("input", () => {
  if (document.getElementById("pm-photos").value !== "") document.getElementById("pm-photos-status").value = "count";
});

document.getElementById("pm-close").addEventListener("click", closeProspectModal);
document.getElementById("pm-cancel").addEventListener("click", closeProspectModal);

document.getElementById("pm-copy-pitch").addEventListener("click", async () => {
  const txt = document.getElementById("pm-pitch").value;
  try {
    await navigator.clipboard.writeText(txt);
    showToast("Rascunho copiado!", "success");
  } catch (_) {
    document.getElementById("pm-pitch").select();
    document.execCommand("copy");
    showToast("Rascunho copiado!", "success");
  }
});

document.getElementById("pm-save").addEventListener("click", async () => {
  const id = state.activeProspectId;
  if (!id) return;
  const offers = Array.from(document.querySelectorAll('#pm-offers input[type="checkbox"]:checked')).map((cb) => cb.value);
  const stageVal = document.getElementById("pm-stage").value;

  const payload = {
    nextFollowUpDate: document.getElementById("pm-followup").value,
    estimatedValue: Number(document.getElementById("pm-value").value || 0),
    offers,
    phone: document.getElementById("pm-phone").value,
    email: document.getElementById("pm-email").value,
    website: document.getElementById("pm-website").value,
    websiteStatus: document.getElementById("pm-website-status").value,
    address: document.getElementById("pm-address").value,
    notes: document.getElementById("pm-notes").value,
    gbp: {
      rating: document.getElementById("pm-rating").value,
      reviewCount: document.getElementById("pm-reviews").value,
      photoCount: document.getElementById("pm-photos").value,
      photoStatus: document.getElementById("pm-photos-status").value,
      openingHours: document.getElementById("pm-hours").value,
      hoursStatus: document.getElementById("pm-hours-status").value,
      description: document.getElementById("pm-description").value,
      descriptionStatus: document.getElementById("pm-description-status").value
    },
    instagram: {
      handle: document.getElementById("pm-ig-handle").value,
      weakBio: document.getElementById("pm-ig-bio").value,
      consistentActivity: document.getElementById("pm-ig-active").value
    }
  };
  if (stageVal) payload.stageId = stageVal;

  try {
    await api("/api/prospects/" + encodeURIComponent(id), {
      method: "PATCH",
      body: JSON.stringify(payload)
    });
    await loadState();
    openProspectModal(id);
    showToast("Alterações salvas!", "success");
  } catch (err) {
    showToast(err.message, "error");
  }
});

document.getElementById("pm-history-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = state.activeProspectId;
  if (!id) return;
  const channel = document.getElementById("pm-hist-channel").value;
  const summary = document.getElementById("pm-hist-summary").value.trim();
  if (!summary) return;
  try {
    await api("/api/prospects/" + encodeURIComponent(id) + "/history", {
      method: "POST",
      body: JSON.stringify({ channel, summary })
    });
    document.getElementById("pm-hist-summary").value = "";
    await loadState();
    openProspectModal(id);
    showToast("Contato registrado!", "success");
  } catch (err) {
    showToast(err.message, "error");
  }
});

document.getElementById("pm-delete").addEventListener("click", async () => {
  const id = state.activeProspectId;
  if (!id) return;
  if (!confirm("Excluir este prospect permanentemente?")) return;
  try {
    await api("/api/prospects/" + encodeURIComponent(id), { method: "DELETE" });
    closeProspectModal();
    await loadState();
    showToast("Prospect excluído.");
  } catch (err) {
    showToast(err.message, "error");
  }
});

// Modal Cadastro Manual
function openManualModal(defaultDest = "review") {
  document.getElementById("manual-form").reset();
  document.getElementById("mm-region").value = state.settings.defaultRegion || "";
  document.getElementById("mm-dest").value = defaultDest;
  document.getElementById("manual-modal").classList.remove("hidden");
}
function closeManualModal() {
  document.getElementById("manual-modal").classList.add("hidden");
}
document.getElementById("btn-open-manual").addEventListener("click", () => openManualModal("review"));
document.getElementById("btn-new-crm-lead").addEventListener("click", () => openManualModal("approved"));
document.getElementById("mm-close").addEventListener("click", closeManualModal);
document.getElementById("mm-cancel").addEventListener("click", closeManualModal);

document.getElementById("manual-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    name: document.getElementById("mm-name").value.trim(),
    region: document.getElementById("mm-region").value.trim(),
    category: document.getElementById("mm-category").value.trim(),
    phone: document.getElementById("mm-phone").value.trim(),
    website: document.getElementById("mm-website").value.trim(),
    websiteStatus: document.getElementById("mm-website-status").value,
    instagram: { handle: document.getElementById("mm-instagram").value.trim() },
    status: document.getElementById("mm-dest").value
  };
  try {
    await api("/api/prospects", { method: "POST", body: JSON.stringify(payload) });
    closeManualModal();
    await loadState();
    showToast("Empresa cadastrada!", "success");
  } catch (err) {
    showToast(err.message, "error");
  }
});

// Configurações: Etapas do CRM
document.getElementById("stages-manager").addEventListener("click", async (e) => {
  const row = e.target.closest(".stage-row");
  if (!row) return;
  const stageId = row.dataset.stageId;
  const idx = state.stages.findIndex((s) => s.id === stageId);
  if (idx === -1) return;

  if (e.target.closest(".btn-st-save")) {
    const name = row.querySelector(".st-name").value.trim();
    const color = row.querySelector(".st-color").value;
    try {
      await api("/api/stages/" + encodeURIComponent(stageId), {
        method: "PATCH",
        body: JSON.stringify({ name, color })
      });
      await loadState();
      showToast("Etapa atualizada!", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }

  if (e.target.closest(".btn-st-up") && idx > 0) {
    const ids = state.stages.map((s) => s.id);
    [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
    await api("/api/stages/reorder", { method: "POST", body: JSON.stringify({ orderedIds: ids }) });
    await loadState();
    showToast("Ordem atualizada!", "success");
    return;
  }

  if (e.target.closest(".btn-st-down") && idx < state.stages.length - 1) {
    const ids = state.stages.map((s) => s.id);
    [ids[idx], ids[idx + 1]] = [ids[idx + 1], ids[idx]];
    await api("/api/stages/reorder", { method: "POST", body: JSON.stringify({ orderedIds: ids }) });
    await loadState();
    showToast("Ordem atualizada!", "success");
    return;
  }

  if (e.target.closest(".btn-st-del")) {
    if (!confirm("Remover esta etapa? Prospects nela serão movidos para a primeira etapa disponível.")) return;
    try {
      await api("/api/stages/" + encodeURIComponent(stageId), { method: "DELETE" });
      await loadState();
      showToast("Etapa removida.");
    } catch (err) {
      showToast(err.message, "error");
    }
  }
});

document.getElementById("add-stage-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = document.getElementById("new-stage-name").value.trim();
  const color = document.getElementById("new-stage-color").value;
  if (!name) return;
  try {
    await api("/api/stages", { method: "POST", body: JSON.stringify({ name, color }) });
    document.getElementById("new-stage-name").value = "";
    await loadState();
    showToast("Nova etapa adicionada!", "success");
  } catch (err) {
    showToast(err.message, "error");
  }
});

// Configurações: API & defaults
document.getElementById("settings-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    defaultRegion: document.getElementById("set-default-region").value.trim(),
    defaultRadiusKm: Number(document.getElementById("set-default-radius").value || 5)
  };
  const key = document.getElementById("set-gplaces-key").value.trim();
  if (key) payload.googlePlacesApiKey = key;

  try {
    await api("/api/settings", { method: "PATCH", body: JSON.stringify(payload) });
    await loadState();
    showToast("Configurações salvas!", "success");
  } catch (err) {
    showToast(err.message, "error");
  }
});

document.getElementById("btn-clear-gkey").addEventListener("click", async () => {
  try {
    await api("/api/settings", { method: "PATCH", body: JSON.stringify({ googlePlacesApiKey: "" }) });
    await loadState();
    showToast("Chave da Google Places API removida.");
  } catch (err) {
    showToast(err.message, "error");
  }
});

// Inicialização
loadState()
  .then(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    if (tab && ["search", "review", "crm", "settings"].includes(tab)) {
      setTab(tab);
    }
    if (params.get("openFirst") === "1") {
      const firstApproved = state.prospects.find((p) => p.status === "approved");
      if (firstApproved) openProspectModal(firstApproved.id);
    }
    if (params.get("autorun") === "1") {
      if (params.get("region")) document.getElementById("search-region").value = params.get("region");
      if (params.get("niche") !== null) document.getElementById("search-niche").value = params.get("niche");
      if (params.get("radius")) document.getElementById("search-radius").value = params.get("radius");
      document.getElementById("search-form").requestSubmit();
    }
  })
  .catch((err) => showToast("Erro ao carregar sistema: " + err.message, "error"));
