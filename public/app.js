const categoryLabels = {
  attraction: "景点",
  restaurant: "餐厅",
  hotel: "酒店",
  park: "公园"
};

const requiredFieldsByCategory = {
  attraction: ["name", "address", "category", "rating", "openingHours", "description"],
  restaurant: ["name", "address", "category", "rating", "priceRange", "description"],
  hotel: ["name", "address", "category", "rating", "priceRange", "description"],
  park: ["name", "address", "category", "openingHours", "description"]
};

const fieldLabels = {
  name: "名称",
  address: "详细地址",
  category: "地点类别",
  tags: "类别标签",
  rating: "评分",
  priceRange: "价格区间",
  openingHours: "开放时间",
  description: "文字描述",
  personalNote: "个人笔记"
};

const form = document.querySelector("#place-form");
const formAlert = document.querySelector("#form-alert");
const requirements = document.querySelector("#form-requirements");
const categoryInput = form.elements.category;
const placeList = document.querySelector("#place-list");
const placeCount = document.querySelector("#place-count");
const categoryFilter = document.querySelector("#category-filter");

let places = [];

form.addEventListener("submit", handleSubmit);
form.addEventListener("reset", () => {
  window.setTimeout(() => {
    clearErrors();
    updateRequiredIndicators();
    hideAlert();
  });
});
categoryInput.addEventListener("change", updateRequiredIndicators);
categoryFilter.addEventListener("change", loadPlaces);

updateRequiredIndicators();
loadPlaces();

async function handleSubmit(event) {
  event.preventDefault();
  clearErrors();

  const payload = serializeForm();
  const clientErrors = validateClientSide(payload);
  if (Object.keys(clientErrors).length > 0) {
    showErrors(clientErrors);
    showAlert("请补全表单中标出的必填项。");
    return;
  }

  setSubmitting(true);

  try {
    const response = await fetch("/api/places", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json();

    if (!response.ok) {
      showErrors(result.errors ?? {});
      showAlert(result.message ?? "保存失败，请检查表单。");
      return;
    }

    form.reset();
    updateRequiredIndicators();
    showAlert(`已保存：${result.place.name}`, "success");
    await loadPlaces();
  } catch {
    showAlert("无法连接到本地服务，请确认后台正在运行。");
  } finally {
    setSubmitting(false);
  }
}

async function loadPlaces() {
  placeList.innerHTML = `<div class="empty-state">正在加载地点数据...</div>`;
  const category = categoryFilter.value;
  const query = category && category !== "all" ? `?category=${encodeURIComponent(category)}` : "";

  try {
    const response = await fetch(`/api/places${query}`);
    const result = await response.json();
    places = result.places ?? [];
    renderPlaces();
  } catch {
    placeList.innerHTML = `<div class="empty-state">地点数据暂时不可用，请确认后台服务状态。</div>`;
    placeCount.textContent = "加载失败";
  }
}

function serializeForm() {
  const data = new FormData(form);
  return Object.fromEntries(data.entries());
}

function validateClientSide(payload) {
  const errors = {};
  const requiredFields = requiredFieldsByCategory[payload.category] ?? ["category", "name", "address"];

  for (const field of requiredFields) {
    if (!String(payload[field] ?? "").trim()) {
      errors[field] = `${fieldLabels[field]}为必填项`;
    }
  }

  const rating = payload.rating ? Number(payload.rating) : null;
  if (rating !== null && (Number.isNaN(rating) || rating < 1 || rating > 5)) {
    errors.rating = "评分必须在 1 到 5 之间";
  }

  return errors;
}

function updateRequiredIndicators() {
  const category = categoryInput.value;
  const requiredFields = requiredFieldsByCategory[category] ?? ["category", "name", "address"];
  const requiredText = requiredFields.map((field) => fieldLabels[field]).join("、");

  requirements.textContent = category
    ? `${categoryLabels[category]}必填项：${requiredText}`
    : "选择类别后会显示该类地点的必填项。";

  for (const field of form.querySelectorAll(".field")) {
    const input = field.querySelector("[name]");
    field.classList.toggle("is-required", Boolean(input && requiredFields.includes(input.name)));
  }
}

function renderPlaces() {
  const label = categoryFilter.value === "all" ? "全部类别" : categoryLabels[categoryFilter.value];
  placeCount.textContent = `${label}：${places.length} 个地点`;

  if (places.length === 0) {
    placeList.innerHTML = `<div class="empty-state">还没有符合条件的地点。保存第一条真实到访数据后会显示在这里。</div>`;
    return;
  }

  placeList.innerHTML = places.map(renderPlaceCard).join("");
}

function renderPlaceCard(place) {
  const meta = [
    place.rating ? `评分 ${Number(place.rating).toFixed(1)}` : "",
    place.priceRange ? `价格 ${escapeHtml(place.priceRange)}` : "",
    place.openingHours ? `开放 ${escapeHtml(place.openingHours)}` : "",
    place.tags?.length ? `标签 ${place.tags.map(escapeHtml).join(" / ")}` : ""
  ].filter(Boolean);

  return `
    <article class="place-card">
      <div class="place-card-header">
        <div>
          <h3>${escapeHtml(place.name)}</h3>
          <address>${escapeHtml(place.address)}</address>
        </div>
        <span class="category-chip">${categoryLabels[place.category] ?? escapeHtml(place.category)}</span>
      </div>
      <div class="meta-row">
        <span class="meta-pill visited">✓ 真实到访</span>
        ${meta.map((item) => `<span class="meta-pill">${item}</span>`).join("")}
      </div>
      <div class="place-description">${escapeHtml(place.description)}</div>
      ${place.personalNote ? `<div class="place-note">${escapeHtml(place.personalNote)}</div>` : ""}
    </article>
  `;
}

function showErrors(errors) {
  for (const [field, message] of Object.entries(errors)) {
    const target = form.querySelector(`[data-error-for="${field}"]`);
    if (target) {
      target.textContent = message;
    }
  }
}

function clearErrors() {
  for (const target of form.querySelectorAll("[data-error-for]")) {
    target.textContent = "";
  }
}

function showAlert(message, type = "warning") {
  formAlert.textContent = message;
  formAlert.hidden = false;
  formAlert.classList.toggle("success", type === "success");
}

function hideAlert() {
  formAlert.hidden = true;
  formAlert.textContent = "";
  formAlert.classList.remove("success");
}

function setSubmitting(isSubmitting) {
  const submitButton = form.querySelector('[type="submit"]');
  submitButton.disabled = isSubmitting;
  submitButton.textContent = isSubmitting ? "保存中..." : "保存地点";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
