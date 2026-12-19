import { slideIndicator } from './slide-indicator';

describe('slideIndicator', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	// jsdom has no layout or Web Animations, so the boxes are given and animate() is recorded.
	const setup = () => {
		document.body.innerHTML = '<div><span></span><span></span></div>';
		const container = document.querySelector<HTMLElement>('div')!;
		const [a, b] = container.querySelectorAll<HTMLElement>('span');
		a.getBoundingClientRect = () => ({ left: 10, top: 20, width: 40, height: 30 }) as DOMRect;
		b.getBoundingClientRect = () => ({ left: 90, top: 60, width: 80, height: 30 }) as DOMRect;
		const animate = vi.fn(
			(_keyframes: Keyframe[], _options: KeyframeAnimationOptions) => ({ cancel: vi.fn(), effect: null }) as unknown as Animation,
		);
		container.animate = animate as unknown as HTMLElement['animate'];
		container.getAnimations = () => [];
		return { container, a, b, animate };
	};

	it('starts the indicator from the first element with a transform', () => {
		const { container, a, b, animate } = setup();
		slideIndicator(container, a, b, { duration: '250ms' });
		const [keyframes, options] = animate.mock.calls[0];
		expect(keyframes[0]['transform']).toBe('translate(-80px, -40px) scale(0.5, 1)');
		expect(keyframes[1]['transform']).toBe('none');
		expect(options).toMatchObject({ duration: 250, pseudoElement: '::after' });
	});

	it('slides along one axis', () => {
		const { container, a, b, animate } = setup();
		slideIndicator(container, a, b, { duration: 250, axis: 'x' });
		expect(animate.mock.calls[0][0][0]['transform']).toBe('translate(-80px, 0px) scale(0.5, 1)');
	});

	it('reads a duration in seconds', () => {
		const { container, a, b, animate } = setup();
		slideIndicator(container, a, b, { duration: '0.15s' });
		expect(animate.mock.calls[0][1].duration).toBe(150);
	});

	it('does not slide at a duration of 0', () => {
		const { container, a, b, animate } = setup();
		expect(slideIndicator(container, a, b, { duration: '0ms' })).toBeNull();
		expect(animate).not.toHaveBeenCalled();
	});
});
