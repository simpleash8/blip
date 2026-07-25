# BLIP v0.2 — Market Intelligence

The second runnable vertical slice of BLIP.

## Product experience

Interface principles, metric semantics, shared components, interaction rules, and guidance for future modules are documented in [docs/BLIP_PRODUCT_EXPERIENCE.md](docs/BLIP_PRODUCT_EXPERIENCE.md).

## New in v0.2

- Market Intelligence module
- 42 structured market research questions
- Eight research sections
- Inline answer editing
- Autosave on blur
- Evidence notes per answer
- Source URL per answer
- Confidence rating per answer
- Weighted completeness
- Evidence coverage
- Market confidence
- Automated Market Gate
- Section filters
- Works with existing v0.1 SQLite data volume

## Run

```bash
docker compose up --build
```

Open BLIP at:

- http://localhost:3000
- API documentation: http://localhost:8000/docs

Open a decision and select **Market**.

## Updating from v0.1

1. Stop the old containers:

```bash
docker compose down
```

2. Replace the old project folder with this version.

3. Start the new build:

```bash
docker compose up --build
```

The existing Docker database volume can remain in place. The new market tables and questionnaire are created automatically.

To start with completely clean seed data:

```bash
docker compose down -v
docker compose up --build
```

## Market Gate logic

Ready to progress requires:

- at least 80% weighted completeness
- at least 65% evidence coverage
- at least 60% weighted confidence

These thresholds are initial product assumptions and can be refined after real use.

## Next vertical slice

Area Intelligence:

- create and compare areas
- area research questionnaire
- catchment and demand generators
- weighted comparison
- shortlist recommendation
