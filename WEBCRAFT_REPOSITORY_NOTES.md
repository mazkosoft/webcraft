# Webcraft — repository bootstrap notes

This repository starts with the **Homepage Studio 0.44** source baseline and the Webcraft planning documents. The repository name is temporarily **Webcraft**; the internal application is **not yet fully renamed** and does **not yet implement the full Webcraft specification**.

## What is included

- `src/`, `scripts/`, `tests/`, and `index.html`: preserved 0.44 application source.
- `docs/webcraft-spec/00_START_HERE.md` to `09_TRACEABILITY_ADR.md`: canonical product, UX, architecture, roadmap, acceptance, and AI hand-off specifications.
- Older architecture and release notes: historical context only. Do not confuse planned milestones with completed features.

## Get started

Requires Node.js 20+.

```bash
npm test
npm run build
npm run dev
```

The 0.44 project currently uses a Node.js development server and is **not yet a fully static GitHub Pages-ready editor**. Exported website artifacts and the editor app have different requirements.

## Publishing and privacy

Do not commit private tokens, `.env` files, personal browser data, raw project files containing private material, or private preset libraries. Keep the repository private until code provenance, dependencies, license choices, and security have been reviewed.

## Work policy

Read `docs/webcraft-spec/00_START_HERE.md` and `docs/webcraft-spec/08_AI_EXECUTION_HANDOFF.md` before changes. Use issue/task IDs, tests, and reviewable pull requests. Do not claim a feature is complete without acceptance evidence.
