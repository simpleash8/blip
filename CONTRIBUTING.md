# Contributing to BLIP

## Branches

- `main` — stable, runnable code
- `develop` — integration branch
- `feature/<name>` — one capability or fix

Examples:

- `feature/market-intelligence`
- `feature/area-comparison`
- `fix/docker-frontend-cache`

## Commit style

Use clear imperative messages:

```text
feat: add market intelligence questionnaire
fix: correct Docker API URL
refactor: simplify decision workspace
docs: update local setup
```

## Definition of done

A change is complete when:

1. The frontend builds.
2. The backend imports successfully.
3. Docker Compose starts.
4. Existing functionality still works.
5. The README reflects any setup change.
