# BLIP Repository

## Current release

`v0.2.0 — Market Intelligence`

## Repository structure

```text
blip/
├── backend/
│   └── app/
├── frontend/
│   ├── app/
│   └── lib/
├── docs/
├── scripts/
├── .github/workflows/
├── docker-compose.yml
└── README.md
```

## Working model

Use one vertical slice per feature branch.

```text
feature/area-intelligence
feature/site-comparison
feature/evidence-library
```

Merge completed work into `develop`. Promote stable releases from `develop` to `main`.

## Versioning

- `0.1` Decision Workspace
- `0.2` Market Intelligence
- `0.3` Area Intelligence
- `0.4` Site Intelligence
- `0.5` Financial Intelligence
- `0.6` Decision Centre
- `1.0` First production-ready release
