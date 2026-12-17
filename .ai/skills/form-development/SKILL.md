---
name: form-development
description: 'Use whenever building or editing a form, dialog with inputs, or any input field in resources/js (pages or components). Enforces the shared FormField layout, required markers, hints, Indonesian labels and Inertia useForm conventions. Do not use for backend-only work or non-form UI.'
---

# Form development

Every field in an app form looks and behaves the same way.

## Rules

- Wrap every field in `FormField` from `@/components/form-field`. Never hand-roll a `Label` + `InputError` pair.
- Set `required` exactly when the FormRequest marks the field `required`; optional fields then show "(opsional)" automatically.
- Add a `hint` when the purpose or format is not obvious, and an `example` for free-text fields with a typical value (e.g. `example="SLBN 2 Makassar"`).
- Pass the server error for the field as `error={errors.field}`.
- Labels, placeholders, hints and buttons are in Bahasa Indonesia.
- Use `useForm` from `@inertiajs/react` and submit to a Wayfinder route: `post(respondentRoutes.store.url())`.
- Derived values (age, PHP category) are shown as disabled inputs in a `FormField` with `auto`, and are never sent to the server.
- Respondent fields are rendered by `RespondentFormFields` (`@/components/respondent-form-fields`); reuse it instead of copying fields.
- Locations are picked with `LocationCombobox`, which can also create a new location by name.

## Canonical field

```tsx
<FormField label="Nama" htmlFor="name" required error={errors.name} hint="Nama asli responden." example="Ahmad">
    <Input id="name" value={data.name} onChange={(e) => setData('name', e.target.value)} required />
</FormField>
```

## Dialog forms

Put the `<form>` inside `DialogContent`, use `DialogFooter` with a secondary "Batal" button and a primary submit button that shows a `LoaderCircle` while `processing`, and call `reset()`/`clearErrors()` when the dialog closes.
