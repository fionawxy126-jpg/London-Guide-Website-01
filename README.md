# London Guide Admin Foundation

This is the first runnable data-management slice for the London Guide PRD. It provides an administrator form, a persistent place dataset, and a small REST API for places.

## Run

```bash
npm run dev
```

Open `http://localhost:3000`.

## Test

```bash
npm test
```

## Current Scope

- Create places in four categories: attraction, restaurant, hotel, park.
- Category-specific required-field validation.
- JSON persistence at `data/places.json`.
- Admin list view with category filtering.
- Anti-hallucination foundation: every saved place is explicitly administrator-entered and marked `verifiedVisited: true`.

## API

### `GET /api/places`

Returns all saved places.

Optional query:

- `category=attraction|restaurant|hotel|park`

### `POST /api/places`

Creates a place. Required fields vary by category:

- attraction: `name`, `address`, `category`, `rating`, `openingHours`, `description`
- restaurant: `name`, `address`, `category`, `rating`, `priceRange`, `description`
- hotel: `name`, `address`, `category`, `rating`, `priceRange`, `description`
- park: `name`, `address`, `category`, `openingHours`, `description`

Invalid submissions return `400` with field-level errors and are not persisted.
