# CLAUDE.md - CV Endpoint

## Package Overview

`@rmdes/indiekit-endpoint-cv` is an Indiekit plugin that provides a CV/resume management system with an admin UI. It stores structured CV data in Indiekit's database and publishes it at `/cv/data.json`, for any website to read. It adds no page to a website: themes do that.

**Key Capabilities:**
- Manage work experience, projects, skills, education, languages, and interests
- CRUD operations with reordering support
- Also writes a JSON file for a site built on the same server, if the content directory exists
- Declares 15 blocks for site-config (`lib/blocks.js`)
- Public JSON API for frontend consumption

**npm Package:** `@rmdes/indiekit-endpoint-cv`
**Version:** see package.json
**Mount Path:** `/cv` (default, configurable)
**Type:** Original Indiekit plugin (not a fork)

## Critical Breaking Change (May 30, 2026)

**BREAKING:** The CV plugin no longer stores or manages identity information. The canonical source of identity moved to `@rmdes/indiekit-endpoint-site-config`.

### What Changed

**Removed:**
- `/cv/page/identity` admin tab (GET) and `/cv/page/save-identity` POST endpoint
- `identity` field from CV page builder configuration schema
- `cv-page-identity.njk` view (365 lines)
- `getIdentity()` and `saveIdentity()` controller methods

**Why:** The site identity (name, photo, bio, social links) is now canonical in the site-config plugin. Having identity editors in multiple places caused data consistency issues. The CV page builder now reads `site.identity.X` with `site.author.X` env-var fallback.

**Migration:** Operators who relied on the CV plugin's identity admin tab should use the site-config Identity tab instead. The REST of the CV functionality (experience, skills, education, etc.) is unchanged.

### Commit

**Commit:** a98943a — "feat!: remove CV-specific identity (canonical source is site-config)"

## Architecture

### Data Flow

```
Admin UI → database (cvData) → Public API (/cv/data.json) → any website
                             → JSON file (/app/data/content/_data/cv.json) → Eleventy on the same server
```

1. User edits CV data via admin UI
2. Data saved to the `cvData` collection (single document with ID "cv")
3. If the content directory exists, the plugin writes the JSON file there
4. Eleventy's file watcher detects the change and rebuilds the site
5. Any other website reads `/cv/data.json` when it builds
6. Identity data reads from site-config (not CV plugin)

### Schema

**cvData** (Single Document)
```javascript
{
  _id: "cv",                    // Fixed ID - only one CV per instance
  experience: [
    {
      title: String,
      company: String,
      location: String,
      startDate: String,        // "YYYY-MM" format
      endDate: String | null,   // null for current position
      type: String,             // "full-time", "part-time", "contract", etc.
      description: String,
      highlights: String[]      // Bullet points
    }
  ],
  projects: [
    {
      name: String,
      url: String,
      description: String,
      technologies: String[],   // Tech stack
      status: String,           // "active", "completed", "archived"
      projectType: String,      // "personal" or "work"
      startDate: String,        // "YYYY-MM"
      endDate: String | null
    }
  ],
  skills: {
    "Category Name": String[]   // e.g., { "Languages": ["JavaScript", "Python"] }
  },
  education: [
    {
      degree: String,
      institution: String,
      location: String,
      startDate: String,        // "YYYY-MM"
      endDate: String | null,
      description: String
    }
  ],
  languages: [
    {
      name: String,
      level: String             // "native", "fluent", "intermediate", "basic"
    }
  ],
  interests: {
    "Category Name": String[]   // Old versions saved a flat array; getCvData converts it
  },
  skillTypes, interestTypes: {
    "Category Name": String     // "personal" or "work"
  },
  lastUpdated: String           // ISO 8601 timestamp
}
```

## Key Files

### Entry Point
- **index.js** - Plugin class, route registration
- **lib/blocks.js** - Blocks for site-config

### Controllers
- **lib/controllers/dashboard.js** - Admin UI, CRUD operations for all CV sections
- **lib/controllers/api.js** - Public JSON API endpoint

### Storage
- **lib/storage/cv.js** - Database operations, JSON file writing

## Configuration

### Plugin Options
```javascript
plugins: ["@rmdes/indiekit-endpoint-cv"],
"@rmdes/indiekit-endpoint-cv": {
  mountPath: "/cv"  // Admin UI and API base path
}
```

### Environment/Deployment
- Requires a database, through any Indiekit adapter
- The JSON file goes to `application.contentDir`, or `/app/data/content`. Neither is created: on a server without that directory, nothing is written.
- When the directory exists, the file is restored at start, as soon as the database is open

## Routes

### Protected Routes (Admin UI)
```
GET    /cv/                         Main dashboard (all sections)
POST   /cv/save                     Save full CV data (bulk save)

POST   /cv/experience/add           Add experience entry
POST   /cv/experience/:index/edit   Edit experience entry
POST   /cv/experience/:index/delete Delete experience entry
POST   /cv/experience/:index/up     Move experience up
POST   /cv/experience/:index/down   Move experience down

POST   /cv/projects/add             Add project
POST   /cv/projects/:index/edit     Edit project
POST   /cv/projects/:index/delete   Delete project
POST   /cv/projects/:index/up       Move project up
POST   /cv/projects/:index/down     Move project down

POST   /cv/education/add            Add education entry
POST   /cv/education/:index/edit    Edit education entry
POST   /cv/education/:index/delete  Delete education entry
POST   /cv/education/:index/up      Move education up
POST   /cv/education/:index/down    Move education down

POST   /cv/languages/add            Add language
POST   /cv/languages/:index/edit    Edit language
POST   /cv/languages/:index/delete  Delete language
POST   /cv/languages/:index/up      Move language up
POST   /cv/languages/:index/down    Move language down

POST   /cv/skills/add               Add skill category
POST   /cv/skills/:category/edit    Edit skill category
POST   /cv/skills/:category/delete  Delete skill category
```

### Public Routes
```
GET    /cv/data.json                Public JSON API (entire CV)
```

## Blocks for site-config

`get blocks()` returns the 15 blocks in `lib/blocks.js`, one per section and scope (`cv-experience`, `cv-experience-work`, …). `@rmdes/indiekit-endpoint-site-config` places them on a page; `indiekit-eleventy-theme` renders them from `cv.json`. Their ids are stored in site compositions: do not change them. Plain Indiekit ignores them.

## Data Storage Details

### Single Document Pattern
- All CV data stored in ONE document with fixed `_id: "cv"`
- No multi-user support (one CV per Indiekit instance)
- Sections are arrays within the document
- Skills is an object (key = category name, value = array of skills)

### JSON File Writing
If the content directory exists, every save also writes CV data to:
```
{contentDir}/_data/cv.json
```

This triggers Eleventy's file watcher to rebuild the site. Eleventy templates can read this file via `_data/cv.js`:

```javascript
// In Eleventy: _data/cv.js
import { readFileSync } from "fs";
export default JSON.parse(readFileSync("content/_data/cv.json"));
```

## Form Handling Patterns

### POST + Redirect Pattern
All form submissions follow:
1. POST to action endpoint
2. Process data
3. Redirect to dashboard with query param (`?saved=1` or `?error=1`)
4. Use `#anchor` to scroll to relevant section

### Array Field Parsing
The `parseArrayField()` helper handles three formats:
1. **Array:** Already parsed by Express
2. **JSON String:** Hidden input with stringified data (requires `JSON.parse()`)
3. **Indexed Object:** Form submission with `field[0][key]`, `field[1][key]`

This is critical for homepage builder integration where data is passed through hidden inputs.

### Skills Field Parsing
Skills use object format: `skills[categoryName] = "skill1, skill2, skill3"`
The `parseSkillsField()` helper converts comma-separated strings to arrays.

## Known Gotchas

### Hidden Input JSON Strings
When passing existing data through hidden form inputs as JSON strings (e.g., for modals), `parseArrayField()` MUST handle `JSON.parse()` for strings. Without this, submitting a form with existing data returns `[]` and wipes the section.

**Example Bug Pattern:**
```javascript
// WRONG - loses data on submit
function parseArrayField(body, fieldName) {
  const field = body[fieldName];
  if (!field) return [];
  if (Array.isArray(field)) return field;
  if (typeof field === "object") return Object.values(field);
  return [];  // OOPS - string is truthy but doesn't match any case
}

// CORRECT - handles JSON strings
function parseArrayField(body, fieldName) {
  const field = body[fieldName];
  if (!field) return [];
  if (Array.isArray(field)) return field;
  if (typeof field === "string") {
    try {
      const parsed = JSON.parse(field);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  if (typeof field === "object") return Object.values(field);
  return [];
}
```

### Reordering (Move Up/Down)
- Direction is parsed from URL path suffix (`/up` or `/down`)
- Swaps array elements at `index` and `targetIndex`
- Bounds checking prevents errors at array edges

### Skills Category Renaming
The `editSkillCategory()` function supports renaming by:
1. Deleting the old key (`delete data.skills[oldCategory]`)
2. Setting the new key (`data.skills[newCategory] = items`)

URL encoding is required for category names with special characters.

## Inter-Plugin Relationships

### Eleventy
- **Integration:** Writes JSON file to `{contentDir}/_data/cv.json`
- **Trigger:** Eleventy file watcher detects changes and rebuilds
- **Usage:** Eleventy `_data/cv.js` reads JSON file for template rendering

### Data Dependencies
- **Requires:** a database via Indiekit
- **Creates Collection:** `cvData`
- **Writes File:** `{contentDir}/_data/cv.json`, if `contentDir` exists

## Dependencies

```json
{
  "@indiekit/error": "^1.0.0-beta.25",
  "@indiekit/frontend": "^1.0.0-beta.25",
  "express": "^5.0.0"
}
```

No external dependencies for parsing - all form handling is native Express.

## Database

Use only [Indiekit's Collection API](https://getindiekit.com/api/add-collection), through `application.collections.get("cvData")`, so that the plug-in works on MongoDB and SQLite. Never look for a database in `init()`: Indiekit opens it after plugins initialise.

`data.json` answers 503 without a database. Never answer with an empty CV on an error: websites would publish it.

## Testing

`npm test`. `tests/support/database.js` is a strict in-memory Collection API: it throws on anything else.

## Common Tasks

### Add a New CV Section
1. Add field to schema in `getDefaultCvData()` (`lib/storage/cv.js`)
2. Add CRUD routes in `index.js` (e.g., `POST /newsection/add`)
3. Add controller methods in `lib/controllers/dashboard.js`
4. Add form UI in admin template
5. Optional: declare a block in `lib/blocks.js`

### Change JSON File Location
- Modify `writeCvFile()` in `lib/storage/cv.js`
- Update `contentDir` path construction
- Ensure Eleventy `_data/cv.js` reads from new location

### Debug Form Data Loss
- Check `parseArrayField()` handles JSON strings (see "Hidden Input JSON Strings" gotcha)
- Inspect POST body in logs: `console.log(request.body)`
- Verify hidden inputs use `value="{{ data | dump }}"` (NOT `| dump | safe` - breaks on single quotes)

## Navigation

The plugin adds itself to Indiekit's navigation:

- **Menu Item:** "CV" (requires database)
- **Shortcut:** Briefcase icon in admin dashboard

## Security

- **Protected Routes:** All admin UI and CRUD endpoints require authentication
- **Public Route:** `/cv/data.json` is publicly accessible (read-only)
- **No User Input Sanitization:** Skills/interests are simple strings - consider adding sanitization if displaying unescaped
