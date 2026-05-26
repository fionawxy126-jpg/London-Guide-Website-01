import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://localhost:3000";
const outputDir = path.resolve("test-results");

await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch();

try {
  await verifyViewport({
    name: "desktop",
    viewport: { width: 1440, height: 900 },
    screenshotPath: path.join(outputDir, "home-desktop.png")
  });

  await verifyViewport({
    name: "mobile",
    viewport: { width: 390, height: 844 },
    screenshotPath: path.join(outputDir, "home-mobile.png")
  });
} finally {
  await browser.close();
}

async function verifyViewport({ name, viewport, screenshotPath }) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const consoleErrors = [];
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });

  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.waitForSelector("#city-canvas");
  await page.waitForTimeout(900);

  const firstStats = await getCanvasStats(page);
  assert.ok(firstStats.nonTransparentPixels > 5000, `${name}: canvas should render visible pixels`);
  assert.ok(firstStats.uniqueColors > 24, `${name}: scene should contain varied colors`);

  await page.waitForTimeout(900);
  const secondStats = await getCanvasStats(page);
  assert.notEqual(secondStats.hash, firstStats.hash, `${name}: auto rotation should change canvas pixels`);

  const box = await page.locator("#city-canvas").boundingBox();
  assert.ok(box, `${name}: canvas must have a bounding box`);

  await page.mouse.move(box.x + box.width * 0.52, box.y + box.height * 0.54);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.68, box.y + box.height * 0.45, { steps: 8 });
  await page.mouse.up();
  await page.mouse.wheel(0, -420);
  await page.waitForTimeout(160);

  const status = await page.locator("#scene-status-text").textContent();
  if (viewport.width > 480) {
    assert.equal(status, "自由浏览中", `${name}: interaction should pause auto rotation`);
  }

  const heroBox = await page.locator(".hero-copy").boundingBox();
  assert.ok(heroBox, `${name}: hero copy should be visible`);
  assert.ok(heroBox.x >= 0 && heroBox.y >= 0, `${name}: hero copy should stay in viewport`);
  assert.ok(heroBox.x + heroBox.width <= viewport.width + 1, `${name}: hero copy should not overflow viewport`);

  await page.screenshot({ path: screenshotPath, fullPage: true });

  assert.deepEqual(consoleErrors, [], `${name}: page should not emit console/page errors`);
  await page.close();
  console.log(`ok - ${name} 3D visual check (${screenshotPath})`);
}

async function getCanvasStats(page) {
  return page.evaluate(() => {
    const canvas = document.querySelector("#city-canvas");
    const sampleCanvas = document.createElement("canvas");
    const width = Math.min(220, canvas.width);
    const height = Math.min(140, canvas.height);
    sampleCanvas.width = width;
    sampleCanvas.height = height;
    const context = sampleCanvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(canvas, 0, 0, width, height);
    const data = context.getImageData(0, 0, width, height).data;
    let nonTransparentPixels = 0;
    let hash = 2166136261;
    const colors = new Set();

    for (let index = 0; index < data.length; index += 16) {
      const red = data[index];
      const green = data[index + 1];
      const blue = data[index + 2];
      const alpha = data[index + 3];

      if (alpha > 0 && red + green + blue > 18) {
        nonTransparentPixels += 1;
      }

      colors.add(`${red >> 4}-${green >> 4}-${blue >> 4}-${alpha >> 6}`);
      hash ^= red + (green << 8) + (blue << 16) + (alpha << 24);
      hash = Math.imul(hash, 16777619);
    }

    return {
      nonTransparentPixels,
      uniqueColors: colors.size,
      hash: hash >>> 0
    };
  });
}
