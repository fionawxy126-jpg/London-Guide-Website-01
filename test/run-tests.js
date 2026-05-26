import assert from "node:assert/strict";
import http from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { validatePlaceInput } from "../src/placeSchema.js";
import { createServer } from "../src/server.js";
import { PlaceStore } from "../src/store.js";

const tests = [
  ["validates all four supported place categories", validatesAllFourCategories],
  ["blocks incomplete restaurant data with specific missing fields", blocksIncompleteRestaurant],
  ["normalizes tags and rating", normalizesTagsAndRating],
  ["API creates places, persists them, and filters by category", apiCreatesPersistsAndFilters],
  ["API rejects incomplete place data and does not persist it", apiRejectsIncompleteData]
];

let failures = 0;

for (const [name, testCase] of tests) {
  try {
    await testCase();
    console.log(`ok - ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`not ok - ${name}`);
    console.error(error);
  }
}

if (failures > 0) {
  process.exitCode = 1;
}

async function validatesAllFourCategories() {
  const samples = [
    {
      category: "attraction",
      name: "London Eye",
      address: "Riverside Building, County Hall, London",
      rating: "4.7",
      openingHours: "10:00-20:30",
      description: "管理员真实到访记录"
    },
    {
      category: "restaurant",
      name: "Dishoom Covent Garden",
      address: "12 Upper St Martin's Lane, London",
      rating: "4.6",
      priceRange: "££",
      description: "管理员真实用餐记录"
    },
    {
      category: "hotel",
      name: "The Resident Covent Garden",
      address: "51 Bedford Street, London",
      rating: "4.5",
      priceRange: "£££",
      description: "管理员真实住宿记录"
    },
    {
      category: "park",
      name: "Hyde Park",
      address: "Hyde Park, London",
      openingHours: "05:00-00:00",
      description: "管理员真实游览记录"
    }
  ];

  for (const sample of samples) {
    const result = validatePlaceInput(sample);
    assert.equal(result.valid, true, `${sample.category} should be valid`);
  }
}

async function blocksIncompleteRestaurant() {
  const result = validatePlaceInput({
    category: "restaurant",
    name: "Missing Details"
  });

  assert.equal(result.valid, false);
  assert.deepEqual(Object.keys(result.errors).sort(), [
    "address",
    "description",
    "priceRange",
    "rating"
  ]);
}

async function normalizesTagsAndRating() {
  const result = validatePlaceInput({
    category: "attraction",
    name: "  Tower Bridge ",
    address: " Tower Bridge Road ",
    rating: "4.8",
    openingHours: "09:30-18:00",
    description: " Historic bridge ",
    tags: " landmark, riverside,  classic "
  });

  assert.equal(result.valid, true);
  assert.equal(result.data.name, "Tower Bridge");
  assert.equal(result.data.rating, 4.8);
  assert.deepEqual(result.data.tags, ["landmark", "riverside", "classic"]);
}

async function apiCreatesPersistsAndFilters() {
  const { baseUrl, cleanup } = await createTestServer();
  try {
    const attraction = await postJson(`${baseUrl}/api/places`, {
      category: "attraction",
      name: "London Eye",
      address: "Riverside Building, County Hall, London",
      rating: 4.7,
      openingHours: "10:00-20:30",
      description: "管理员真实到访记录"
    });

    assert.equal(attraction.status, 201);
    assert.equal(attraction.body.place.name, "London Eye");
    assert.equal(attraction.body.place.verifiedVisited, true);

    const restaurant = await postJson(`${baseUrl}/api/places`, {
      category: "restaurant",
      name: "Dishoom Covent Garden",
      address: "12 Upper St Martin's Lane, London",
      rating: 4.6,
      priceRange: "££",
      description: "管理员真实用餐记录"
    });

    assert.equal(restaurant.status, 201);

    const allPlaces = await fetchJson(`${baseUrl}/api/places`);
    assert.equal(allPlaces.status, 200);
    assert.equal(allPlaces.body.places.length, 2);

    const restaurants = await fetchJson(`${baseUrl}/api/places?category=restaurant`);
    assert.equal(restaurants.status, 200);
    assert.equal(restaurants.body.places.length, 1);
    assert.equal(restaurants.body.places[0].category, "restaurant");
  } finally {
    await cleanup();
  }
}

async function apiRejectsIncompleteData() {
  const { baseUrl, cleanup } = await createTestServer();
  try {
    const invalid = await postJson(`${baseUrl}/api/places`, {
      category: "hotel",
      name: "Incomplete Hotel"
    });

    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.code, "VALIDATION_ERROR");
    assert.deepEqual(Object.keys(invalid.body.errors).sort(), [
      "address",
      "description",
      "priceRange",
      "rating"
    ]);

    const allPlaces = await fetchJson(`${baseUrl}/api/places`);
    assert.equal(allPlaces.body.places.length, 0);
  } finally {
    await cleanup();
  }
}

async function createTestServer() {
  const temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), "london-guide-test-"));
  const placeStore = new PlaceStore(path.join(temporaryDirectory, "places.json"));
  const server = createServer({ placeStore });
  const baseUrl = await listen(server);

  return {
    baseUrl,
    cleanup: async () => {
      await closeServer(server);
      await rm(temporaryDirectory, { recursive: true, force: true });
    }
  };
}

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, () => {
      server.off("error", reject);
      resolve();
    });
  });
  const { port } = server.address();
  return `http://127.0.0.1:${port}`;
}

async function postJson(url, payload) {
  return requestJson(url, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

async function fetchJson(url) {
  return requestJson(url, { method: "GET" });
}

async function requestJson(url, { method, body } = {}) {
  const parsedUrl = new URL(url);

  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port,
        path: `${parsedUrl.pathname}${parsedUrl.search}`,
        method,
        headers: {
          Accept: "application/json",
          ...(body
            ? {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(body)
              }
            : {})
        }
      },
      (response) => {
        let responseBody = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          responseBody += chunk;
        });
        response.on("end", () => {
          resolve({
            status: response.statusCode,
            body: JSON.parse(responseBody)
          });
        });
      }
    );

    request.on("error", reject);
    if (body) {
      request.write(body);
    }
    request.end();
  });
}

async function closeServer(server) {
  await new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}
