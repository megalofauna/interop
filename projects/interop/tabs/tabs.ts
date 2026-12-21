import { bindTabs, slideIndicator, type TabsBinding, type TabsChangeDetail } from 'interop';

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
 * When the selection changes, the bar under the tabs, or the segmented pill, slides to the new tab in
 * every browser (styles/underscore.css, styles/segmented.css).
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

/** The new tab's own bar brightening on each tab list, so a quick second change cancels it. */
const glows = new WeakMap<HTMLElement, Animation>();

/**
 * Slides the tab list's bar, or the segmented pill, from the previous tab to the next. The bar also
 * brightens the next tab's own bar over the same time. Nothing runs at a duration of 0, as under
 * reduced motion.
 */
function slide(tabs: HTMLElement, previous: HTMLElement, next: HTMLElement): void {
	const list = next.parentElement;
	if (!list) return;
	const style = getComputedStyle(list);
	if (tabs.matches('[itx-variant~="segmented"]')) {
		slideIndicator(list, previous, next, {
			duration: style.getPropertyValue('--itx-segmented-transition-duration'),
			easing: style.getPropertyValue('--itx-segmented-transition-timing-function').trim(),
		});
		return;
	}
	const timing = {
		duration: style.getPropertyValue('--itx-underscore-slide-duration'),
		easing: style.getPropertyValue('--itx-transition-timing-function').trim(),
	};
	const bar = slideIndicator(list, previous, next, { ...timing, axis: list.getAttribute('aria-orientation') === 'vertical' ? 'y' : 'x' });
	glows.get(list)?.cancel();
	if (!bar) return;
	const arriving = style.getPropertyValue('--itx-underscore-bar-background-color-arriving').trim();
	glows.set(
		list,
		next.animate([{ backgroundColor: arriving }, {}], {
			duration: bar.effect?.getTiming().duration as number,
			easing: timing.easing || 'ease',
			pseudoElement: '::after',
		}),
	);
}

if (typeof customElements !== 'undefined' && !customElements.get('interop-tabs')) {
	customElements.define('interop-tabs', InteropTabsElement);
}

declare global {
	interface HTMLElementTagNameMap {
		'interop-tabs': InteropTabsElement;
	}
}
