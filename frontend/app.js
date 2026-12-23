let currentImages = [];
let currentName = "Пользовательский кейс";

const STATUS_LABELS = {
  0: "s=0 · Текущее",
  1: "s=1 · Промежуточное",
  2: "s=2 · Целевое",
};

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
  let levelTitle = "";
  let levelDesc = "";
  if (K >= 0.7) {
    box.classList.add("level-high");
    levelTitle = `Высокая согласованность плана (K = ${K.toFixed(3)})`;
    levelDesc = "Большинство целей можно выполнять параллельно без жёсткой конкуренции за одни и те же ресурсы.";
  } else if (K >= 0.4) {
    box.classList.add("level-mid");
    levelTitle = `Умеренная согласованность плана (K = ${K.toFixed(3)})`;
    levelDesc = "Часть целей конкурирует за общие ресурсы. Рекомендуется выстроить их по приоритету P(gᵢ) и развести по времени.";
  } else {
    box.classList.add("level-low");
    levelTitle = `Низкая согласованность / перегрузка ресурсами (K = ${K.toFixed(3)})`;
    levelDesc = "Цели сильно пересекаются по ресурсам. Одновременный запуск приведёт к узкому горлышку — нужна декомпозиция или перераспределение ресурсов.";
  }

  // Самый конфликтный ресурс
  const resCount = {};
  for (const c of out.conflicts) {
    for (const r of c.shared_resources) {
      resCount[r] = (resCount[r] || 0) + 1;
    }
  }
  const topResEntry = Object.entries(resCount).sort((a, b) => b[1] - a[1])[0];
  const topResHtml = topResEntry
    ? `<li><b>Главное узкое место:</b> ресурс <i>«${topResEntry[0]}»</i> (участвует в ${topResEntry[1]} конфликтных парах).</li>`
    : `<li><b>Узких мест нет:</b> пересечений по ресурсам не обнаружено.</li>`;

  const topGoals = out.goals.slice(0, 3)
    .map(g => `<b>#${g.rank}</b> ${g.title} (P = ${g.priority.toFixed(3)})`)
    .join("; ");

  const firstAction = out.goals.length
    ? `<li><b>С чего начать (топ приоритетов):</b> ${topGoals}.</li>`
    : `<li><b>С чего начать:</b> переходов между образами при текущем пороге τ не найдено — попробуйте снизить τ или добавить общие смысловые теги.</li>`;

  const brokenHtml = out.broken_edges && out.broken_edges.length
    ? `<li><b>Разорванные циклы:</b> исключено ${out.broken_edges.length} слабых рёбер для получения ацикличного плана (DAG).</li>`
    : "";

  const seqLabels = out.sequence.map(id => {
    const found = currentImages.find(x => x.id === id);
    return found ? `${id} (${found.title})` : id;
  });
  const pathHtml = `<li><b>Маршрут преобразования:</b> ${seqLabels.slice(0, 1)[0] || "—"} → … → ${seqLabels.slice(-1)[0] || "—"} (${seqLabels.length} узлов).</li>`;

  box.innerHTML = `
    <h3>${levelTitle}</h3>
    <p>${levelDesc}</p>
    <ul>
      ${firstAction}
      ${topResHtml}
      ${pathHtml}
      ${brokenHtml}
    </ul>
  `;
}

async function loadSeed(caseName) {
  const res = await fetch(`/api/seed/${caseName}`);
  const data = await res.json();
  currentName = data.name;
  currentImages = data.images.map(x => ({ ...x }));
  document.getElementById("tau").value = data.params.tau;
  document.getElementById("alpha").value = data.params.alpha;
  document.getElementById("beta").value = data.params.beta;
  document.getElementById("gamma").value = data.params.gamma;
  renderImagesTable();
  document.getElementById("statusMsg").textContent = `Загружен кейс: ${data.name} (${data.images.length} образов)`;
  await runAnalysis();
}

async function runAnalysis() {
  if (currentImages.length < 2) {
    document.getElementById("statusMsg").textContent = "Нужно минимум 2 карточки образов для расчёта.";
    return;
  }
  const payload = {
    name: currentName,
    images: currentImages,
    params: {
      tau: parseFloat(document.getElementById("tau").value),
      alpha: parseFloat(document.getElementById("alpha").value),
      beta: parseFloat(document.getElementById("beta").value),
      gamma: parseFloat(document.getElementById("gamma").value),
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

document.getElementById("btnLoadEdtech").addEventListener("click", () => loadSeed("edtech"));
document.getElementById("btnLoadReloc").addEventListener("click", () => loadSeed("relocation"));
document.getElementById("btnRun").addEventListener("click", runAnalysis);
window.addEventListener("DOMContentLoaded", () => loadSeed("edtech"));
