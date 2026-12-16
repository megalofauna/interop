/**
 * Slides the pill of a segmented control to the selected segment in every browser.
 *
 *   <fieldset interop-radio-group="segmented">…</fieldset>
 *   import 'interop/segmented-pill/segmented-pill.css';
 *   bindSegmentedPill(fieldset);
 *
 * - It measures the selected segment and writes its box to --itx-segmented-pill-left, -top, -width
 *   and -height on the control, where segmented-pill.css places the pill.
 * - When the selection moves, it places the pill in the new box and slides it there from where it
 *   was with a transform, through the Web Animations API, for --itx-segmented-transition-duration.
 *   WebKit does not transition an inset of the pseudo-element that is the pill, whether it comes
 *   from an anchor or from a property, and a transform keeps the slide smooth on a busy page.
 * - It follows the selection through `change` (radios) and `aria-selected` (tabs), and re-measures
 *   without a slide when the control resizes, stacks, changes size, or a web font loads.
 * - A programmatic `checked` write fires no event. Call it again after such a write, or the pill
 *   stays where it was.
 * - It is optional. Without it, the pill keeps its anchored position, which slides only in Chromium.
 *
 * Returns a function that removes the behavior, its attribute and its properties.
 */

const PROPERTIES = ['--itx-segmented-pill-left', '--itx-segmented-pill-top', '--itx-segmented-pill-width', '--itx-segmented-pill-height'];
const SELECTED = ':scope > label:has(> input:checked), :scope > [role="tab"][aria-selected="true"]';

/** A CSS time, `150ms` or `0.15s`, in milliseconds. */
const milliseconds = (time: string) => parseFloat(time) * (/[^m]s$/.test(time.trim()) ? 1000 : 1) || 0;

export function bindSegmentedPill(group: HTMLElement): () => void {
	let frame = 0;
	let selected: HTMLElement | null = null;
	let slide: Animation | undefined;
	// Marks where an absolute child of the control sits. A fieldset places its legend in its top border,
	// and each engine puts the box that absolute children sit in somewhere different, so it is measured.
	const origin = document.createElement('span');
	origin.setAttribute('aria-hidden', 'true');
	origin.style.cssText = 'position: absolute; top: 0; left: 0; width: 0; height: 0; margin: 0; padding: 0; border: 0;';

	const clear = () => {
		slide?.cancel();
		for (const name of PROPERTIES) group.style.removeProperty(name);
		group.removeAttribute('data-segmented-pill');
		selected = null;
	};

	/** The pill's box as drawn: its placed box, moved by any slide under way. */
	const shown = () => {
		const pill = getComputedStyle(group, '::after');
		const shift = pill.transform && pill.transform !== 'none' ? new DOMMatrixReadOnly(pill.transform) : null;
		return [
			parseFloat(pill.left) + (shift?.e ?? 0),
			parseFloat(pill.top) + (shift?.f ?? 0),
			parseFloat(pill.width),
			parseFloat(pill.height),
		];
	};

	/** Writes the selected segment's box, from where an absolute child of the control sits. */
	const measure = () => {
		const segment = group.querySelector<HTMLElement>(SELECTED);
		if (!segment) return clear();
		group.append(origin);
		const zero = origin.getBoundingClientRect();
		origin.remove();
		const box = segment.getBoundingClientRect();
		const next = [box.left - zero.left, box.top - zero.top, box.width, box.height];
		const moved = selected !== null && segment !== selected;
		// Where the pill shows now, mid-slide or not, so a quick second choice starts from there.
		const from = moved ? shown() : null;
		// Named one by one, so scripts/check-undefined-tokens.mjs sees each token declared.
		group.style.setProperty('--itx-segmented-pill-left', `${next[0]}px`);
		group.style.setProperty('--itx-segmented-pill-top', `${next[1]}px`);
		group.style.setProperty('--itx-segmented-pill-width', `${next[2]}px`);
		group.style.setProperty('--itx-segmented-pill-height', `${next[3]}px`);
		group.setAttribute('data-segmented-pill', '');
		selected = segment;

		const style = getComputedStyle(group);
		const duration = milliseconds(style.getPropertyValue('--itx-segmented-transition-duration'));
		if (!from || from.some(Number.isNaN) || duration === 0 || typeof group.animate !== 'function') return;
		slide?.cancel();
		// The pill is already in its new box; a translate slides it there from the old one. A transform
		// runs off the main thread, so a busy page does not stall it. Segments share a size, so the size
		// animates only when they differ.
		const first: Keyframe = { transform: `translate(${from[0] - next[0]}px, ${from[1] - next[1]}px)` };
		const last: Keyframe = { transform: 'translate(0, 0)' };
		if (Math.abs(from[2] - next[2]) > 0.5 || Math.abs(from[3] - next[3]) > 0.5) {
			Object.assign(first, { width: `${from[2]}px`, height: `${from[3]}px` });
			Object.assign(last, { width: `${next[2]}px`, height: `${next[3]}px` });
		}
		slide = group.animate([first, last], {
			pseudoElement: '::after',
			duration,
			easing: style.getPropertyValue('--itx-segmented-transition-timing-function').trim() || 'ease',
		});
	};

	// Reading sizes inside an observer callback can resize the page again in the same frame, so the measure waits for the next one.
	const later = () => {
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(measure);
	};

	const resizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(later);
	resizes?.observe(group);
	// Adding and removing the origin marker is not a change to the control.
	const ours = (record: MutationRecord) =>
		record.type === 'childList' && [...record.addedNodes, ...record.removedNodes].every((node) => node === origin);
	const mutations = new MutationObserver((records) => {
		if (!records.every(ours)) later();
	});
	mutations.observe(group, {
		subtree: true,
		childList: true,
		attributes: true,
		attributeFilter: ['aria-selected', 'data-stacked', 'itx-size', 'itx-orientation'],
	});
	group.addEventListener('change', later);
	document.fonts?.addEventListener('loadingdone', later);
	measure();

	return () => {
		cancelAnimationFrame(frame);
		resizes?.disconnect();
		mutations.disconnect();
		group.removeEventListener('change', later);
		document.fonts?.removeEventListener('loadingdone', later);
		clear();
	};
}
