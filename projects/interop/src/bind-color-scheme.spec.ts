import { bindColorScheme, bindColorSchemeToggle } from './bind-color-scheme';

/** Node's own localStorage global has no methods in tests, so each test gets an in-memory one. */
const memoryStorage = (): Storage => {
	const items = new Map<string, string>();
	return {
		get length() {
			return items.size;
		},
		clear: () => items.clear(),
		getItem: (key) => items.get(key) ?? null,
		key: (index) => Array.from(items.keys())[index] ?? null,
		removeItem: (key) => void items.delete(key),
		setItem: (key, value) => void items.set(key, String(value)),
	};
};

describe('bindColorScheme', () => {
	let unbind: (() => void) | undefined;
	beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
	const root = document.documentElement;
	const setup = () => {
		document.body.innerHTML = `
			<fieldset>
				<legend>Theme</legend>
				<label><input type="radio" name="theme" value="light"> Light</label>
				<label><input type="radio" name="theme" value="dark"> Dark</label>
				<label><input type="radio" name="theme" value="system"> System</label>
			</fieldset>`;
		const fieldset = document.querySelector('fieldset')!;
		unbind = bindColorScheme(fieldset);
		const radio = (value: string) => fieldset.querySelector<HTMLInputElement>(`input[value="${value}"]`)!;
		const choose = (value: string) => {
			radio(value).checked = true;
			radio(value).dispatchEvent(new Event('change', { bubbles: true }));
		};
		return { radio, choose };
	};
	afterEach(() => {
		unbind?.();
		unbind = undefined;
		vi.unstubAllGlobals();
		root.removeAttribute('itx-color-scheme');
	});

	it('follows the system until a scheme is chosen', () => {
		const { radio } = setup();
		expect(radio('system').checked).toBe(true);
		expect(root.hasAttribute('itx-color-scheme')).toBe(false);
	});

	it('sets and remembers a chosen scheme', () => {
		const { choose } = setup();
		choose('dark');
		expect(root.getAttribute('itx-color-scheme')).toBe('dark');
		expect(localStorage.getItem('itx-color-scheme')).toBe('dark');
	});

	it('goes back to the system and forgets the choice', () => {
		const { choose } = setup();
		choose('light');
		choose('system');
		expect(root.hasAttribute('itx-color-scheme')).toBe(false);
		expect(localStorage.getItem('itx-color-scheme')).toBeNull();
	});

	it('checks the remembered scheme when it binds', () => {
		localStorage.setItem('itx-color-scheme', 'dark');
		const { radio } = setup();
		expect(radio('dark').checked).toBe(true);
		expect(root.getAttribute('itx-color-scheme')).toBe('dark');
	});

	it('ignores a remembered value it does not know', () => {
		localStorage.setItem('itx-color-scheme', 'sepia');
		const { radio } = setup();
		expect(radio('system').checked).toBe(true);
		expect(root.hasAttribute('itx-color-scheme')).toBe(false);
	});

	it('follows a choice made in another tab', () => {
		const { radio } = setup();
		localStorage.setItem('itx-color-scheme', 'light');
		window.dispatchEvent(new StorageEvent('storage', { key: 'itx-color-scheme', newValue: 'light' }));
		expect(radio('light').checked).toBe(true);
		expect(root.getAttribute('itx-color-scheme')).toBe('light');
	});

	it('follows a change to the root made by another switcher or a script', async () => {
		const { radio } = setup();
		root.setAttribute('itx-color-scheme', 'dark');
		await Promise.resolve();
		expect(radio('dark').checked).toBe(true);
		root.removeAttribute('itx-color-scheme');
		await Promise.resolve();
		expect(radio('system').checked).toBe(true);
	});

	it('stops listening when unbound, and leaves the scheme as chosen', () => {
		const { choose } = setup();
		choose('dark');
		unbind!();
		unbind = undefined;
		choose('light');
		expect(root.getAttribute('itx-color-scheme')).toBe('dark');
	});
});

describe('bindColorSchemeToggle', () => {
	let unbind: (() => void) | undefined;
	const root = document.documentElement;
	/** A system scheme the test can change, as matchMedia reports it. */
	let systemDark = false;
	const media = new EventTarget() as EventTarget & { matches: boolean };
	Object.defineProperty(media, 'matches', { get: () => systemDark });
	const setSystem = (scheme: 'light' | 'dark') => {
		systemDark = scheme === 'dark';
		media.dispatchEvent(new Event('change'));
	};
	const notify = vi.fn();

	beforeEach(() => {
		vi.stubGlobal('localStorage', memoryStorage());
		vi.stubGlobal('matchMedia', () => media);
		(Element.prototype as Element & { ariaNotify?: unknown }).ariaNotify = notify;
		systemDark = false;
		notify.mockClear();
	});
	afterEach(() => {
		unbind?.();
		unbind = undefined;
		vi.unstubAllGlobals();
		delete (Element.prototype as Element & { ariaNotify?: unknown }).ariaNotify;
		root.removeAttribute('itx-color-scheme');
	});

	const setup = () => {
		document.body.innerHTML = `
			<button type="button" aria-labelledby="tip" hidden></button>
			<span id="tip"></span>`;
		const button = document.querySelector('button')!;
		unbind = bindColorSchemeToggle(button);
		const name = () => document.getElementById('tip')!.textContent;
		const announced = () => notify.mock.lastCall?.[0];
		return { button, name, announced };
	};
	const flush = () => Promise.resolve();

	it('shows the button, named for the other scheme, and follows the system', () => {
		const { button, name } = setup();
		expect(button.hidden).toBe(false);
		expect(name()).toBe('Switch to dark theme');
		expect(root.hasAttribute('itx-color-scheme')).toBe(false);
	});

	it('chooses the other scheme, remembers it, and announces it', async () => {
		const { button, name, announced } = setup();
		button.click();
		await flush();
		expect(root.getAttribute('itx-color-scheme')).toBe('dark');
		expect(localStorage.getItem('itx-color-scheme')).toBe('dark');
		expect(announced()).toBe('Dark theme');
		expect(name()).toBe('Switch to System theme (light)');
	});

	it("goes back to the system when the other scheme is the system's", async () => {
		const { button, name, announced } = setup();
		button.click();
		button.click();
		await flush();
		expect(root.hasAttribute('itx-color-scheme')).toBe(false);
		expect(localStorage.getItem('itx-color-scheme')).toBeNull();
		expect(announced()).toBe('System theme (light)');
		expect(name()).toBe('Switch to dark theme');
	});

	it('works the same way from a dark system', async () => {
		systemDark = true;
		const { button, name } = setup();
		expect(name()).toBe('Switch to light theme');
		button.click();
		await flush();
		expect(root.getAttribute('itx-color-scheme')).toBe('light');
		expect(name()).toBe('Switch to System theme (dark)');
	});

	it('renames itself when the system changes and no choice is kept', () => {
		const { name } = setup();
		setSystem('dark');
		expect(name()).toBe('Switch to light theme');
	});

	it('keeps a choice the system comes to match, and reaches the system again in two presses', async () => {
		const { button, name } = setup();
		button.click();
		setSystem('dark');
		await flush();
		expect(root.getAttribute('itx-color-scheme')).toBe('dark');
		expect(name()).toBe('Switch to light theme');
		button.click();
		await flush();
		expect(root.getAttribute('itx-color-scheme')).toBe('light');
		expect(name()).toBe('Switch to System theme (dark)');
		button.click();
		expect(root.hasAttribute('itx-color-scheme')).toBe(false);
	});

	it('starts from a remembered choice', () => {
		localStorage.setItem('itx-color-scheme', 'dark');
		const { name } = setup();
		expect(root.getAttribute('itx-color-scheme')).toBe('dark');
		expect(name()).toBe('Switch to System theme (light)');
	});

	it('stays in step with a radio group on the same page, and with another tab', async () => {
		const { name } = setup();
		root.setAttribute('itx-color-scheme', 'dark');
		await flush();
		expect(name()).toBe('Switch to System theme (light)');
		localStorage.removeItem('itx-color-scheme');
		window.dispatchEvent(new StorageEvent('storage', { key: 'itx-color-scheme', newValue: null }));
		await flush();
		expect(root.hasAttribute('itx-color-scheme')).toBe(false);
		expect(name()).toBe('Switch to dark theme');
	});

	it('takes its own labels, and names the button itself without aria-labelledby', () => {
		document.body.innerHTML = '<button type="button"></button>';
		const button = document.querySelector('button')!;
		const words = { light: 'Clair', dark: 'Sombre', 'system-light': 'Système (clair)', 'system-dark': 'Système (sombre)' };
		unbind = bindColorSchemeToggle(button, { labels: { names: words, announcements: words } });
		expect(button.getAttribute('aria-label')).toBe('Sombre');
		button.click();
		expect(notify).toHaveBeenLastCalledWith('Sombre', { priority: 'normal' });
	});

	it('stops listening and hides the button when unbound, leaving the scheme as chosen', () => {
		const { button } = setup();
		button.click();
		unbind!();
		unbind = undefined;
		expect(button.hidden).toBe(true);
		button.click();
		expect(root.getAttribute('itx-color-scheme')).toBe('dark');
	});
});
