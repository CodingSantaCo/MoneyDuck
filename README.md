# MoneyDuck

MoneyDuck is a local-first personal finance dashboard. The website is the main interface; all data is stored as readable Markdown files inside a `MoneyDuck` folder in an Obsidian Vault selected by the user.

## Use

Open the site in desktop Chrome or Edge, choose your Obsidian Vault, and approve read/write access. MoneyDuck creates folders for wishes, jars, transactions, income, recurring costs, owned items, diary entries, settings, and images. Clearing browser data does not delete these files; choose the same Vault again to reconnect.

Use **Refresh Vault** after editing MoneyDuck files directly in Obsidian. Avoid editing the same record simultaneously in Obsidian and the website.

## Local development

```sh
npm install
npm run dev
```

The local site is available at `http://localhost:3000`.

## GitHub Pages

Push the `main` branch to a GitHub repository. In repository settings, choose **GitHub Actions** as the Pages source. The included workflow tests, builds, and deploys the static `out/` directory automatically.

No Vault data or local file paths are uploaded to GitHub.
