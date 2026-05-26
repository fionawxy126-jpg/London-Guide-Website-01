import { randomUUID } from "node:crypto";

export const PLACE_CATEGORIES = {
  attraction: {
    label: "景点",
    requiredFields: ["name", "address", "category", "rating", "openingHours", "description"]
  },
  restaurant: {
    label: "餐厅",
    requiredFields: ["name", "address", "category", "rating", "priceRange", "description"]
  },
  hotel: {
    label: "酒店",
    requiredFields: ["name", "address", "category", "rating", "priceRange", "description"]
  },
  park: {
    label: "公园",
    requiredFields: ["name", "address", "category", "openingHours", "description"]
  }
};

export const PRICE_RANGES = ["free", "£", "££", "£££", "££££"];

export function getCategoryDefinition(category) {
  return PLACE_CATEGORIES[category] ?? null;
}

export function normalizePlaceInput(input = {}) {
  return {
    name: normalizeText(input.name),
    address: normalizeText(input.address),
    category: normalizeText(input.category),
    tags: normalizeTags(input.tags),
    rating: normalizeRating(input.rating),
    priceRange: normalizeText(input.priceRange),
    openingHours: normalizeText(input.openingHours),
    description: normalizeText(input.description),
    personalNote: normalizeText(input.personalNote)
  };
}

export function validatePlaceInput(input = {}) {
  const normalized = normalizePlaceInput(input);
  const errors = {};
  const categoryDefinition = getCategoryDefinition(normalized.category);

  if (!normalized.category) {
    errors.category = "请选择地点类别";
  } else if (!categoryDefinition) {
    errors.category = "地点类别必须是景点、餐厅、酒店或公园";
  }

  const requiredFields = categoryDefinition?.requiredFields ?? ["name", "address", "category"];
  for (const field of requiredFields) {
    if (isEmptyRequiredValue(normalized[field])) {
      errors[field] = `${getFieldLabel(field)}为必填项`;
    }
  }

  if (normalized.rating !== null && (normalized.rating < 1 || normalized.rating > 5)) {
    errors.rating = "评分必须在 1 到 5 之间";
  }

  if (normalized.priceRange && !PRICE_RANGES.includes(normalized.priceRange)) {
    errors.priceRange = "价格区间无效";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: normalized
  };
}

export function createPlaceRecord(input, now = new Date()) {
  const validation = validatePlaceInput(input);
  if (!validation.valid) {
    return validation;
  }

  const timestamp = now.toISOString();
  return {
    valid: true,
    errors: {},
    data: {
      id: randomUUID(),
      ...validation.data,
      verifiedVisited: true,
      createdAt: timestamp,
      updatedAt: timestamp
    }
  };
}

export function getFieldLabel(field) {
  const labels = {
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
  return labels[field] ?? field;
}

function normalizeText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeRating(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }

  const rating = Number(value);
  return Number.isFinite(rating) ? rating : null;
}

function normalizeTags(value) {
  if (Array.isArray(value)) {
    return value.map(normalizeText).filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
  }

  return [];
}

function isEmptyRequiredValue(value) {
  return value === "" || value === null || value === undefined;
}
