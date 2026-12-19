/**
 * Slides an element's `::after` indicator from one element to another, in every browser: the bar
 * under tabs, or the pill of a segmented control.
 *
 *   slideIndicator(tablist, previousTab, nextTab, { duration: '250ms', axis: 'x' });
 *
 * - The indicator is anchored to `to` already, so it shows there. The slide starts it from where it
 *   showed on `from` with a transform, through the Web Animations API, which every engine runs on a
 *   pseudo-element. Give the indicator `transform-origin: top left`.
 * - `axis` is `x` or `y` for a bar, which slides and stretches along one axis, and `both` for a pill.
 * - A slide that starts during another starts from where the indicator shows.
 * - A transition of the indicator's insets, which only Chromium runs, is cancelled, so the two do
 *   not add up.
 *
 * Returns the slide, or null when nothing slides: at a duration of 0, as under reduced motion, or
 * when the indicator is not drawn.
 */
export function slideIndicator(container: HTMLElement, from: Element, to: Element, options: SlideOptions): Animation | null {
	const duration = typeof options.duration === 'number' ? options.duration : milliseconds(options.duration);
	if (duration <= 0 || typeof container.animate !== 'function') return null;
	if (getComputedStyle(container, '::after').display === 'none') return null;
	const axis = options.axis ?? 'both';
	const [x, y] = [axis !== 'y', axis !== 'x'];

	// Where the indicator shows: on `from`, moved by any slide still under way toward it.
	const box = from.getBoundingClientRect();
	let [left, top, width, height] = [box.left, box.top, box.width, box.height];
	const running = slides.get(container);
	const progress = running?.to === from ? running.animation.effect?.getComputedTiming().progress : null;
	if (running && typeof progress === 'number') {
		left += running.dx * (1 - progress);
		top += running.dy * (1 - progress);
		width *= running.sx + (1 - running.sx) * progress;
		height *= running.sy + (1 - running.sy) * progress;
	}
	running?.animation.cancel();
	for (const animation of container.getAnimations({ subtree: true })) {
		const effect = animation.effect as KeyframeEffect | null;
		if ('transitionProperty' in animation && effect?.target === container && effect.pseudoElement === '::after') animation.cancel();
	}

	const next = to.getBoundingClientRect();
	const slide: Slide = {
		to,
		dx: x ? left - next.left : 0,
		dy: y ? top - next.top : 0,
		sx: x && next.width ? width / next.width : 1,
		sy: y && next.height ? height / next.height : 1,
		animation: null!,
	};
	slide.animation = container.animate(
		[{ transform: `translate(${slide.dx}px, ${slide.dy}px) scale(${slide.sx}, ${slide.sy})` }, { transform: 'none' }],
		{ duration, easing: options.easing || 'ease', pseudoElement: '::after' },
	);
	slides.set(container, slide);
	return slide.animation;
}

export interface SlideOptions {
	/** In milliseconds, or a CSS time such as `250ms` or `0.25s`. */
	duration: number | string;
	easing?: string;
	axis?: 'x' | 'y' | 'both';
}

/** The slide under way in each container, so a quick second one starts from where the indicator is. */
interface Slide {
	animation: Animation;
	to: Element;
	dx: number;
	dy: number;
	sx: number;
	sy: number;
}
const slides = new WeakMap<HTMLElement, Slide>();

/** A CSS time, `150ms` or `0.15s`, in milliseconds. */
const milliseconds = (time: string) => (parseFloat(time) || 0) * (/[^m]s$/.test(time.trim()) ? 1000 : 1);
