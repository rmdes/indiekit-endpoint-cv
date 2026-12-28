# @rmdes/indiekit-endpoint-cv

CV endpoint for Indiekit. Keep your work experience, projects, skills, education, languages and interests in one place, and publish them as data.

The plug-in collects and publishes. It does not add a page to your website: your theme does that, whatever it is built with. See [Show it on your website](#show-it-on-your-website).

The CV is public: anyone who knows the address can read it, whether or not your website shows it.

## Installation

```bash
npm install @rmdes/indiekit-endpoint-cv
```

## Configuration

Add to your `indiekit.config.js`:

```javascript
export default {
  plugins: ["@rmdes/indiekit-endpoint-cv"],
};
```

| Option | Type | Description |
| :--- | :--- | :--- |
| `mountPath` | `string` | Path to the plug-in. _Optional_, defaults to `/cv`. |

## Requirements

- **Indiekit:** `>=1.0.0-beta.25`
- **Database:** any [database adapter](https://getindiekit.com/api/add-collection) Indiekit offers
- **Node.js:** `>=22.1`

## Usage

Go to `/cv` on your Indiekit server to add, edit, delete and reorder entries. Drag entries to reorder them, then save the new order.

Experience, projects, skills, education and interests each have a scope, `personal` or `work`, so that a website can show them apart.

## Data

`/cv/data.json` holds the whole CV. It answers with status 503 if the database cannot be reached, so that a site build stops instead of publishing an empty page.

```json
{
  "experience": [
    {
      "title": "Senior Developer",
      "company": "Example Inc",
      "location": "Brussels",
      "startDate": "2020-01",
      "endDate": null,
      "type": "full-time",
      "experienceType": "work",
      "description": "Building things",
      "highlights": ["Led a team of 5", "Halved the build time"]
    }
  ],
  "projects": [
    {
      "name": "My project",
      "url": "https://example.com/project",
      "description": "An open source project",
      "technologies": ["Node.js", "SQLite"],
      "status": "active",
      "projectType": "personal",
      "startDate": "2023-06",
      "endDate": null
    }
  ],
  "skills": { "Tools": ["Git", "Docker"] },
  "skillTypes": { "Tools": "work" },
  "education": [
    {
      "degree": "Computer Science",
      "institution": "Example University",
      "location": "Brussels",
      "startDate": "2016-09",
      "endDate": "2020-05",
      "educationType": "personal",
      "description": "Distributed systems"
    }
  ],
  "languages": [{ "name": "Dutch", "level": "native" }],
  "interests": { "Outdoors": ["Hiking"] },
  "interestTypes": { "Outdoors": "personal" },
  "lastUpdated": "2026-02-13T10:30:00.000Z"
}
```

No `endDate` means the entry is current. A text field left blank is an empty string.

## Show it on your website

Read `data.json` when your site builds, and rebuild it on a schedule: saving the CV does not trigger a build the way publishing a post does. Replace `https://indiekit.example` with the address of your Indiekit server.

The examples put the page at `/resume/`. If Indiekit and your website share one domain, `/cv` belongs to the plug-in. They show experience and skills; the other sections work the same way.

### Eleventy

`_data/cv.js`:

```js
export default async function () {
  const response = await fetch("https://indiekit.example/cv/data.json");
  if (!response.ok) throw new Error(`CV: ${response.status}`);
  return response.json();
}
```

`resume.njk`, in your content directory:

```njk
---
title: CV
permalink: /resume/
---
<h2>Experience</h2>
{% for job in cv.experience %}
<h3>{{ job.title }}, {{ job.company }}</h3>
<p>{{ job.startDate }} – {{ job.endDate or "present" }}</p>
<p>{{ job.description }}</p>
{% endfor %}

<h2>Skills</h2>
{% for category, items in cv.skills %}
<h3>{{ category }}</h3>
<p>{{ items | join(", ") }}</p>
{% endfor %}
```

### Hugo

`content/resume.md`:

```md
---
title: CV
layout: resume
---
```

`layouts/_default/resume.html`:

```go-html-template
{{ define "main" }}
{{ $url := "https://indiekit.example/cv/data.json" }}
{{ with try (resources.GetRemote $url) }}
  {{ with .Err }}
    {{ errorf "CV: %s" . }}
  {{ else with .Value }}
    {{ $cv := . | transform.Unmarshal (dict "format" "json") }}
    <h2>Experience</h2>
    {{ range $cv.experience }}
      <h3>{{ .title }}, {{ .company }}</h3>
      <p>{{ .startDate }} – {{ .endDate | default "present" }}</p>
      <p>{{ .description }}</p>
    {{ end }}

    <h2>Skills</h2>
    {{ range $category, $items := $cv.skills }}
      <h3>{{ $category }}</h3>
      <p>{{ delimit $items ", " }}</p>
    {{ end }}
  {{ else }}
    {{ errorf "CV: nothing at %s" $url }}
  {{ end }}
{{ end }}
{{ end }}
```

Hugo lists the skill categories in alphabetical order, not in yours. It also keeps what it downloads: build with `--ignoreCache`, or set `maxAge` for `getresource` under [caches](https://gohugo.io/configuration/caches/).

Hugo does not read from `localhost` or a private address by default. To try this with Indiekit on your own machine, allow its address:

```sh
HUGO_SECURITY_HTTP_URLS='^http://localhost:3000/' hugo --ignoreCache
```

### Jekyll

Jekyll cannot read an address itself. Download the file before each build:

```sh
curl -fsS https://indiekit.example/cv/data.json -o _data/cv.json
```

`resume.html`:

```liquid
---
title: CV
permalink: /resume/
---
<h2>Experience</h2>
{% for job in site.data.cv.experience %}
<h3>{{ job.title | escape }}, {{ job.company | escape }}</h3>
<p>{{ job.startDate }} – {{ job.endDate | default: "present" }}</p>
<p>{{ job.description | escape }}</p>
{% endfor %}

<h2>Skills</h2>
{% for skill in site.data.cv.skills %}
<h3>{{ skill[0] | escape }}</h3>
<p>{{ skill[1] | join: ", " | escape }}</p>
{% endfor %}
```

### On the same server

If the server has a content directory at `/app/data/content`, as the Cloudron and Docker Compose images do, each save also writes the CV to `_data/cv.json` in it. A site built from that directory can read the file instead, and its file watcher sees the change.

For [`@rmdes/indiekit-endpoint-site-config`](https://github.com/rmdes/indiekit-endpoint-site-config), the plug-in also declares each section as a block to place on a page.

## License

MIT
