/** The markup the theme switcher page shows, written to be copied. */
export const examples = {
	html: `<button
	interop-button="icon"
	type="button"
	itx-size="sm"
	interopColorScheme
	[interopColorSchemeStatus]="themeStatus"
	aria-labelledby="tip-theme"
	hidden
>
	<svg interop-icon name="tabler-sun" itx-color-scheme-when="dark"></svg>
	<svg interop-icon name="tabler-moon" itx-color-scheme-when="light"></svg>
	<span interop-badge="dot" itx-badge-position="top-end" itx-color-scheme-when="chosen" aria-hidden="true"></span>
</button>
<span interop-tooltip="label" id="tip-theme" popover="hint" role="tooltip"></span>
<span #themeStatus role="status" itx-visually-hidden></span>
`,
	radios: `<fieldset interop-radio-group="segmented" itx-size="sm" interopColorScheme>
	<legend itx-visually-hidden>Theme</legend>
	<label><input type="radio" name="theme" value="light" /> Light</label>
	<label><input type="radio" name="theme" value="dark" /> Dark</label>
	<label><input type="radio" name="theme" value="system" /> System</label>
</fieldset>
`,
	head: `<meta name="color-scheme" content="light dark" />
<!-- The remembered theme, before the first paint. -->
<script>
	try {
		var s = localStorage.getItem("itx-color-scheme");
		if (s === "light" || s === "dark")
			document.documentElement.setAttribute("itx-color-scheme", s);
	} catch (e) {}
</script>
`,
	css: `/* In interop.css, styles/color.css: every page follows the system until a scheme is chosen. */
:where(:root) {
	color-scheme: light dark;
}

:where(:root[itx-color-scheme="light"]) {
	color-scheme: light;
}

:where(:root[itx-color-scheme="dark"]) {
	color-scheme: dark;
}
`,
	ts: `import { bindColorSchemeToggle, bindTooltips } from "interop";

// Without Angular: the markup above, minus its bindings. Each call returns an unbind function.
bindTooltips();
bindColorSchemeToggle(document.querySelector('[aria-labelledby="tip-theme"]'), {
	status: document.querySelector('[role="status"]'),
});
`,
	when: `/* In interop.css, styles/color.css. */
:root[itx-color-scheme="light"] [itx-color-scheme-when="dark"],
:root[itx-color-scheme="dark"] [itx-color-scheme-when="light"],
:root:not([itx-color-scheme]) [itx-color-scheme-when="chosen"] {
	display: none;
}

@media (prefers-color-scheme: light) {
	:root:not([itx-color-scheme]) [itx-color-scheme-when="dark"] {
		display: none;
	}
}

@media (prefers-color-scheme: dark) {
	:root:not([itx-color-scheme]) [itx-color-scheme-when="light"] {
		display: none;
	}
}
`,
};
