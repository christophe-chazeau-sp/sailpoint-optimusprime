# Example diagrams

Each example shows a transform's JSON, then the diagram the editor draws for it with the test values given. Read the diagrams from left to right: nested blocks sit on the left and flow into the block that contains them, and the outermost step feeds **out** on the right (see [How the diagram is laid out](features.md#how-the-diagram-is-laid-out)).

To try one, paste its JSON in **JSON document**, or save it as a `.json` file and open it from **Open a transform › File**, then type the test values in **Test › Values**.

## A chain on the implicit input

Neither block has an `input`, so the innermost one, Trim, reads the implicit input: the source attribute the transform is mapped to. Its result flows into Lower.

```json
{
  "name": "Department in lowercase",
  "type": "lower",
  "attributes": { "input": { "type": "trim", "attributes": {} } }
}
```

Implicit input: `"  Engineering  "`.

![Trim flows into Lower, which feeds out](images/chain.png)

## Concatenation

Each entry of `values` is an input of the Concatenation, labelled `values[0]`, `values[1]` and so on. Plain values such as `" "` are drawn as grey pills. The open **values +** line takes another entry.

```json
{
  "name": "Display name",
  "type": "concat",
  "attributes": {
    "values": [
      { "type": "accountAttribute", "attributes": { "sourceName": "HR Source", "attributeName": "FirstName" } },
      " ",
      {
        "type": "upper",
        "attributes": {
          "input": { "type": "accountAttribute", "attributes": { "sourceName": "HR Source", "attributeName": "LastName" } }
        }
      }
    ]
  }
}
```

Test values: `FirstName` = `Ada`, `LastName` = `Lovelace`.

![Three entries flow into Concatenation](images/concat.png)

## A fallback with First valid

First valid returns its first entry that is not null. Here the Active Directory `mail` is empty, so the result comes from the second entry, an address built from the identity's names.

```json
{
  "name": "Email with a fallback",
  "type": "firstValid",
  "attributes": {
    "values": [
      { "type": "accountAttribute", "attributes": { "sourceName": "Active Directory", "attributeName": "mail" } },
      {
        "type": "lower",
        "attributes": {
          "input": {
            "type": "concat",
            "attributes": {
              "values": [
                { "type": "identityAttribute", "attributes": { "name": "firstname" } },
                ".",
                { "type": "identityAttribute", "attributes": { "name": "lastname" } },
                "@acme.com"
              ]
            }
          }
        }
      }
    ]
  }
}
```

Test values: `mail` left blank (null), `firstname` = `Ada`, `lastname` = `Lovelace`.

![The account attribute returns null, so First valid uses the built address](images/first-valid.png)

## Lookup

The account attribute flows into the Lookup's `input`. The table itself is a setting of the block, shown in the right pane when the block is selected.

```json
{
  "name": "Country name",
  "type": "lookup",
  "attributes": {
    "table": { "FR": "France", "DE": "Germany", "US": "United States", "default": "Other" },
    "input": { "type": "accountAttribute", "attributes": { "sourceName": "HR Source", "attributeName": "country" } }
  }
}
```

Test value: `country` = `FR`.

![An account attribute flows into Lookup](images/lookup.png)

## Static with variables

The Static's extra attributes, `workerType` and `department`, are variables. Each one is an input named after the variable, and the `value` template reads them as `$workerType` and `$department`. The **V** bubble marks a Velocity template.

```json
{
  "name": "Worker label",
  "type": "static",
  "attributes": {
    "value": "$workerType - $department",
    "workerType": { "type": "accountAttribute", "attributes": { "sourceName": "HR Source", "attributeName": "empType" } },
    "department": { "type": "accountAttribute", "attributes": { "sourceName": "HR Source", "attributeName": "department" } }
  }
}
```

Test values: `empType` = `Employee`, `department` = `Research`.

![Two account attributes flow into the Static as variables](images/static-variables.png)

## Conditional

The `department` variable flows into the Conditional, and its value is listed under the block as `$department`. The branch taken, `positiveCondition`, has a blue arrow; the other one stays grey.

```json
{
  "name": "Is in Science",
  "type": "conditional",
  "attributes": {
    "expression": "$department eq Science",
    "positiveCondition": "true",
    "negativeCondition": "false",
    "department": { "type": "accountAttribute", "attributes": { "sourceName": "HR Source", "attributeName": "department" } }
  }
}
```

Test value: `department` = `Science`.

![The department variable flows into the Conditional, which takes the positive branch](images/conditional.png)

## Date compare

Date Format turns the HR date into ISO 8601 before it flows into Date Compare's `firstDate`. `secondDate` is a plain value, so it stays an open input with its name beside the dot: a block dropped there would replace it.

```json
{
  "name": "Legacy or regular",
  "type": "dateCompare",
  "attributes": {
    "firstDate": {
      "type": "dateFormat",
      "attributes": {
        "input": { "type": "accountAttribute", "attributes": { "sourceName": "HR Source", "attributeName": "hire_date" } },
        "inputFormat": "M/d/yyyy",
        "outputFormat": "ISO8601"
      }
    },
    "secondDate": "1996-01-01T00:00:00Z",
    "operator": "lte",
    "positiveCondition": "legacy",
    "negativeCondition": "regular"
  }
}
```

Test value: `hire_date` = `3/15/1994`.

![Account attribute, then Date Format, then Date Compare](images/date-compare.png)

## A real-world transform

This license transform combines most of the above. The Conditional's `termDate` variable is calculated on the left from the implicit input (Substring, First valid, Replace). A dashed arrow carries `$termDate` to the Replace that reads it, inside the Date Compare branch. The Conditional's result becomes the Static's `license` variable, and the outer First valid with `ignoreErrors` turns the template's deliberate error into null.

```json
{
  "name": "Office 365 license",
  "type": "firstValid",
  "attributes": {
    "ignoreErrors": true,
    "values": [
      {
        "type": "static",
        "attributes": {
          "license": {
            "type": "conditional",
            "attributes": {
              "termDate": {
                "type": "replace",
                "attributes": {
                  "regex": "^(?!\\d{8}$).*$",
                  "replacement": "ACTIVE",
                  "input": {
                    "type": "firstValid",
                    "attributes": { "values": [{ "type": "substring", "attributes": { "begin": 0 } }, "ACTIVE"] }
                  }
                }
              },
              "expression": "$termDate eq ACTIVE",
              "positiveCondition": "O365-S",
              "negativeCondition": {
                "type": "dateCompare",
                "attributes": {
                  "firstDate": {
                    "type": "dateFormat",
                    "attributes": {
                      "input": { "type": "replace", "attributes": { "regex": "ACTIVE", "replacement": "19991231", "input": "$termDate" } },
                      "inputFormat": "yyyyMMdd",
                      "outputFormat": "ISO8601"
                    }
                  },
                  "secondDate": { "type": "dateMath", "attributes": { "expression": "now-60d/d" } },
                  "operator": "lt",
                  "positiveCondition": "NULL_VALUE",
                  "negativeCondition": "O365-S"
                }
              }
            }
          },
          "value": "#if($license == 'NULL_VALUE')$noValue#{else}$license#end"
        }
      }
    ]
  }
}
```

Implicit input: `20240115`, a termination date more than 60 days ago, so the license is `NULL_VALUE` and the transform returns null.

![The termDate variable is built on the left and flows into the Conditional, whose result feeds the Static and then First valid](images/license.png)
