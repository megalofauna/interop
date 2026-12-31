import { announce } from './announce';

/** Where the choice is kept, and the root attribute the stylesheet reads. */
const KEY = 'itx-color-scheme';

type Scheme = 'light' | 'dark';

const isScheme = (value: unknown): value is Scheme => value === 'light' || value === 'dark';

const read = (): Scheme | null => {
	try {
		const value = localStorage.getItem(KEY);
		return isScheme(value) ? value : null;
	} catch {
		// Storage throws in some private modes; the choice then lasts until the page reloads.
		return null;
	}
};

const write = (scheme: Scheme | null) => {
	try {
		if (scheme) localStorage.setItem(KEY, scheme);
		else localStorage.removeItem(KEY);
	} catch {
		// As above.
	}
};

/**
 * Lets a radio group choose the page's color scheme: a theme switcher.
 *
 *   <fieldset interop-radio-group="segmented" itx-size="sm">
 *     <legend itx-visually-hidden>Theme</legend>
 *     <label><input type="radio" name="theme" value="light"> Light</label>
 *     <label><input type="radio" name="theme" value="dark"> Dark</label>
 *     <label><input type="radio" name="theme" value="system"> System</label>
 *   </fieldset>
 *   bindColorScheme(fieldset);
 *
 * - "light" and "dark" set `itx-color-scheme` on the root and remember it; any other value, such as
 *   "system", removes both, and the page follows the system again.
 * - It checks the radio for the scheme in use, and follows a change made by another switcher, a
 *   script, or another tab of the site.
 * - To show the remembered scheme on first paint, put this in the page's `<head>`, before the
 *   stylesheets:
 *
 *     <script>try{var s=localStorage.getItem('itx-color-scheme');if(s==='light'||s==='dark')document.documentElement.setAttribute('itx-color-scheme',s)}catch(e){}</script>
 *
 * Returns a function that removes the behavior. The scheme stays as chosen.
 */
export function bindColorScheme(fieldset: HTMLFieldSetElement): () => void {
	const root = fieldset.ownerDocument.documentElement;
	const radios = () => Array.from(fieldset.querySelectorAll<HTMLInputElement>('input[type="radio"]'));

	/** Checks the radio for the scheme on the root: its own value, or the one that is not a scheme. */
	const reflect = () => {
		const scheme = root.getAttribute(KEY);
		const options = radios();
		const match = options.find((radio) => radio.value === scheme) ?? options.find((radio) => !isScheme(radio.value));
		if (match) match.checked = true;
	};

	const apply = (scheme: Scheme | null) => {
		if (scheme) root.setAttribute(KEY, scheme);
		else root.removeAttribute(KEY);
		reflect();
	};

	const onChange = (event: Event) => {
		const radio = event.target as HTMLInputElement;
		if (!radio.matches('input[type="radio"]') || !radio.checked) return;
		const scheme = isScheme(radio.value) ? radio.value : null;
		write(scheme);
		apply(scheme);
	};

	const onStorage = (event: StorageEvent) => {
		if (event.key === KEY || event.key === null) apply(read());
	};

	// Another switcher on the page, or a script, changes the root: follow it.
	const observer = new MutationObserver(reflect);
	observer.observe(root, { attributes: true, attributeFilter: [KEY] });
	const listening = new AbortController();
	const { signal } = listening;
	fieldset.addEventListener('change', onChange, { signal });
	fieldset.ownerDocument.defaultView?.addEventListener('storage', onStorage, { signal });
	// The head script may have set the attribute already; storage wins, since it is the choice itself.
	const initial = read() ?? root.getAttribute(KEY);
	apply(isScheme(initial) ? initial : null);

	return () => {
		observer.disconnect();
		listening.abort();
	};
}

/** What a toggle press does. */
export type ColorSchemeTarget = Scheme | 'system-light' | 'system-dark';

export interface ColorSchemeToggleLabels {
	/** Button name, by target. */
	names: Record<ColorSchemeTarget, string>;
	/** Announced after a press, by target. */
	announcements: Record<ColorSchemeTarget, string>;
}

export interface ColorSchemeToggleOptions {
	/** Names and announcements. English by default. */
	labels?: ColorSchemeToggleLabels;
	/** Hidden `role="status"` element; fallback without `ariaNotify()`. */
	status?: HTMLElement | null;
}

const LABELS: ColorSchemeToggleLabels = {
	names: {
		light: 'Switch to light theme',
		dark: 'Switch to dark theme',
		'system-light': 'Switch to System theme (light)',
		'system-dark': 'Switch to System theme (dark)',
	},
	announcements: {
		light: 'Light theme',
		dark: 'Dark theme',
		'system-light': 'System theme (light)',
		'system-dark': 'System theme (dark)',
	},
};

/**
 * One icon button: light, dark, or back to the system scheme.
 *
 *   <button type="button" interop-button="icon" itx-size="sm" aria-labelledby="tip-theme" hidden>
 *     <svg interop-icon name="tabler-sun" itx-color-scheme-when="dark"></svg>
 *     <svg interop-icon name="tabler-moon" itx-color-scheme-when="light"></svg>
 *     <span interop-badge="dot" itx-badge-position="top-end" itx-color-scheme-when="chosen" aria-hidden="true"></span>
 *   </button>
 *   <span interop-tooltip="label" id="tip-theme" popover="hint" role="tooltip"></span>
 *   bindColorSchemeToggle(button);
 *   bindColorSchemeToggle(button, { labels, status });
 *
 * - Press: switch to the other scheme. If that is the system's, forget the choice; else store it.
 * - Never forgets a choice unprompted, even when the system comes to match it.
 * - Names the button via its `aria-labelledby` target, else `aria-label`. Announces each press.
 * - Shares storage with `bindColorScheme()`; stays in step across switchers and tabs.
 * - Icons and dot: `itx-color-scheme-when` in color.css.
 * - Starts `hidden`: no dead button without scripting.
 *
 * Returns an unbind function; hides the button. The scheme stays.
 */
export function bindColorSchemeToggle(button: HTMLButtonElement, options: ColorSchemeToggleOptions = {}): () => void {
	const { labels = LABELS, status } = options;
	const doc = button.ownerDocument;
	const root = doc.documentElement;
	const system = doc.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
	const systemScheme = (): Scheme => (system?.matches ? 'dark' : 'light');
	const chosen = (): Scheme | null => {
		const value = root.getAttribute(KEY);
		return isScheme(value) ? value : null;
	};

	/** Other scheme; `system-*` when it is the system's. */
	const target = (): ColorSchemeTarget => {
		const next: Scheme = (chosen() ?? systemScheme()) === 'dark' ? 'light' : 'dark';
		return next === systemScheme() ? `system-${next}` : next;
	};

	const rename = () => {
		const name = labels.names[target()];
		const id = button.getAttribute('aria-labelledby')?.trim().split(/\s+/)[0];
		const label = id ? doc.getElementById(id) : null;
		if (label) label.textContent = name;
		else button.setAttribute('aria-label', name);
	};

	const apply = (scheme: Scheme | null) => {
		if (scheme) root.setAttribute(KEY, scheme);
		else root.removeAttribute(KEY);
	};

	const onClick = () => {
		const next = target();
		const scheme = isScheme(next) ? next : null;
		write(scheme);
		apply(scheme);
		announce(labels.announcements[next], { from: button, status });
	};

	const onStorage = (event: StorageEvent) => {
		if (event.key === KEY || event.key === null) apply(read());
	};

	// Any scheme change renames the button.
	const observer = new MutationObserver(rename);
	observer.observe(root, { attributes: true, attributeFilter: [KEY] });
	const listening = new AbortController();
	const { signal } = listening;
	button.addEventListener('click', onClick, { signal });
	// No choice stored: name follows the system.
	system?.addEventListener('change', rename, { signal });
	doc.defaultView?.addEventListener('storage', onStorage, { signal });
	// Storage wins over the head script's attribute.
	apply(read() ?? chosen());
	rename();
	button.hidden = false;

	return () => {
		observer.disconnect();
		listening.abort();
		button.hidden = true;
	};
}
