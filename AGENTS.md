# OtelPanel Agent Guide

These instructions apply to the entire repository. A nested `AGENTS.md` may add more specific rules for its directory.

## Project Overview

OtelPanel is a multi-tenant hotel PMS MVP built as a TypeScript pnpm monorepo.

- `apps/panel`: React, Vite, TanStack Query, React Hook Form, Tailwind CSS
- `apps/api`: Fastify API
- `packages/contracts`: Shared Zod schemas and API contracts
- `packages/db`: Drizzle ORM schema, migrations, tenant isolation, and seed data
- `docs/gelistirici-rehberi.md`: Developer setup, commands, and verification entry point
- `docs/calisma-sistemi.md`: Verified product behavior and manual acceptance scenarios

Use Node.js 22 or newer and pnpm. Run project commands through the scripts defined in `package.json`.

## Working Principles

- Inspect the relevant code, sibling names, and existing patterns before making changes.
- Search for an existing helper, component, contract, or convention before creating a new one.
- Keep changes focused on the requested behavior. Do not perform unrelated refactors or cleanup.
- Preserve user changes and all existing comments unless the user explicitly asks to change them.
- For multi-step work, briefly report the completed step and the next step before continuing.
- Deliver product development in small, independently useful chunks. Complete and verify one clearly bounded behavior before starting the next; do not bundle an entire roadmap into one change.
- After completing each code or documentation change, include a concise Conventional Commit message for the completed work in the final response, even when the user does not explicitly request one.
- Treat red boxes or red markings in user screenshots as the primary area of focus.
- Never print, commit, or expose secrets from environment files or runtime configuration.

## Code Conventions

- Do not declare `type` or `interface` definitions inside React component files. Put them in `types.ts` or `{ComponentName}.types.ts`, depending on scope.
- Use `PascalCase` for React components and UI or feature folders under `src/components` and `src/views`.
- Use `camelCase` for regular functions and helpers, and `usePascalCase` for custom hooks.
- Keep infrastructure folders lowercase.
- Match the casing and naming style of sibling files before creating a file, function, or folder.
- Prefer clear names and small focused units over explanatory comments.
- Add concise comments when the intent is not obvious, especially for business rules, invariants, exceptions, workarounds, and edge cases.
- Do not remove, rewrite, or tidy existing comments unless explicitly requested.
- Keep shared request and response validation in `packages/contracts`; do not duplicate API schemas in the panel and API.

## Product Behavior Documentation

- `docs/calisma-sistemi.md` is the source of truth for verified OtelPanel business rules and manual acceptance scenarios.
- `docs/gelistirici-rehberi.md` is the source of truth for developer setup, repository commands, and verification workflows. Update it in the same change whenever those workflows or commands change.
- Review that document whenever a change affects observable PMS behavior. Add, update, or remove the relevant scenario in the same change.
- Document only behavior that is implemented in code or verified in the running system. Do not present planned or assumed behavior as current behavior.
- When a business rule changes, update its manual test steps and expected result as well.
- Purely visual changes that do not alter behavior do not require a scenario update.

## Database Changes

- Change the Drizzle schema first, then generate migrations with `pnpm db:generate`.
- Inspect generated SQL before applying it. Do not hand-edit generated migration metadata.
- Preserve existing data unless the requested behavior explicitly requires a data migration.
- Use the existing tenant-scoped access patterns and keep database constraints as the final concurrency-safe guard where applicable.

## Verification

- Husky and pre-commit hooks already enforce lint and type checks. Write code expected to pass them, but do not repeatedly run repository-wide lint or typecheck commands after every edit.
- Prefer the narrowest useful check: test the changed file or affected package, then run that package's typecheck when appropriate.
- Use repository scripts such as `pnpm --filter <package> test` and `pnpm --filter <package> typecheck` instead of invoking tool binaries directly.
- Add or update focused tests for business rules, validation, and non-trivial logic.
- Run `git diff --check` before handing off code changes.
- Investigate test failures related to the changed area; never hide or silently ignore them.

## Browser and Playwright Usage

- Do not run Playwright for routine UI changes, visual spot checks, or changes that can be verified through code inspection, focused tests, and type checking.
- If the root cause is identified from the code and the fix directly addresses that cause, do not use Playwright merely to confirm the UI behavior.
- Use Playwright only for highly specific UI problems that remain unresolved after code inspection and lighter verification methods, or when the user explicitly requests browser automation.
- Before using Playwright, state the exact unresolved browser behavior it is intended to investigate. If there is no unresolved question, do not run it.
- Always obtain the user's explicit approval immediately before every Playwright run. Earlier approval, implied approval, or general permission does not carry over to a later run.
- Keep any browser run narrowly scoped, avoid mutating real user data, and remove generated browser artifacts after verification.

## Common Commands

```bash
pnpm dev
pnpm --filter @otelpanel/panel test
pnpm --filter @otelpanel/panel typecheck
pnpm --filter @otelpanel/api test
pnpm --filter @otelpanel/api typecheck
pnpm --filter @otelpanel/contracts test
pnpm --filter @otelpanel/db typecheck
pnpm test:all
pnpm verify
pnpm db:generate
pnpm db:migrate
```
