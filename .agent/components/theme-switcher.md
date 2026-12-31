# Theme switcher — Mental Model Card

A pattern. One icon button, `bindColorSchemeToggle()`, in the site header and
on the demo page (`projects/demo/src/app/components/theme-switcher/`,
`/components/theme-switcher`). A segmented radio group of Light, Dark and
System, `bindColorScheme()`, is the settings-page form.

## Files

```
projects/interop/styles/color.css             root color-scheme rules; itx-color-scheme-when
projects/interop/src/bind-color-scheme.ts     bindColorScheme(), bindColorSchemeToggle()
projects/interop/color-scheme/color-scheme.ts InteropColorScheme, fieldset|button[interopColorScheme]
```

Framework-free in `interop`. The directive only binds after render and unbinds
on destroy; on a button its inputs pass `labels` and `status`.

## How it works

- `interop.css` declares `color-scheme: light dark` on the root, so every
  `light-dark()` color follows the system with no script.
- `itx-color-scheme="light"` or `"dark"` on the root picks one. Stored in
  `localStorage` under `itx-color-scheme`.
- Toggle press: switch to the other scheme. If that is the system's, remove the
  stored choice and the attribute; else store and set it.
- The rule runs only on a press. A stored choice the system later matches
  stays; System is then two presses away.

| System | Stored | Page | Icon | Name | Dot |
|---|---|---|---|---|---|
| light | none | light | moon | Switch to dark theme | no |
| light | dark | dark | sun | Switch to System theme (light) | yes |
| dark | none | dark | sun | Switch to light theme | no |
| dark | light | light | moon | Switch to System theme (dark) | yes |

- After a press it announces the result: "Dark theme", "System theme (light)".
  `announce()` uses `ariaNotify()`, else the `status` element.
- The name is written into the `aria-labelledby` target (the label tooltip),
  else `aria-label`. It updates on a press, a root attribute change
  (MutationObserver), an OS change (`matchMedia`) and a `storage` event.
- `itx-color-scheme-when="light" | "dark" | "chosen"` shows an element in one
  state, in CSS, so icon and dot are right on first paint.
- The button starts `hidden`; the binder shows it. `[interop-button][hidden]`
  keeps `hidden` working.
- A blocking script in `<head>` sets the stored attribute before first paint;
  `<meta name="color-scheme" content="light dark">` paints the canvas before
  CSS loads. Both are in the demo's `index.html` and on the pattern page.
- Storage that throws (some private modes) keeps the choice for the page's life.

## Accessibility rules

- The icon shows where a press goes (sun on a dark page) and matches the name.
- Action name, no `aria-pressed`: the name changes with the state.
- The System way back is in the name, not only the dot. The dot is
  `aria-hidden`.
- Label tooltip for sighted users; touch gets no tooltip, the name still reads.
- Radio group form: name "Theme", never changes; no announcement, the radio
  change is read.
- `@media (prefers-color-scheme)` only under `:root:not([itx-color-scheme])`,
  as in `itx-color-scheme-when`. Alone it ignores the stored choice.

## Tests

- `src/bind-color-scheme.spec.ts`: radio group (8) and toggle (10): each table
  row, press back to System, a later system match kept, OS change renames,
  stored choice on bind, radio group and other tab in step, custom labels,
  `aria-label` fallback, unbind hides. `localStorage` and `matchMedia` are
  stubbed.
- Chromium, Playwright WebKit and Zen (Gecko 159), production build: icon, dot
  and name through two presses; reload keeps the choice; 32px at 1280 and
  600px; focus opens the tooltip; WebKit announces through the status element.
- Not yet tested: VoiceOver, real Safari.

## Research

Verou, Chrome for Developers and Lim Chee Aun: two states, the system's scheme
as the way back, decided at press time. Tailwind, MDN, Geist, shadcn and
Starlight ship three options; that is the radio group form here. The Web
Preferences API was retired into Media Queries 5.
