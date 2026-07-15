# Obsidian Vault Storage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make MoneyDuck a login-free GitHub Pages application that persists all finance data as Markdown and image files inside a user-selected Obsidian Vault.

**Architecture:** Pure record codecs convert between the existing finance types and Markdown. A browser File System Access adapter performs all Vault I/O, while a React hook coordinates connection, refresh, and write-first state updates. The Next.js application is statically exported and published by GitHub Actions.

**Tech Stack:** Next.js 14, React 18, TypeScript, js-yaml, Vitest, browser File System Access API, GitHub Pages.

## Global Constraints

- Support desktop Chrome and Edge in the first release.
- Never read or write outside `<selected-vault>/MoneyDuck/`.
- Keep the browser UI as the primary interaction surface.
- Do not upload Vault contents, financial records, images, paths, or handles.
- Preserve unknown YAML frontmatter fields when rewriting records.
- Apply state changes only after the corresponding file operation succeeds.

---

### Task 1: Markdown record codecs

**Files:**
- Create: `src/lib/finance-types.ts`
- Create: `src/lib/markdown-codec.ts`
- Test: `src/lib/markdown-codec.test.ts`
- Modify: `package.json`

**Interfaces:**
- Produces `RecordKind`, finance record types, `parseRecord(kind, text)`, `serializeRecord(kind, record, unknownFrontmatter)`, `sanitizeFilename`, and `recordFilename`.

- [ ] Add Vitest and js-yaml, then add a test script.
- [ ] Write failing round-trip tests for every record type, settings, unknown metadata, malformed input, and safe collision-resistant filenames.
- [ ] Run the focused tests and confirm failure because the codec is missing.
- [ ] Extract shared finance types and implement the smallest codec that passes the tests.
- [ ] Run focused tests and confirm they pass.

### Task 2: Vault file adapter

**Files:**
- Create: `src/lib/vault-storage.ts`
- Test: `src/lib/vault-storage.test.ts`

**Interfaces:**
- Consumes the Markdown codec and finance types.
- Produces `VaultStorage`, `connectVault`, `loadFinanceState`, `saveRecord`, `deleteRecord`, `saveWishImage`, and feature detection.

- [ ] Write failing tests using an in-memory directory-handle implementation for directory creation, load isolation, writes, renames, deletes, and image cleanup.
- [ ] Run the focused tests and confirm they fail for missing behavior.
- [ ] Implement the Vault adapter with all access confined to the `MoneyDuck` subtree.
- [ ] Run focused tests and confirm they pass.

### Task 3: Replace Supabase state and authentication

**Files:**
- Create: `src/hooks/use-vault-finance.ts`
- Test: `src/hooks/use-vault-finance.test.ts`
- Modify: `src/app/page.tsx`
- Modify: `package.json`
- Modify: `package-lock.json`

**Interfaces:**
- Consumes `VaultStorage`.
- Produces connected/loading/error state plus refresh and CRUD actions used by the existing UI.

- [ ] Write failing tests proving writes precede UI state changes and failed writes preserve previous state.
- [ ] Run tests and confirm the expected failures.
- [ ] Implement the hook and replace the auth screen with Choose Vault, Refresh, and Change Vault controls.
- [ ] Route every existing create, edit, delete, settings, split, allocation, and image operation through Vault storage.
- [ ] Remove Supabase imports, authentication, migration UI, environment requirements, and dependency.
- [ ] Run hook and codec tests and confirm they pass.

### Task 4: Static export and GitHub Pages

**Files:**
- Modify: `next.config.mjs`
- Create: `.github/workflows/pages.yml`
- Create: `README.md`

**Interfaces:**
- Produces the `out/` static artifact and a Pages workflow for the `main` branch.

- [ ] Configure static export, unoptimized images, and repository base path through `GITHUB_ACTIONS` and `GITHUB_REPOSITORY`.
- [ ] Add a workflow that installs dependencies, tests, builds, and deploys `out/` to Pages.
- [ ] Document supported browsers, Vault selection, data location, local development, and Pages activation.
- [ ] Build without Supabase environment variables and verify `out/index.html` exists.

### Task 5: Verification and repository setup

**Files:**
- Modify only files required to resolve verification failures.

- [ ] Run the entire test suite.
- [ ] Run lint and the production static build.
- [ ] Scan output and source to confirm Supabase is absent from the runtime bundle and no `.env.local` is tracked.
- [ ] Initialize Git, create the `main` branch, and commit the verified project without local secrets.
- [ ] Report the remaining external step: creating or selecting the GitHub repository and enabling Pages if no authenticated remote is available.
