# SP JSON Studio

Validate, format, minify, sort, explore and compare JSON — free, in your browser. An SP Siam Ahmed project by Nlith Agency.

**Live site:** https://spiamahmed69.github.io/sp-json-studio/

## What it does

- **JSON editor** — paste or type JSON, with line numbers and live validation.
- **Exact error positions** — when JSON is invalid, the error message shows the line and column where it failed (computed from the parser's character offset).
- **Format & minify** — pretty-print with 2-space indent, or minify to one line.
- **Sort keys** — alphabetically, with an optional recursive mode for nested objects.
- **Tree view** — the parsed JSON as a collapsible tree, with types shown (string, number, boolean, null, array, object).
- **Table view** — arrays of objects rendered as a table, and back again.
- **Query** — a simple dot-path query (`user.name`, `users[0].name`) against the parsed JSON. Simple path lookup only — not full JSONPath.
- **Compare** — paste a second JSON and get a simple structural diff (added, removed and changed keys, recursively). Not a line diff.
- **Sample data** — a clearly labelled sample JSON to try everything with.
- **Copy, download (.json), upload (.json file), save** — your work is saved in your browser's localStorage.

## Privacy

Everything runs locally in your browser. No JSON is uploaded to any server.

## Tech

HTML5 + CSS3 + Vanilla JavaScript (ES6+) only. No libraries, no build step, no network dependency.

## Pages

- `index.html` — the JSON studio app
- `features.html` — feature list
- `how-to.html` — step-by-step guide
- `faq.html` — frequently asked questions
- `developer.html` — about the developer
- `404.html` — not-found page

## Developer

Developed by **SP Siam Ahmed** — Full Stack Web Developer, CEO Nlith Agency. Project by Nlith Agency — https://nlith-agency.netlify.app/
