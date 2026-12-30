let currentImages = [];
let currentName = "Пользовательский кейс";

const weightsLib = window.CohleidoscopeWeights || (() => {
  const KEYS = ["alpha", "beta", "gamma"];
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const parseToPct = (raw) => {
    if (typeof raw === "number" && Number.isFinite(raw)) return clamp(Math.round(raw * 100), 0, 100);
    const normalized = String(raw ?? "").trim().replace(",", ".");
    if (!normalized) return null;
    const num = Number(normalized);
    return Number.isFinite(num) ? clamp(Math.round(num * 100), 0, 100) : null;
  };
  const formatFromPct = (pct) => (clamp(Math.round(pct), 0, 100) / 100).toFixed(2);
  const balanceWeights = (state, locked, changedKey, rawNewValue, isPct = false) => {
    if (KEYS.filter((k) => Boolean(locked[k])).length >= 3) return { ...state, lockedAll: true, changed: false };
    const next = { alpha: Math.round(state.alpha), beta: Math.round(state.beta), gamma: Math.round(state.gamma) };
    const parsed = isPct ? clamp(Math.round(Number(rawNewValue)), 0, 100) : parseToPct(rawNewValue);
    if (parsed === null || Number.isNaN(parsed)) return { ...next, lockedAll: false, changed: false };
    const otherLockedSum = KEYS.reduce((s, k) => (k !== changedKey && locked[k] ? s + next[k] : s), 0);
    const newVal = clamp(parsed, 0, clamp(100 - otherLockedSum, 0, 100));
    next[changedKey] = newVal;
    const freeKeys = KEYS.filter((k) => k !== changedKey && !locked[k]);
    const rem = 100 - newVal - otherLockedSum;
    if (freeKeys.length === 1) {
      next[freeKeys[0]] = rem;
    } else if (freeKeys.length === 2) {
      const [kA, kB] = freeKeys;
      const sumFree = next[kA] + next[kB];
      const newA = sumFree > 0 ? Math.round((rem * next[kA]) / sumFree) : Math.floor(rem / 2);
      next[kA] = newA;
      next[kB] = rem - newA;
    }
    return { ...next, lockedAll: false, changed: true };
  };
  return { parseToPct, formatFromPct, balanceWeights };
})();

const { parseToPct, formatFromPct, balanceWeights } = weightsLib;

const PRESETS = {
  balanced: { tau: 0.20, alpha: 0.40, beta: 0.30, gamma: 0.30 },
  quick_wins: { tau: 0.20, alpha: 0.25, beta: 0.15, gamma: 0.60 },
  focus_final: { tau: 0.20, alpha: 0.25, beta: 0.60, gamma: 0.15 },
  strict_links: { tau: 0.35, alpha: 0.50, beta: 0.25, gamma: 0.25 },
};

const STATUS_LABELS = {
  0: "s=0 · Текущее",
  1: "s=1 · Промежуточное",
  2: "s=2 · Целевое",
};

let weightStatePct = { alpha: 40, beta: 30, gamma: 30 };
let weightLocks = { alpha: false, beta: false, gamma: false };

function parseDecimal(raw, fallback = 0) {
  const normalized = String(raw ?? "").trim().replace(",", ".");
  const val = Number(normalized);
  return Number.isFinite(val) ? val : fallback;
}

function syncWeightsUI() {
  const lockedCount = ["alpha", "beta", "gamma"].filter((k) => weightLocks[k]).length;
  const lockedAll = lockedCount >= 3;

  for (const key of ["alpha", "beta", "gamma"]) {
    const input = document.getElementById(key);
    const range = document.getElementById(`${key}Range`);
    const btn = document.querySelector(`.btn-lock[data-key="${key}"]`);
    const formatted = formatFromPct(weightStatePct[key]);

    if (input) {
      input.value = formatted;
      input.disabled = lockedAll;
    }
    if (range) {
      range.value = formatted;
      range.disabled = lockedAll;
    }
    if (btn) {
      const isLocked = Boolean(weightLocks[key]);
      btn.setAttribute("aria-pressed", String(isLocked));
      btn.classList.toggle("is-locked", isLocked);
      btn.textContent = isLocked ? "🔒" : "🔓";
    }
  }

  const warning = document.getElementById("weightsLockWarning");
  if (warning) warning.hidden = !lockedAll;

  const sumPct = weightStatePct.alpha + weightStatePct.beta + weightStatePct.gamma;
  const sumEl = document.getElementById("weightsSum");
  if (sumEl) {
    sumEl.textContent = `Сумма: ${(sumPct / 100).toFixed(2)}`;
    sumEl.classList.toggle("is-invalid", sumPct !== 100);
  }
}

function resetLocks() {
  weightLocks = { alpha: false, beta: false, gamma: false };
  syncWeightsUI();
}

function setActivePresetButton(presetKey) {
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.preset === presetKey);
  });
}

function applyPreset(presetKey, autoRun = true) {
  const p = PRESETS[presetKey];
  if (!p) return;
  document.getElementById("tau").value = p.tau.toFixed(2);
  weightStatePct = {
    alpha: Math.round(p.alpha * 100),
    beta: Math.round(p.beta * 100),
    gamma: Math.round(p.gamma * 100),
  };
  weightLocks = { alpha: false, beta: false, gamma: false };
  syncWeightsUI();
  setActivePresetButton(presetKey);
  if (autoRun && currentImages.length >= 2) {
    runAnalysis();
  }
}

function detectPresetFromInputs() {
  const tau = parseDecimal(document.getElementById("tau").value, NaN);
  const alpha = weightStatePct.alpha / 100;
  const beta = weightStatePct.beta / 100;
  const gamma = weightStatePct.gamma / 100;

  for (const [key, p] of Object.entries(PRESETS)) {
    if (
      Math.abs(tau - p.tau) < 1e-6 &&
      Math.abs(alpha - p.alpha) < 1e-6 &&
      Math.abs(beta - p.beta) < 1e-6 &&
      Math.abs(gamma - p.gamma) < 1e-6
    ) {
      setActivePresetButton(key);
      return;
    }
  }
  setActivePresetButton(null);
}

function handleWeightCommit(key, rawValue = null) {
  const input = document.getElementById(key);
  const sourceVal = rawValue !== null ? rawValue : input?.value;
  if (sourceVal === undefined) return;

  const lockedCount = ["alpha", "beta", "gamma"].filter((k) => weightLocks[k]).length;
  if (lockedCount >= 3) {
    syncWeightsUI();
    return;
  }

  const parsedPct = parseToPct(sourceVal);
  if (parsedPct === null) {
    syncWeightsUI();
    return;
  }

  const res = balanceWeights(weightStatePct, weightLocks, key, parsedPct, true);
  if (res.changed) {
    weightStatePct = { alpha: res.alpha, beta: res.beta, gamma: res.gamma };
  }
  syncWeightsUI();
  detectPresetFromInputs();
}

function renderImagesTable() {
  document.getElementById("imagesCount").textContent = `${currentImages.length} образов`;
  const tbody = document.querySelector("#imagesTable tbody");
  tbody.innerHTML = currentImages.map((img, idx) => `
    <tr>
      <td><b>${img.id}</b></td>
      <td>${img.title}</td>
      <td>${(img.semantic_tags || []).join(", ")}</td>
      <td>${(img.resource_tags || []).join(", ") || "—"}</td>
      <td><span class="status-pill s-${img.status}">${STATUS_LABELS[img.status] || img.status}</span></td>
      <td><button type="button" class="btn-del" onclick="removeImage(${idx})">Удалить</button></td>
    </tr>
  `).join("");
}

function removeImage(idx) {
  currentImages.splice(idx, 1);
  renderImagesTable();
  document.getElementById("statusMsg").textContent = "Карточка удалена. Нажмите «Запустить расчёт» для пересчёта.";
}

function buildInterpretation(out) {
  const box = document.getElementById("interpretationBox");
  box.className = "interpretation-box";

  const K = out.coherence_K;
  let modeTitle = "";
  let modeDesc = "";

  const resCount = {};
  for (const c of out.conflicts) {
    for (const r of c.shared_resources) {
      resCount[r] = (resCount[r] || 0) + 1;
    }
  }
  const topResEntry = Object.entries(resCount).sort((a, b) => b[1] - a[1])[0];
  const mainRes = topResEntry ? topResEntry[0] : null;

  if (K >= 0.7) {
    box.classList.add("level-high");
    modeTitle = `Параллельный план (индекс параллельности K = ${K.toFixed(3)})`;
    modeDesc = "Цели почти не делят одни и те же ресурсы — их можно запускать параллельно в порядке приоритета.";
  } else if (K >= 0.4) {
    box.classList.add("level-mid");
    modeTitle = `Смешанный план: частично по очереди (K = ${K.toFixed(3)})`;
    modeDesc = mainRes
      ? `Часть целей опирается на общий ресурс «${mainRes}». Запускайте шаги волнами по убыванию приоритета P(gᵢ).`
      : "Часть целей конкурирует за общие ресурсы. Выполняйте их волнами по убыванию приоритета P(gᵢ).";
  } else {
    box.classList.add("level-low");
    modeTitle = `Последовательный план: шаг за шагом (K = ${K.toFixed(3)})`;
    modeDesc = mainRes
      ? `Все ключевые цели используют общий ресурс «${mainRes}», поэтому их выгоднее выполнять не одновременно, а строго по очереди — ниже готовый порядок шагов.`
      : "Цели плотно пересекаются по ресурсам, поэтому алгоритм выстроил их в строгую очередь по приоритету P(gᵢ).";
  }

  let stepsHtml = "";
  if (out.goals.length) {
    const items = out.goals.map((g, i) => {
      const resStr = g.resources.length ? ` <i>(ресурсы: ${g.resources.join(", ")})</i>` : "";
      return `<li><b>Шаг ${i + 1}</b> (P = ${g.priority.toFixed(3)}): ${g.title}${resStr}</li>`;
    }).join("");
    stepsHtml = `<ol style="margin:8px 0 8px 20px; display:grid; gap:4px;">${items}</ol>`;
  } else {
    stepsHtml = `<p style="margin-top:8px;"><b>Переходов не найдено:</b> при текущем пороге τ нет связей между образами. Снизьте τ или добавьте общие смысловые теги.</p>`;
  }

  const tipHtml = mainRes
    ? `<p style="margin-top:6px;"><b>Как ускорить план (поднять K):</b> разделите ресурс <i>«${mainRes}»</i> на независимые потоки или добавьте второй источник — тогда часть шагов можно будет вести параллельно.</p>`
    : `<p style="margin-top:6px;"><b>Ограничений по ресурсам нет:</b> все шаги независимы и готовы к одновременному запуску.</p>`;

  const brokenHtml = out.broken_edges && out.broken_edges.length
    ? `<p style="margin-top:4px; font-size:12px; color:#475569;">Для получения ацикличного маршрута (DAG) исключено слабых циклических рёбер: ${out.broken_edges.length}.</p>`
    : "";

  box.innerHTML = `
    <h3>${modeTitle}</h3>
    <p>${modeDesc}</p>
    ${stepsHtml}
    ${tipHtml}
    ${brokenHtml}
  `;
}

async function loadSeed(caseName) {
  const res = await fetch(`/api/seed/${caseName}`);
  const data = await res.json();
  currentName = data.name;
  currentImages = data.images.map(x => ({ ...x }));
  document.getElementById("tau").value = Number(data.params.tau).toFixed(2);
  weightStatePct = {
    alpha: Math.round(Number(data.params.alpha) * 100),
    beta: Math.round(Number(data.params.beta) * 100),
    gamma: Math.round(Number(data.params.gamma) * 100),
  };
  weightLocks = { alpha: false, beta: false, gamma: false };
  syncWeightsUI();
  detectPresetFromInputs();
  renderImagesTable();
  document.getElementById("statusMsg").textContent = `Загружен кейс: ${data.name} (${data.images.length} образов)`;
  await runAnalysis();
}

async function runAnalysis() {
  if (currentImages.length < 2) {
    document.getElementById("statusMsg").textContent = "Нужно минимум 2 карточки образов для расчёта.";
    return;
  }
  const tauVal = Math.min(1, Math.max(0, parseDecimal(document.getElementById("tau").value, 0.2)));
  const payload = {
    name: currentName,
    images: currentImages,
    params: {
      tau: tauVal,
      alpha: weightStatePct.alpha / 100,
      beta: weightStatePct.beta / 100,
      gamma: weightStatePct.gamma / 100,
    }
  };
  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json();
    document.getElementById("statusMsg").textContent = `Ошибка: ${JSON.stringify(err.detail)}`;
    return;
  }
  const out = await res.json();
  document.getElementById("mK").textContent = out.coherence_K.toFixed(3);
  document.getElementById("mGoals").textContent = out.goals.length;
  document.getElementById("mConflicts").textContent = `${out.conflict_pairs_C} / ${out.total_pairs_M}`;

  buildInterpretation(out);

  const seqBox = document.getElementById("sequenceBox");
  seqBox.innerHTML = out.sequence.map(id => {
    const found = currentImages.find(x => x.id === id);
    const label = found ? `${id}: ${found.title}` : id;
    return `<span class="seq-pill">${label}</span>`;
  }).join(" → ");

  const tbody = document.querySelector("#goalsTable tbody");
  tbody.innerHTML = out.goals.map(g => `
    <tr>
      <td><b>${g.rank}</b></td>
      <td>${g.id}</td>
      <td>${g.title}</td>
      <td>${g.weight.toFixed(3)}</td>
      <td>${g.maturity_score.toFixed(2)}</td>
      <td>${g.conflict_degree.toFixed(3)}</td>
      <td><b>${g.priority.toFixed(3)}</b></td>
      <td>${g.resources.join(", ")}</td>
    </tr>
  `).join("");

  const cList = document.getElementById("conflictsList");
  if (!out.conflicts.length) {
    cList.innerHTML = `<li style="background:#f0fdf4;border-color:#16a34a;">Конфликтов ресурсов не обнаружено.</li>`;
  } else {
    cList.innerHTML = out.conflicts.map(c =>
      `<li><b>${c.goal_a}</b> ↔ <b>${c.goal_b}</b> — пересечение по ресурсам: <i>${c.shared_resources.join(", ")}</i></li>`
    ).join("");
  }
}

document.getElementById("addImageForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const id = document.getElementById("newId").value.trim();
  const title = document.getElementById("newTitle").value.trim();
  const semantic = document.getElementById("newSemantic").value.split(",").map(s => s.trim()).filter(Boolean);
  const resources = document.getElementById("newResources").value.split(",").map(s => s.trim()).filter(Boolean);
  const status = parseInt(document.getElementById("newStatus").value, 10);

  if (!id || !title || !semantic.length) {
    document.getElementById("statusMsg").textContent = "Заполните ID, название и хотя бы один смысловой тег.";
    return;
  }
  if (currentImages.some(img => img.id === id)) {
    document.getElementById("statusMsg").textContent = `Карточка с ID "${id}" уже существует.`;
    return;
  }
  currentImages.push({
    id,
    title,
    description: "",
    semantic_tags: semantic,
    resource_tags: resources,
    status,
  });
  e.target.reset();
  renderImagesTable();
  document.getElementById("statusMsg").textContent = `Добавлена карточка "${id}: ${title}". Нажмите «Запустить расчёт».`;
});

document.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => applyPreset(btn.dataset.preset, true));
});

["alpha", "beta", "gamma"].forEach((key) => {
  const el = document.getElementById(key);
  const range = document.getElementById(`${key}Range`);
  if (el) {
    el.addEventListener("change", () => handleWeightCommit(key, el.value));
    el.addEventListener("blur", () => handleWeightCommit(key, el.value));
  }
  if (range) {
    range.addEventListener("input", () => handleWeightCommit(key, range.value));
    range.addEventListener("change", () => handleWeightCommit(key, range.value));
  }
});

document.querySelectorAll(".btn-lock").forEach((btn) => {
  btn.addEventListener("click", () => {
    const key = btn.dataset.key;
    weightLocks[key] = !weightLocks[key];
    syncWeightsUI();
  });
});

document.getElementById("btnResetLocks").addEventListener("click", resetLocks);

document.getElementById("tau").addEventListener("input", detectPresetFromInputs);
document.getElementById("tau").addEventListener("blur", () => {
  const el = document.getElementById("tau");
  const val = Math.min(1, Math.max(0, parseDecimal(el.value, 0.2)));
  el.value = val.toFixed(2);
  detectPresetFromInputs();
});

document.getElementById("btnLoadEdtech").addEventListener("click", () => loadSeed("edtech"));
document.getElementById("btnLoadReloc").addEventListener("click", () => loadSeed("relocation"));
document.getElementById("btnRun").addEventListener("click", runAnalysis);
window.addEventListener("DOMContentLoaded", () => {
  syncWeightsUI();
  loadSeed("edtech");
});
