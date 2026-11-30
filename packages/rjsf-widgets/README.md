# @galicea-lab/rjsf-widgets

Tailwind theme, `SchemaForm` wrapper and custom widgets for
[react-jsonschema-form](https://github.com/rjsf-team/react-jsonschema-form)
(RJSF), shared across the Galwork apps (arena/dashboard/edu).

Includes:

- `SchemaForm` - thin wrapper around RJSF's `Form` wired up with the theme below.
- `templates`, `widgets`, `defaultTemplates` - a Tailwind-styled RJSF theme.
- `AsyncSelectWidget` / `TreeSelectWidget` - a combobox widget for fields with
  a dynamic option source (`ui:options.endpoint`), with request
  debouncing and response caching.
- `DictionaryProvider` - supplies the `fetchOptions` function
  `AsyncSelectWidget` uses to resolve an endpoint, and owns the
  endpoint+query cache. The host app provides the actual HTTP call (its own
  API client, auth, base URL), so this package carries no knowledge of any
  specific backend.

## Usage

```tsx
import { DictionaryProvider, SchemaForm } from '@galicea-lab/rjsf-widgets';
import { dictionariesApi } from '@/api/dictionaries';

function App() {
  return (
    <DictionaryProvider fetchOptions={dictionariesApi.listOptions}>
      <SchemaForm schema={schema} uiSchema={uiSchema} onSubmit={handleSubmit} />
    </DictionaryProvider>
  );
}
```

`DictionaryProvider` can wrap the whole app (e.g. in `_app.tsx`) so the
options cache is shared across every form on the page; `fetchOptions` only
needs to match the signature `(endpoint: string, q?: string) => Promise<{ value: string; label: string }[]>`.

Fields get the custom widgets by setting, in `uiSchema`:

```json
{ "ui:widget": "AsyncSelectWidget", "ui:options": { "endpoint": "/v1/wf/dictionaries/kierunki" } }
```

## Field groups: disclosure and tabs (`Groups` template)

Any object in the form (including the root) can show its fields in groups,
configured entirely in `uiSchema`. Grouping is **visual only**: fields stay
where they are in the JSON Schema, so the form data shape does not change.

```json
{
  "ui:ObjectFieldTemplate": "Groups",
  "ui:options": {
    "groupsLayout": "disclosure",
    "groups": [
      {
        "title": "Details",
        "description": "Optional fields.",
        "collapsed": true,
        "fields": ["Notes", "Keywords"]
      }
    ]
  }
}
```

- `groupsLayout`: `"disclosure"` (default; collapsible sections) or `"tabs"`.
- `groups[].fields`: property names of this object. Fields not listed in any
  group are rendered first, before the groups, in `ui:order`.
- `groups[].collapsed`: disclosure only; defaults to `true`.
- Fields missing from the schema (for example hidden in a workflow step by
  `x-permissions`) are skipped, and a group with no visible fields is not
  rendered.
- A group opens by itself, and a tab is selected, when it has validation
  errors. A disclosure also starts open when it holds an empty required field.
  Native browser validation (`required`) reveals the group or tab of the first
  invalid field before the browser focuses it.
- Hidden tab panels stay mounted, so widget state is kept.

Examples: `galwork-models/regulacje/dokumenty` (disclosure) and
`galwork-models/it/zarzadzanie-it/rejestr-systemow` (tabs).

## Using only the theme/widgets without `SchemaForm`

If a host app renders `<Form>` directly instead of through `SchemaForm`,
import `templates`/`widgets` from this package and pass them along with your
own RJSF `<Form>`, still wrapping the tree in `DictionaryProvider`.
