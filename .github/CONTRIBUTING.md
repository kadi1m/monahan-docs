# Working on Monahan Docs

The text of the docs is not in this repo. Each project keeps its own docs next to its code, and the site copies them in when it is built. To fix a page, use **Edit page** at the bottom of it, which opens the right repo.

## Add a project

**1. In the project's repo**, make a `docs` folder:

```
docs/
  docs.json        what the site shows about the project
  index.md         the overview page
  install.md       any other pages
  openapi.yaml     optional, makes an API reference
```

`docs.json`:

```json
{
  "name": "wg-m-core",
  "tagline": "A small private network for your servers, laptops and phones.",
  "status": "Preview",
  "sidebar": [
    { "label": "Set up", "pages": ["install", "join"] },
    { "label": "Run it", "pages": ["update"] }
  ],
  "openapi": "openapi.yaml"
}
```

Only `tagline` is required. `index` is always the first page and is not listed. Every other page must be in the sidebar, or the build stops and says so.

Each page starts with a title:

```md
---
title: Install
description: One sentence for search engines.
---
```

Link between pages with `../install/`, or `./install/` from `index.md`. Pictures go in the same folder.

Say above a code block where it runs, with a title that starts with "On":

````md
```sh title="On the hub"
sudo wg-m-core allow web db
```
````

### Let the reader fill in their own values

Nobody should have to edit a command. Write `{{NAME}}` where a value goes, also in the title of a block or in a table:

````md
```sh title="On the hub"
sudo wg-m-core allow {{FROM}} {{TO}}
```
````

and describe it in `docs.json`:

```json
"inputs": {
  "FROM": { "type": "name", "label": "The machine that starts the connection", "example": "web" },
  "TO": { "type": "name", "label": "The machine it connects to", "example": "db", "hint": "Lower-case letters, digits and dashes" }
}
```

The page then has a box for each value above the first command that needs it, and completes every command on the page while the reader types. Copy refuses until the boxes are right, so nobody runs the example by accident. Give a `default` instead of an `example` if the value works for most people as it is, and `options` to let them choose from a list.

The types are in [src/fields.mjs](../src/fields.mjs). Each allows only characters that are safe in a shell; keep it that way when you add one. What readers type stays in their browser. Never ask for a password or key this way: let the command ask for it with `read -rsp`.

### Show an example for each line of a table

Call the last column `Example`. It shows only while the reader points at a line, or taps it on a phone. The first line of an example is the whole command, which **Copy** takes; the lines after it are what it prints. Separate them with `<br>`:

```md
| Command | | Example |
|---|---|---|
| `rules` | who may reach whom | `sudo wg-m-core rules`<br>`web   db` |
```

**2. Here**, add the repo to [projects.mjs](../projects.mjs). The order there is the order on the landing page. Add it to the table in the [README](../README.md) too.

A project can also have a figure on the landing page that shows what it does: `src/figures/REPO-NAME.astro`.

## See it on your PC

```sh
npm ci
npm run dev
```

If a project's repo sits next to this folder, its docs come from there, so you can check changes before you push them. Run `npm run sync` to copy them again while the site is running. Otherwise they come from GitHub.

## Publish

GitHub builds the site on every push here, and every six hours to pick up changes in the other repos. To publish such a change right away, run the workflow **publish** by hand from the Actions tab.

Set up once: **Settings → Pages → Source: GitHub Actions**. The address is in [site.mjs](../site.mjs), also for using your own domain.
