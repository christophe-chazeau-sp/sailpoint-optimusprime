# Development

## Run locally

```bash
npm install
npm start
```

Open http://localhost:4200/. The development server forwards tenant calls through a local proxy (`proxy.conf.js`) to the tenant you sign in to, so the browser does not block them.

`registry.npmjs.org` is blocked on this network, so `.npmrc` points npm at a public mirror.

## Tests

```bash
npx ng test --watch=false
```

The tests run with Vitest and jsdom. The [tenant check](../tenant-check/README.md) scripts record how a tenant calculates test cases and turn the results into evaluator tests.

## Code layout

| Folder | Contents |
|---|---|
| `src/app/transform` | Transform catalog, parser, evaluator, explanation and the editable workspace |
| `src/app/editor` | Canvas (Rete), blocks pane, block form and JSON editor |
| `src/app/source` | Source pane: examples, tabs, test values, name and save actions |
| `src/app/inspector` | Right pane |
| `src/app/tenant` | ISC client, sign-in, plugin host, tenant transforms, identity preview, delete dialog |
| `src/app/guide` | Quick guide and guided tour |

## Version

`src/app/version.ts` is the version shown in the app. `package.json` keeps the same number with a trailing `.0` (`0.1` and `0.1.0`).

`scripts/pre-commit` runs `scripts/bump-version.mjs`, which increments the number after the dot (`0.1` becomes `0.2`) and stages both files. `npm install` copies that hook into `.git/hooks`, so the bump happens on the next commit.

## Publishing

Pushes to `main` run `.github/workflows/pages.yml`. The workflow builds the Angular app with base href `/sailpoint-optimusprime/` and deploys it to GitHub Pages, at https://christophe-chazeau-sp.github.io/sailpoint-optimusprime/.

The tenant features of the published site do not work, because browsers block calls from that site to ISC: run the app locally, or as a UI plugin.

The repository remote is https://github.com/christophe-chazeau-sp/sailpoint-optimusprime. Local credentials live in `.config/`, which Git ignores.
