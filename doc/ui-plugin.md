# Running as an ISC UI plugin

The app runs inside a tenant as an ISC [UI plugin](https://developer.sailpoint.com/docs/ui-plugins/prerequisites). `sp-ui-plugin.json` declares it.

## What changes inside ISC

- **Connection:** the app connects to the tenant it runs in, as the signed-in user, through `@sailpoint/ui-plugin-sdk` (`src/app/tenant/plugin-host.ts`). There is no sign-in form and no proxy, and the token is renewed through the SDK before each call.
- **Rights:** the token carries the user's own rights, narrowed to the manifest's `apiScopes`. The plugin can never do more than the user could do in ISC.
- **Interface:** the **Examples** tab is hidden and the app starts with an empty transform. **New empty transform** is in the **Tenant** tab.
- **Guided tour:** it starts on its own the first time the plugin is opened in a browser. The flag is kept in the browser's local storage (`sailpoint.optimusprime.pluginTourSeen`), so a new browser or cleared site data shows it again. When storage is unavailable, the tour does not start on its own.
- **Sandbox:** the plugin runs in a sandboxed iframe without `allow-forms` or `allow-modals`. The app uses no `<form>` submission and no `alert()` or `confirm()`, and its confirmations are shown in place.

## Prerequisites

- The UI plugins feature and the `idn:ui-plugins` licence on the tenant. `sail ui-plugins list` reports when they are missing.
- The [SailPoint CLI](https://developer.sailpoint.com/docs/tools/cli) 2.8 or later, signed in to the tenant. Older versions reject the manifest's `iframeSandbox` field.
- On WSL, where the CLI cannot use a keyring, sign in with the `SAIL_BASE_URL`, `SAIL_CLIENT_ID` and `SAIL_CLIENT_SECRET` environment variables.

## Register the plugin

```bash
sail ui-plugins create --private
npm run plugin:deploy
```

`create` registers the instance under the alias `optimus-prime` and writes the plugin's `Content-Security-Policy` and `Permissions-Policy` headers into `angular.json`, so the dev server behaves like the tenant. Upload a first build right away: until the instance has one, the tenant shows "Plugin not found", even for your local copy.

## Develop inside the tenant

```bash
npm run start:plugin     # https://localhost:4200 with the plugin's headers
sail ui-plugins link     # prints https://<tenant>/ui/plugin/<id>?spPluginDev=4200
```

Open the printed URL. The `spPluginDev` parameter makes ISC load the plugin from your dev server instead of the uploaded build, with a **Local Dev** badge, so changes show on reload without building or uploading.

- The override applies to your identity only. Other users, and you without the parameter, get the uploaded build. `sail ui-plugins unlink` removes it.
- Accept the `https://localhost:4200` certificate in the browser first.
- Chrome may ask to let the tenant reach your local network (loopback addresses). Allow it, or the page stays blank.
- After `push-manifest`, run `link` again and restart the dev server, so the local headers match the new policies.

## Deploy

```bash
npm run plugin:validate        # offline check of sp-ui-plugin.json
npm run plugin:push-manifest   # only when sp-ui-plugin.json changed
npm run plugin:deploy          # build, then upload dist/sailpoint-optimusprime/browser
```

`upload` deploys to whichever tenant the CLI is signed in to: the alias identifies the instance, so there are no plugin IDs to track. Manifest changes apply without uploading again, and assets apply without pushing the manifest again.

## Who sees the plugin

- `--private` on `create` or `push-manifest` restricts every slot to your own identity. `--restrict-to-users <id>,<id>` restricts it to up to 10 identities. Both replace any `restrictToUsers` in the file.
- To open it to everyone, push the manifest without those flags: `sp-ui-plugin.json` has no `restrictToUsers`. Check from another user's session.
- A slot is a place in the ISC interface where the plugin appears. The only documented slot is `full-page`, which shows the plugin as its own page at `https://<tenant>/ui/plugin/<id>`. A slot can also require capabilities, which applies even when the URL is opened directly:

  ```json
  "slots": [{ "slotId": "full-page", "requiredCapabilities": ["ORG_ADMIN"] }]
  ```

- Add it to the menus: **Admin › Global › System Settings › Customize Navbar**, a custom item, **Add sub menu item**, destination **Plugin**, then `optimus-prime`. **Required Capabilities** there only hides the menu item.

## Install in other tenants

There is no marketplace: each tenant gets its own instance. The build does not depend on the tenant, because the app reads the tenant's API address from the SDK at startup. Signed in to the other tenant:

```bash
sail ui-plugins create          # add --private for a first test
sail ui-plugins upload
```

Then add the navbar item in that tenant. Someone without this repository needs only `sp-ui-plugin.json` and the built `dist/sailpoint-optimusprime/browser` folder: `sail ui-plugins create`, then `sail ui-plugins upload --out-dir <folder>`. A tenant can hold 20 plugins.

## Manifest notes

- **`apiScopes`**, by feature:

  | Scope | Used for |
  |---|---|
  | `idn:transform:read` | Listing and opening the tenant's transforms |
  | `idn:transform:manage` | Saving, renaming and deleting transforms, and the temporary copy of **Run on tenant** |
  | `sp:search:read` | Finding identities in **Test › Identity** |
  | `idn:accounts:read` | Reading an identity's accounts |
  | `idn:identity-profile:manage` | The identity preview behind **Run on tenant** |
  | `idn:identity-profile:read` | Listing the identity profiles that use a transform before deleting it |

- **`contentSecurityPolicies`:** `style-src 'unsafe-inline'`, because Angular and CodeMirror add inline styles. Everything else is the deny-by-default baseline: no external scripts, fonts or images.
- **`iframeSandbox`:** `allow-downloads`, for the backup download before deleting a transform, and `allow-popups` with `allow-popups-to-escape-sandbox`, so the (i) links open the SailPoint documentation in a normal new tab.
- **`permissionPolicy`** and **`iframeAllow`** are empty.
- **`name`** and **`description`** are maps of locale to text, currently `en` and `fr`. Add a language as another key, such as `"de"`, then push the manifest. ISC uses the name wherever it lists the plugin. The navbar item has its own labels.
- The build uses a relative base href (`./`) and turns off critical CSS inlining (`inlineCritical: false` in `angular.json`), whose inline `onload` handler the plugin's CSP blocks. The GitHub Pages build passes its own `--base-href`.
- CodeMirror draws its lint underline with a `data:` image, which the plugin's `img-src` blocks: the underline is missing inside ISC, and nothing else is affected.
