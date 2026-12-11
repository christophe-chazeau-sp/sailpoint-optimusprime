# ISC Transform visualizer and editor — SailPoint ISC UI plugin

See SailPoint Identity Security Cloud (ISC) transforms as left-to-right data-flow diagrams, build and edit them from blocks, calculate every step with test values, and preview them on real identities of your tenant.

- **Open** a transform from the tenant (search by name), from a `.json` file, or start from an empty one.
- **Read** it as a left-to-right data flow: nested blocks sit on the left and flow into the blocks that contain them, ending in the transform's output on the right. The path actually taken is highlighted, and a plain-English sentence describes the whole transform.
- **Edit** it on the canvas: drag blocks from a palette, drop them on inputs or arrows, edit values in place, undo and redo. The JSON follows every edit.
- **Test** it locally: every step is calculated with the values you type, including references to other tenant transforms.
- **Preview** it on an identity of the tenant: fill the test values from a real identity, then let ISC calculate the result and compare it with the local one.
- **Save** it to the tenant: create, replace, rename, duplicate, and delete with a usage check and a backup download.
- **Guided tour** on first launch.

The plugin has no backend. ISC loads it in a sandboxed iframe, and the app calls the tenant's APIs directly from the browser with the signed-in user's token, obtained from `@sailpoint/ui-plugin-sdk`. The token carries the user's own rights, narrowed to the `apiScopes` declared in [`sp-ui-plugin.json`](sp-ui-plugin.json): the plugin can never do more than the user could do in ISC.

The same app also runs standalone, outside ISC, with its own sign-in form. See [Standalone mode](#standalone-mode).

> [!WARNING]
> Local results are a simulation. Velocity templates in particular are rendered by a JavaScript engine, not by ISC's Java engine. Read [Local evaluation and its limits](doc/evaluation.md) and check important transforms with **Run on tenant** before using them in production.

## Behaviour by user rights

| Feature | Needs | Without it |
|---|---|---|
| Edit, diagram, explanation, local evaluation, file upload | Nothing | — |
| Open and search tenant transforms; evaluate references | `idn:transform:read` | The tenant list and references report the API error |
| Create, save, rename, delete | `idn:transform:manage` | The save fails with the API's message |
| Find an identity | `sp:search:read` | The identity search fails |
| Fill test values from an identity's accounts | `idn:accounts:read` | Account values stay empty |
| Run on tenant | `idn:identity-profile:manage` and `idn:transform:manage` | The preview fails; local results still show |
| "Used by" list before deleting | `idn:identity-profile:read` | The dialog says identity profiles could not be checked |

Each feature also needs the user to hold the matching right in ISC, through their user level.

## Prerequisites

- Node.js 22 or later.
- The [SailPoint CLI](https://developer.sailpoint.com/docs/tools/cli) 2.8 or later, signed in to the tenant. Older versions reject the manifest's `iframeSandbox` field.
- The UI plugins feature and licence on the tenant. `sail ui-plugins list` reports when they are missing.

## Development

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Register the plugin, visible only to you:

   ```bash
   sail ui-plugins create --private
   ```

3. Upload a first build. Until the instance has one, the tenant shows "Plugin not found", even for your local copy:

   ```bash
   npm run plugin:deploy
   ```

4. Start the dev server with the plugin's security headers:

   ```bash
   npm run start:plugin
   ```

5. Link it and open the printed URL, which ends with `?spPluginDev=4200`. Accept the `https://localhost:4200` certificate first, and allow local network access if Chrome asks:

   ```bash
   sail ui-plugins link
   ```

ISC now loads your dev server instead of the uploaded build, for your identity only. `sail ui-plugins unlink` stops it.

Run the tests with `npx ng test --watch=false`.

## Deploy

```bash
npm run plugin:validate        # check sp-ui-plugin.json
npm run plugin:push-manifest   # only when sp-ui-plugin.json changed
npm run plugin:deploy          # build and upload
```

The upload goes to whichever tenant the CLI is signed in to. To open the plugin to every user, push the manifest without `--private`. To add it to the menus: **Admin › Global › System Settings › Customize Navbar**, a custom item, **Add sub menu item**, destination **Plugin**, then `optimus-prime`.

To install it in another tenant, sign the CLI in to that tenant and run `sail ui-plugins create`, then `npm run plugin:deploy`. See [Running as an ISC UI plugin](doc/ui-plugin.md) for visibility, slots and the details.

## Manifest notes

- **Alias:** `optimus-prime`. The CLI finds the instance by alias, so there are no plugin IDs to track.
- **`apiScopes`:** the six scopes in the table above.
- **`contentSecurityPolicies`:** `style-src 'unsafe-inline'`, for the inline styles Angular and CodeMirror add. No external scripts, fonts or images are loaded.
- **`iframeSandbox`:** `allow-downloads`, for the backup download before deleting a transform, and `allow-popups` with `allow-popups-to-escape-sandbox`, for the documentation links.
- **`slots`:** `full-page`, so the plugin is a page at `https://<tenant>/ui/plugin/<id>`. No `restrictToUsers` in the file: use `--private` or `--restrict-to-users` on `create` or `push-manifest`.
- **`name`** and **`description`:** English and French.
- **Build:** relative base href and `inlineCritical: false` in `angular.json`, because the plugin's CSP blocks the inline `onload` handler of critical CSS inlining.

## Standalone mode

Outside ISC, the app shows a sign-in form that accepts a JWT access token or a client ID and secret. Tokens and secrets stay in memory only.

- **Locally:** `npm start`, then http://localhost:4200/. The dev server forwards tenant calls through `proxy.conf.js`, so the browser does not block them.
- **GitHub Pages:** https://christophe-chazeau-sp.github.io/sailpoint-optimusprime/, published from `main`. Browsers block calls from that site to ISC, so only the offline features work there.

In standalone mode the built-in examples are available, and the guided tour starts from the **?** button.

## Scripts

| Script | Does |
|---|---|
| `npm start` | Standalone dev server, with the tenant proxy |
| `npm run start:plugin` | Dev server over HTTPS with the plugin's headers, for `sail ui-plugins link` |
| `npm run build` | Production build in `dist/sailpoint-optimusprime/browser` |
| `npm run watch` | Development build on every change |
| `npm test` | Unit tests (Vitest) in watch mode |
| `npm run plugin:validate` | Check `sp-ui-plugin.json` |
| `npm run plugin:push-manifest` | Apply `sp-ui-plugin.json` changes to the tenant |
| `npm run plugin:deploy` | Build, then upload to the tenant |

## Documentation

- [Features](doc/features.md)
- [Example diagrams](doc/examples.md)
- [Local evaluation and its limits](doc/evaluation.md)
- [Running as an ISC UI plugin](doc/ui-plugin.md)
- [Development](doc/development.md): code layout, versioning, publishing
