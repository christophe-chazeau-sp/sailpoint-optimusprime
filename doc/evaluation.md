# Local evaluation and its limits

Local results are a simulation of ISC. Check important transforms with **Run on tenant** before using them in production.

## What is calculated locally

The app calculates these types locally: `accountAttribute`, `identityAttribute`, `lower`, `upper`, `trim`, `base64Encode`, `base64Decode`, `decomposeDiacriticalMarks`, `normalizeNames`, `concat`, `join`, `firstValid`, `static`, `conditional`, `indexOf`, `lastIndexOf`, `leftPad`, `rightPad`, `substring`, `split`, `replace`, `replaceAll`, `lookup`, `dateFormat`, `dateMath`, `dateCompare`, `e164phone`, `iso3166`, `displayName`, `randomAlphaNumeric`, `randomNumeric`, `uuid` and `usernameGenerator`.

`reference` is calculated when a tenant is connected: the step runs the tenant transform it names, passing its `input` or, without one, the implicit input. The inputs that transform reads appear in **Values**. A missing name or a cycle of references is reported on the step. The tenant's saved copy is used, so unsaved edits to a referenced transform are not seen.

Not calculated locally (the step reports why):

- `rule`: rules are code that runs only on the tenant. Use **Run on tenant** to calculate a transform that calls a rule, directly or through a reference.
- `rfc5646`: the language table is not available offline.

Partly calculated:

- `iso3166` only produces the `alpha2` format.
- `e164phone` knows the calling codes of common regions only.
- `usernameGenerator` renders the first pattern only, with an empty `$uniqueCounter`, and does not check uniqueness.
- `randomAlphaNumeric`, `randomNumeric` and `uuid` give a new random value on every calculation.

The [tenant check](../tenant-check/README.md) scripts run recorded cases on a tenant and turn the results into tests, so the local evaluator has to agree with ISC on them.

## Warnings

### Velocity is simulated

ISC renders `static` values, `replace` replacements and other templates with Apache Velocity, written in Java. The app uses [velocityjs](https://github.com/shepherdwind/velocity.js), a JavaScript engine, and adapts it to what the tenant showed:

- **Strict mode:** printing an undefined or `null` reference is an error, even when written `$!x`.
- **Unset variables:** `#set($x = null)` leaves `$x` unset, so printing it afterwards fails.
- **True and false in `#if`:** only `null` and `false` count as false. An empty string counts as true.
- **Java string methods:** methods such as `substring`, `split` and `replaceAll` follow Java's rules, including errors for out-of-range indexes.

Anything outside the recorded cases can still differ: other Java methods, number formatting, macros, or unusual syntax. Steps that use Velocity carry a **V** bubble as a reminder. Test them with **Run on tenant** before production.

### `#set($forceNull = null)$forceNull` does not return null

A popular way to force a null result fails on the tenant instead, with *Error rendering template: $forceNull has no value*. Two details make it worse:

- **Inside a `replace`:** the `replacement` is rendered **before** the regex is applied, so it fails even when the regex does not match.
- **Under `firstValid` with `ignoreErrors`:** the error is turned into null for **every** input, not only the one you wanted to clear.

To return null only in some cases, render an undefined variable only in that branch, and wrap the step in a `firstValid` with `ignoreErrors: true`:

```json
{
  "type": "firstValid",
  "attributes": {
    "ignoreErrors": true,
    "values": [
      {
        "type": "static",
        "attributes": {
          "license": { "type": "conditional", "attributes": { "...": "..." } },
          "value": "#if($license == 'NULL_VALUE')$noValue#{else}$license#end"
        }
      }
    ]
  }
}
```

### Dates

- All dates are calculated in **UTC**. `now` is your computer's clock at the time of the calculation, so results near midnight or near a threshold (such as `now-60d`) can differ from a later identity refresh.
- `dateFormat` returns null, without an error, for an input that does not match `inputFormat`, as the tenant does. With `ISO8601` as the input format, only `yyyy-MM-ddTHH:mm:ss.SSS` plus a zone is accepted.
- `dateMath` prints dates in Java's format (`2026-02-28T00:00Z`), clamps month ends (January 31 plus one month is February 28), and rounds up to the start of the next unit.
- A `dateMath` expression that starts with `now` ignores its input. Any other expression applies to the input date.

### Several accounts on one source

When an identity has several accounts on the same source, ISC sorts them by creation date, oldest first, and uses the first one with a non-null value. On an `accountAttribute` step, `accountSortAttribute`, `accountSortDescending`, `accountReturnFirstLink`, `accountFilter` and `accountPropertyFilter` change that rule. The implicit input of an identity profile mapping always uses the default rule.

The app does not apply this rule yet:

- **Local calculation:** it ignores those options and reads one value per source and attribute.
- **Identity preview:** it fills that value from the first matching account the API returns, which may not be the one ISC uses.

When it matters, compare with **Run on tenant**.

### What Run on tenant changes

- **A temporary transform:** ISC's preview only works with saved transforms. The app saves a copy named `optimusprime-preview-…`, runs the identity preview (`POST /v3/identity-profiles/identity-preview`), and deletes the copy afterwards, even when the preview fails. Your own transforms are not touched, and nothing is saved on the identity.
- **Mapped attribute:** the preview maps the transform onto the identity's `displayName` attribute, which every tenant has. It affects only the preview result.
- **Permissions:** your credentials must be allowed to create and delete transforms, search identities, list accounts and run identity previews.
- **Where to use it:** prefer a sandbox or development tenant.

### Credentials

These apply to the standalone app; the UI plugin uses the signed-in user's session.

- JWT access tokens expire after a few minutes. Paste a new one when the tenant strip turns red.
- Tokens and secrets are never written to disk or to browser storage. Only the tenant address is remembered.
