# MoneyDuck Obsidian Vault Storage Design

## Goal

Replace Supabase authentication and cloud persistence with direct read/write access to an Obsidian Vault while keeping MoneyDuck's primary user interface in the browser. Publish the resulting static Next.js application with GitHub Pages.

## Supported environment

- Desktop Chrome and Edge are the supported browsers for the first release.
- The application is served over HTTPS from GitHub Pages.
- Mobile browsers and browsers without directory read/write access are out of scope for the first release.
- The user explicitly selects an existing Obsidian Vault directory. MoneyDuck never attempts to discover or access other local directories.

## User experience

The MoneyDuck website remains the main interface for dashboards, wishes, jars, transactions, income allocation, recurring costs, owned items, and diary entries.

On first use, the landing screen explains local-file storage and offers a **Choose Obsidian Vault** button. After the user grants read/write permission, MoneyDuck creates or opens a `MoneyDuck` directory inside that Vault and loads its records.

The application retains the selected directory handle when the browser permits it. A later session may require the user to grant permission again. Clearing browser data can remove the remembered handle but cannot delete the Markdown data in the Vault; the user restores access by selecting the same Vault again.

The application provides:

- a visible indication of the currently connected Vault;
- a **Refresh from Obsidian** action for changes made outside MoneyDuck;
- a **Change Vault** action;
- clear unsupported-browser and permission-denied messages;
- per-file error reporting without overwriting malformed files.

## Vault layout

MoneyDuck owns only the following subtree:

```text
<Vault>/MoneyDuck/
├── settings.md
├── wishes/
├── jars/
├── transactions/
├── income/
├── recurring-costs/
├── owned-items/
├── diary/
└── assets/
```

Each record is stored as one Markdown file. Images selected for wishes are copied into `MoneyDuck/assets/`. MoneyDuck must not modify files outside `MoneyDuck/`.

## Markdown format

Each record uses YAML frontmatter for machine-readable fields and a Markdown body for human-readable content. The frontmatter always contains a stable `id` and `type`. Filenames are readable slugs with the stable ID appended to prevent collisions, for example `Japan spring trip--wish-123.md`.

Example wish:

```markdown
---
id: wish-123
type: wish
targetAmount: 4200
currentAmount: 1350
priority: Medium
coreWish: true
image: ../assets/japan--wish-123.jpg
---

# Japan spring trip

Flights, ryokan stays, train pass, and food budget.
```

The Markdown formats preserve all fields in the current `FinanceState` model:

- wishes: title, description, target/current amount, image, priority, and core-wish status;
- jars: name, target/current amount, and linked wish ID;
- goose transactions: type, amount, note, and date;
- income records: total and allocated amounts, note, and date;
- recurring costs: name, amount, currency, cadence, next date, category, and active state;
- owned items: name, amount, currency, purchase date, category, target daily cost, and active state;
- diary entries: title, body, optional amount, and date;
- settings: income split percentages and default currency.

Unknown frontmatter fields are preserved when MoneyDuck rewrites a record so that user-added Obsidian metadata is not silently destroyed.

## Data flow

At connection time, a Vault storage adapter ensures the directory structure exists, reads the supported Markdown files, parses them into `FinanceState`, and reports malformed records separately.

All create, update, and delete operations write to the Vault first. The in-memory interface state changes only after the file operation succeeds. This avoids showing changes that were not persisted.

The refresh action rereads all MoneyDuck files. External edits made in Obsidian become visible after refresh. MoneyDuck does not continuously watch the directory in the first release.

Deleting a record removes its Markdown file after an explicit confirmation. Replacing or deleting a wish image removes an image only when no remaining wish references it.

## Application structure

The existing large page component remains responsible for presentation during this focused migration, but persistence and serialization are extracted into bounded modules:

- Markdown codecs convert between typed records and Markdown text.
- A Vault storage adapter owns directory selection, permission checks, directory creation, file reads, file writes, renames, and deletes.
- A React state layer coordinates loading, refresh, errors, and the existing interface components.

Supabase client code, authentication screens, environment-variable requirements, and the Supabase dependency are removed. The existing SQL file may remain as historical material but is not used by the application.

## GitHub Pages deployment

Next.js is configured for static export. The GitHub repository contains an automated Pages workflow that installs dependencies, runs tests, builds the export, and publishes the generated static site.

The configuration supports a project-site path such as `https://<owner>.github.io/MoneyDuck/`. Browser file access is initiated only by a user gesture and only after the HTTPS page loads.

No Vault contents, financial records, images, local paths, or directory handles are committed to GitHub or uploaded by the deployment workflow.

## Error handling and safety

- Unsupported browsers receive an explanatory screen rather than a broken application.
- Permission denial leaves the Vault untouched and allows another selection attempt.
- Malformed files are skipped, listed by filename, and never rewritten until the user fixes or explicitly replaces them.
- Failed writes preserve the previous in-memory state and show an actionable error.
- File replacement uses a complete write followed by close; MoneyDuck never intentionally leaves partial serialized content.
- Filename sanitization prevents path traversal and characters that are invalid on common desktop filesystems.
- Existing unrelated files in the `MoneyDuck` subtree are ignored rather than deleted.

## Migration

Automatic Supabase-to-Obsidian migration is outside the first release because it would require retaining the authentication interface being removed. The initial implementation starts with the current sample data only when creating a brand-new empty `MoneyDuck` directory; an existing MoneyDuck directory is never seeded or overwritten.

If preserving existing Supabase records becomes necessary, it will be handled later as a separate explicit export/import feature.

## Testing and acceptance criteria

Automated tests cover:

- round-trip Markdown serialization for every record type and settings;
- preservation of unknown frontmatter fields;
- malformed-file isolation;
- filename sanitization and collision prevention;
- state changes occurring only after successful storage operations;
- static-export configuration.

Manual acceptance checks verify:

1. Select an Obsidian Vault and create the MoneyDuck directory structure.
2. Create, edit, refresh, and delete each record type through the website.
3. See those changes as readable Markdown in Obsidian.
4. Edit a supported field in Obsidian and see it after **Refresh from Obsidian**.
5. Reload the page and reconnect to the same Vault without losing data.
6. Clear site data, reselect the same Vault, and recover all records.
7. Deny permission and confirm no file is changed.
8. Build a static GitHub Pages artifact without Supabase environment variables.

The feature is complete when these checks pass in desktop Chrome or Edge and the published GitHub Pages site can reconnect to the selected local Vault.
