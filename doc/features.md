# Features

## The source pane

The left pane has the tenant status at the top, then three numbered sections. Each section folds by its title, and the app remembers which ones are folded.

1. **Open a transform**, with three tabs:
   - **Tenant:** **New empty transform** to start from a blank canvas, and a search of the connected tenant's transforms. This tab opens on its own when you connect.
   - **Examples:** the built-in examples. Not shown in the UI plugin.
   - **File:** choose a `.json` file, or drop one.
2. **JSON document:** the transform itself. Paste or type JSON here. When this section is folded and the JSON is invalid, its title says so. Below it:
   - **Name** renames the transform, even before a block is connected to **out**. **Duplicate** turns it into a copy with a free name.
   - When connected, **Create in tenant** saves a new transform, and **Save to tenant** replaces the tenant transform of the same name after you confirm. ISC cannot rename a transform, so after renaming one opened from the tenant, **Rename in tenant** creates it under the new name and deletes the old one, and **Save as a copy** keeps both. Identity profiles and transforms that use the old name are not updated. A built-in transform, or one whose type differs, has to be saved under a new name.
   - **Delete from tenant…** opens a dialog that lists the transforms and identity profile mappings still using the transform. It offers to download the tenant's copy as a `.json` file, or to rename it to `<name> (deleted <date>)` instead of deleting it. Deleting for good asks you to type the name. The editor keeps the transform, unsaved, so **Create in tenant** can restore it.
3. **Test**, with two tabs:
   - **Values:** the values the transform reads (see [Test values](#test-values-and-local-evaluation)).
   - **Identity:** preview with a real identity of the tenant (see [Preview](#preview-with-a-tenant-identity)).

## JSON and diagram

The diagram follows the JSON as you type. When the JSON is invalid, the last valid diagram stays and the editor marks the error. Clicking in the JSON selects the matching step, and selecting a step highlights its JSON.

## Connect to a tenant

In the UI plugin, the app is connected to its tenant from the start, as the signed-in user, and none of this applies. In the standalone app:

- The strip under the title always shows whether you are connected. Click **Connect** to open the sign-in form.
- Sign in with a **JWT access token**, or with a **client ID and secret**.
- The tenant can be a name (`acme`), a UI address (`acme.identitynow.com`), or an API address (`acme.api.identitynow.com`). Demo and preprod domains (`identitynow-demo.com`, `identitynow-preprod.com`) work too. The API host is filled in when it is missing.
- When connected, the strip turns green and shows the tenant, with a **Disconnect** link.
- With a JWT, the strip counts down to the token's expiry. It turns amber in the last two minutes and red once the token has expired.
- A JWT issued by another tenant, or one that has already expired, is refused before any call, with a message saying why.
- In **Open a transform › Tenant**, search the tenant's transforms by any part of their name, and click one to load it.

The token and the secret stay in memory only. The tenant address and the sign-in method are remembered in the browser.

## Read the diagram

### How the diagram is laid out

In JSON, a transform is written from the outside in: the outer step comes first, and the steps it needs are nested inside its attributes. The diagram turns this around and reads like a flow of data, from left to right:

- **Nested blocks sit on the left.** A block that is the value of another block's attribute (its `input`, a `values` entry, a condition, a variable) is drawn to the left of that block.
- **Arrows flow into the containing block.** Each arrow carries a block's result into the attribute that holds it, and is labelled with that attribute's name.
- **The outermost step is on the right**, connected to the **out** pill, which shows the transform's final result. The **in** pill, on the far left, is the implicit input.

So the deepest steps, those that read source data, are on the left, and each step to the right uses their results. For example, `{"type": "lower", "attributes": {"input": {"type": "trim", ...}}}` is drawn as **trim → lower → out**.

Editing follows the same rule. To give a block an input, put the new block on its left and connect it to that input: drop it on the input line, or drag from its output dot. A block plugged into a variable feeds that variable the same way.

### Reading tips

- Each step is a box. Literal values are pills sized to their text. The **in** pill is the transform input, and the **out** pill shows the final result: green when it succeeds, red when it fails.
- A dashed **Implicit input** box marks where a step reads the value of the source attribute the transform is mapped to.
- Steps that were calculated are joined by blue arrows. Branches that were not used stay gray.
- A conditional may declare extra attributes as variables. Dashed arrows labeled with the variable's name and current value run from the conditional to each step that reads it.
- Steps that use Velocity show a **V** bubble. Hover over it for a reminder that the tenant may behave differently.
- Drag boxes around. The diagram buttons reset the layout, the zoom, or both. The minimap button shows an overview of large transforms.
- The left pane can be resized (double-click the splitter to reset it). Each side pane can be folded, and the app remembers your choice.

## Plain-English explanation

Under **Transform output**, the **What it does** card reads the whole transform as one sentence. For example: "Returns 'terminated' if `endDate` is on or before now; otherwise 'active' if `startDate` is on or before now; otherwise 'preHire' if `startDate` is after now; otherwise 'active'."

- Nested conditionals and date comparisons are read as one chain of "otherwise ... if ..." clauses.
- Conditional variables and steps nested too deeply to read inline are explained in "Where ..." lines under the sentence.
- Known pitfalls show as warnings, such as `#set($x = null)$x`, which fails on the tenant, and Velocity templates in general.
- Names of attributes, sources and patterns are shown as chips. The card starts folded, and a test-tube icon before its title marks it as an experimental guess. Click its title to open it, and the app remembers whether it is open.

The explanation is built from rules, without AI, so it works offline and gives the same answer every time. It says what the transform literally does, not why.

## Inspect a step

Select a step to see, in the right pane:

- **In plain English:** one line saying what the step does, such as "Returns the identity's `email` in lowercase."
- Its name, type, description and output.
- The variables it declares, with their values.
- Every input with its value. The input the step actually used is highlighted, for example the branch a conditional took, or the lookup entry it matched.
- Its Velocity template, when it has one.
- Its own JSON.
- **Edit** and **Delete** buttons, and an **Unplug** button on each connected input.

## Edit a transform

- **Blocks pane:** every transform type, in folded sections (Sources, Text, Dates, Logic, Formats, Generators). Search finds blocks by name, type or description and opens the matching sections. Drag a block onto the canvas, or double-click it.
- **Transform documentation:** the (i) next to a block in the Blocks pane, in the block form's title and in the right pane's title shows, on hover, what the transform does and its arguments. Clicking it opens the transform's page in the SailPoint developer documentation in a new tab.
- **Block form:** a form opens to set up the new block. Common attributes have their own fields. A block that reads an input can take a typed value, such as `"input": "fr"` for ISO3166, a block connected on the canvas, or nothing, to read the implicit input. Tables, patterns and other structured attributes are edited as raw JSON. Attributes the form does not know are kept as they are.
- **Edit a block:** double-click it, or use **Edit** in the right pane.
- **Edit a value on the canvas:** click a value pill such as `"Foo"` to select it, then click it again to type a new value. Enter or clicking away saves it, and Escape cancels. A number or true/false stays one when the new text still reads as one.
- **Connect blocks:** drag from a block's output dot to another block's input dot, or to **out**. An output feeds one input at a time, so connecting it elsewhere moves the arrow. Pick an arrow up by its end to move it or drop it, or click an arrow and press Delete to disconnect it.
- **Drop a block on an input:** drop a block from the Blocks pane onto a block's empty input, such as concat's **values +** line or its dot, or onto **out** when nothing is connected to it. Dropped on the box elsewhere, it fills the box's first empty input. The box glows green and the input it will fill is highlighted. The block form opens, and the new block is plugged in on save. An unconnected block dragged onto an input is plugged in the same way. Leave the new block's own input empty to make it read the implicit input.
- **Insert a block on an arrow:** drop a block from the Blocks pane onto an arrow, or drag an unconnected block onto one. The arrow glows while the block is over it. On drop, the block sits between the arrow's two ends: the source feeds the block's first free input (or its list, such as concat's values), and the block takes the source's place. The block form does not ask for the input the arrow fills. The block moves just after the source, and the boxes after it shift right to make room.
- **Unconnected blocks:** they float on the canvas with a **Not connected** badge, and stay out of the JSON until you connect them.
- **Delete:** the trash button on a block, Delete or Backspace with a block selected, or **Delete** in the right pane. Blocks plugged into the deleted one stay on the canvas, unconnected.
- **Undo and redo:** Ctrl+Z, and Ctrl+Y or Ctrl+Shift+Z, or the buttons over the canvas. Typing in the JSON editor counts as one step.

Every edit updates the JSON document and keeps its formatting. Boxes keep their positions while you edit, and **Reset layout** arranges them again.

## Use the implicit input

The implicit input is the value of the source attribute the transform is mapped to in an identity profile. A block reads it when its type takes an input (text, date, lookup, pad, replace, split, substring, phone, country and Base64 blocks, and Rule) and its **Input** is left empty, with nothing plugged into it. On the canvas it then has an arrow from the **in** pill, and **Implicit input** appears in **Test › Values**.

Concatenation, Conditional, First valid, Static, Account attribute and Identity attribute do not read it. To use it in a concat, drop an input-taking block with an empty input onto the concat's **values +** line. For example, with the transform mapped to a department code:

```json
{
  "type": "concat",
  "attributes": {
    "values": [
      { "type": "lookup", "attributes": { "table": { "ENG": "Engineering", "default": "Other" } } },
      " (",
      { "type": "upper", "attributes": {} },
      ")"
    ]
  }
}
```

A **Reference** block with an empty input passes the implicit input on to the transform it names.

## Test values and local evaluation

The **Values** tab of **Test** lists everything the transform reads: the implicit input, account attributes (by source) and identity attributes. Type a value in each field, or leave it blank for null. Blank fields have a light red background and a "no value" tag, and the **Test** title shows how many are still blank. The diagram, the right pane and the transform output update as you type. What is and is not calculated locally is described in [Local evaluation](evaluation.md).

## Preview with a tenant identity

When connected to a tenant, the **Identity** tab of **Test**:

1. **Find an identity** by name or email. The exact text is searched first. If nothing matches, each word is searched as the start of a name or email.
2. **Fill the test values.** The identity's attributes and accounts fill the **Values** tab, which says which identity filled it. Any field you edit overrides the identity's value, and picking another identity resets them.
3. **Choose the implicit input.** If the transform uses one, pick a source and one of the identity's account attributes, as in an identity profile mapping.
4. **Run on tenant.** ISC calculates the transform for this identity. The app shows ISC's output or error, and whether it matches the local result. See [What Run on tenant changes](evaluation.md#what-run-on-tenant-changes).

## Guided tour

The **?** button on the canvas opens the quick guide, which can start a step-by-step tour of the interface. In the UI plugin, the tour starts on its own the first time the plugin is opened in a browser.
