# TestGen AI – AI Test Case Generator

Generate test cases from a website URL and written requirements. Built on the **MERN** stack (MongoDB, Express, React, Node).

## What it does
- **Reads a live website:** fetches the page and extracts forms, fields (type, required, min/max length, pattern), buttons, navigation, links, images and basic accessibility facts.
- **Reads requirements:** paste user stories or acceptance criteria, one per line.
- **Writes test cases:** functional, negative, boundary, security, accessibility, usability, performance and compatibility cases with steps, test data and expected results.
- **Two engines:** the AI engine (Anthropic API, optional) and an offline rule engine that works with no key.
- **Review workflow:** filter, edit, approve or reject, add manual cases, generate more, regenerate.
- **Export:** CSV (opens in Excel), JSON, Markdown, or approved cases only.

## Quick start (no Docker)
Prerequisites: Node 18+, MongoDB running on `mongodb://127.0.0.1:27017`.

```bash
npm run install:all
npm run dev        # API :5000, app http://localhost:5173
```

To use AI generation, put your key in `server/.env`:
```
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-5-5
```
Without a key the app uses the rule engine automatically.

Production: `npm run build && npm start` serves everything on http://localhost:5000.

## Layout
```
server/ models/ (Project, TestCase)  routes/ (projects, testcases)
        services/ crawler.js  aiGenerator.js  ruleGenerator.js  generate.js  exporter.js
client/ src/pages/ Dashboard, Generate, Projects, ProjectDetail
docs/   TestGen-AI-Documentation.html
```

## Limits to know
- The crawler reads server-rendered HTML only. Pages built entirely in the browser (React/Vue single-page apps) may show few or no forms; add requirements for those.
- It analyses one URL per project.
- Generated cases are drafts. A tester should review them before use.
- If you deploy this on a public server, set `BLOCK_PRIVATE_URLS=true` so people cannot make your server fetch internal addresses.
