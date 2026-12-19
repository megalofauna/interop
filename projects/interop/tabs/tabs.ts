import { bindTabs, type TabsBinding, type TabsChangeDetail } from 'interop';

/** On a server there is no DOM; the class still has to be declared, and is never defined there. */
const Element = (globalThis.HTMLElement ?? class {}) as typeof HTMLElement;

/**
 * `<interop-tabs>`: tab behavior for the tab list and panels inside it. Importing `interop/tabs`
 * defines the element, so the markup works wherever it appears, in any framework or none.
 *
 * ```html
 * <interop-tabs>
 *   <div role="tablist" aria-label="Project sections">
 *     <button type="button" role="tab" aria-controls="overview" aria-selected="true">Overview</button>
 *     <button type="button" role="tab" aria-controls="activity" aria-selected="false" tabindex="-1">Activity</button>
 *   </div>
 *   <section role="tabpanel" id="overview">…</section>
 *   <section role="tabpanel" id="activity" hidden="until-found">…</section>
 * </interop-tabs>
 * ```
 *
 * The element groups a tab list and its panels and has no role of its own; ARIA has none for the
 * pair. The markup carries every role, so it reads right before the element upgrades.
 *
 * - `itx-activation="manual"` moves focus with the arrow keys and selects on Enter or Space.
 * - `itx-hash` selects the tab whose panel matches the URL fragment.
 * - `itx-variant="segmented"`, and `itx-variant="segmented icon"`, choose the look. `itx-size` sets the size.
 *
 * When the selection changes, the bar under the tabs slides to the new tab (styles/underscore.css).
 *
 * Listen for `interop-tabs-change` to follow the selection, and call `select()` to change it from
 * code. The element owns `aria-selected`, the tabs' `tabindex` and the panels' `hidden`: write them
 * in the markup, and leave later changes to it.
 */
export class InteropTabsElement extends Element {
	static readonly observedAttributes = ['itx-activation', 'itx-hash'];

	#unbind: TabsBinding | null = null;
	/** The selected tab, kept so a change knows where the bar slides from. */
	#selected: HTMLElement | null = null;

	#onChange = (event: Event): void => {
		const next = (event as CustomEvent<TabsChangeDetail>).detail.tab;
		const previous = this.#selected;
		this.#selected = next;
		if (previous?.isConnected && previous !== next) slide(this, previous, next);
	};

	/** Selects a tab from code, by the tab or by the id of the panel it controls. Fires `interop-tabs-change`. */
	select(tab: HTMLElement | string): void {
		const element =
			typeof tab === 'string'
				? Array.from(this.querySelectorAll<HTMLElement>('[role="tab"]')).find(
						(candidate) => candidate.getAttribute('aria-controls') === tab,
					)
				: tab;
		if (element) this.#unbind?.select(element);
	}

	connectedCallback(): void {
		this.addEventListener('interop-tabs-change', this.#onChange);
		this.#bind();
	}

	/** `moveBefore()` keeps the element bound where the browser supports it. Elsewhere a move disconnects and connects. */
	connectedMoveCallback(): void {}

	disconnectedCallback(): void {
		this.removeEventListener('interop-tabs-change', this.#onChange);
		this.#unbind?.();
		this.#unbind = null;
		this.#selected = null;
	}

	attributeChangedCallback(): void {
		if (!this.#unbind) return;
		this.#unbind();
		this.#bind();
	}

	#bind(): void {
		this.#unbind = bindTabs(this, {
			activation: this.getAttribute('itx-activation') === 'manual' ? 'manual' : 'automatic',
			hash: this.hasAttribute('itx-hash'),
		});
		this.#selected = this.querySelector<HTMLElement>(':scope > [role="tablist"] > [role="tab"][aria-selected="true"]');
	}
}

/** The slide under way on each tab list, so a quick second change starts from where the bar is. */
interface Slide {
	bar: Animation;
	glow: Animation;
	/** The tab it slides to, and the offset and scale it starts from there. */
	tab: HTMLElement;
	offset: number;
	scale: number;
}
const slides = new WeakMap<HTMLElement, Slide>();

/**
 * Slides the tab list's bar from the previous tab to the next, and brightens the next tab's own bar
 * over the same time. The bar is already anchored to the next tab, so the slide starts it from where
 * it shows, with a transform. Nothing runs for the segmented look, which has its pill, or at a
 * duration of 0, as under reduced motion.
 */
function slide(tabs: HTMLElement, previous: HTMLElement, next: HTMLElement): void {
	const list = next.parentElement;
	if (!list || tabs.matches('[itx-variant~="segmented"]') || typeof list.animate !== 'function') return;
	const style = getComputedStyle(list);
	const time = style.getPropertyValue('--itx-underscore-slide-duration').trim();
	const duration = (parseFloat(time) || 0) * (/[^m]s$/.test(time) ? 1000 : 1);
	if (duration <= 0 || getComputedStyle(list, '::after').display === 'none') return;
	const easing = style.getPropertyValue('--itx-transition-timing-function').trim() || 'ease';
	const vertical = list.getAttribute('aria-orientation') === 'vertical';

	// Where the bar shows: on the previous tab, moved by any slide still under way toward it.
	const box = previous.getBoundingClientRect();
	const running = slides.get(list);
	let [start, size] = vertical ? [box.top, box.height] : [box.left, box.width];
	// From the slide's own eased progress, so the next slide starts where the bar shows.
	const progress = running?.tab === previous ? running.bar.effect?.getComputedTiming().progress : null;
	if (running && typeof progress === 'number') {
		start += running.offset * (1 - progress);
		size *= running.scale + (1 - running.scale) * progress;
	}
	running?.bar.cancel();
	running?.glow.cancel();

	const to = next.getBoundingClientRect();
	const offset = start - (vertical ? to.top : to.left);
	const scale = size / (vertical ? to.height : to.width);
	const transform = vertical ? `translateY(${offset}px) scaleY(${scale})` : `translateX(${offset}px) scaleX(${scale})`;
	const timing = { duration, easing, pseudoElement: '::after' };
	const bar = list.animate([{ transform }, { transform: 'none' }], timing);
	const glow = next.animate(
		[{ backgroundColor: style.getPropertyValue('--itx-underscore-bar-background-color-arriving').trim() }, {}],
		timing,
	);
	slides.set(list, { bar, glow, tab: next, offset, scale });
}

if (typeof customElements !== 'undefined' && !customElements.get('interop-tabs')) {
	customElements.define('interop-tabs', InteropTabsElement);
}

declare global {
	interface HTMLElementTagNameMap {
		'interop-tabs': InteropTabsElement;
	}
}
