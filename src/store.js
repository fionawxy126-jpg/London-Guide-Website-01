import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export class PlaceStore {
  constructor(filePath) {
    this.filePath = filePath;
  }

  async listPlaces({ category } = {}) {
    const places = await this.#readPlaces();
    if (!category || category === "all") {
      return places;
    }

    return places.filter((place) => place.category === category);
  }

  async addPlace(place) {
    const places = await this.#readPlaces();
    const nextPlaces = [place, ...places];
    await this.#writePlaces(nextPlaces);
    return place;
  }

  async #readPlaces() {
    try {
      const raw = await readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed.places) ? parsed.places : [];
    } catch (error) {
      if (error.code === "ENOENT") {
        return [];
      }
      throw error;
    }
  }

  async #writePlaces(places) {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.tmp`;
    const payload = JSON.stringify({ places }, null, 2);
    await writeFile(temporaryPath, `${payload}\n`, "utf8");
    await rename(temporaryPath, this.filePath);
  }
}
