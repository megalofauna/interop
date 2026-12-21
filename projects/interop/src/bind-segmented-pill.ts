import { slideIndicator } from './slide-indicator';

/**
 * Slides the pill of every segmented radio group in the document to the checked segment, in every
 * browser. Without it, the anchored pill slides only in Chromium.
 *
 *   bindSegmentedPill();
 *
 * - It listens once on the document, so controls that a framework adds or replaces need nothing more.
 *   It writes no attributes.
 * - It follows `change`, from a click or the arrow keys. A `checked` write from code fires no event,
 *   so the pill moves there without the slide.
 * - The slide takes --itx-segmented-transition-duration, so under reduced motion the pill moves at once.
 * - Segmented tabs slide their pill on their own (interop/tabs).
 *
 * Calling it again adds no listeners; each call returns a function that removes it, and the last
 * one stops listening.
 */
export function bindSegmentedPill(doc: Document = document): () => void {
	let install = installs.get(doc);
	if (!install) {
		install = { count: 0, listening: listen(doc) };
		installs.set(doc, install);
	}
	install.count++;
	let removed = false;
	return () => {
		if (removed) return;
		removed = true;
		if (--install!.count > 0) return;
		install!.listening.abort();
		installs.delete(doc);
	};
}

const GROUP = 'fieldset[interop-radio-group~="segmented"]';
const CHECKED = ':scope > label:has(> input[type="radio"]:checked)';

interface Install {
	count: number;
	listening: AbortController;
}
const installs = new WeakMap<Document, Install>();

function listen(doc: Document): AbortController {
	const listening = new AbortController();
	const options = { signal: listening.signal, capture: true };
	/** The segment the pill was on before a press or a key changed it. */
	const before = new WeakMap<Element, Element | null>();

	const remember = (event: Event) => {
		const group = event.target instanceof Element ? event.target.closest(GROUP) : null;
		if (group) before.set(group, group.querySelector(CHECKED));
	};
	doc.addEventListener('pointerdown', remember, options);
	doc.addEventListener('keydown', remember, options);

	doc.addEventListener(
		'change',
		(event) => {
			const input = event.target;
			if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
			const segment = input.parentElement;
			const group = segment?.parentElement;
			if (!segment?.matches('label') || !group?.matches(GROUP)) return;
			const from = before.get(group);
			before.set(group, segment);
			if (!from?.isConnected || from === segment) return;
			const style = getComputedStyle(group);
			slideIndicator(group, from, segment, {
				duration: style.getPropertyValue('--itx-segmented-transition-duration'),
				easing: style.getPropertyValue('--itx-segmented-transition-timing-function').trim(),
			});
		},
		options,
	);

	return listening;
}
