import { bindSegmentedPill } from './bind-segmented-pill';

describe('bindSegmentedPill', () => {
	let unbind: (() => void) | undefined;
	afterEach(() => {
		unbind?.();
		unbind = undefined;
		document.body.innerHTML = '';
	});

	// jsdom has no layout or Web Animations, so the boxes are given and animate() is recorded.
	const setup = (segmented = true) => {
		document.body.innerHTML = `<fieldset interop-radio-group="${segmented ? 'segmented' : ''}"
			style="--itx-segmented-transition-duration: 150ms"><legend>View</legend>
			<label><input type="radio" name="v" checked> List</label>
			<label><input type="radio" name="v"> Grid</label>
		</fieldset>`;
		const group = document.querySelector<HTMLElement>('fieldset')!;
		group.querySelectorAll('label').forEach((label, index) => {
			label.getBoundingClientRect = () => ({ left: 10 + index * 80, top: 4, width: 80, height: 32 }) as DOMRect;
		});
		const animate = vi.fn(() => ({ cancel: vi.fn(), effect: null }) as unknown as Animation);
		group.animate = animate as unknown as HTMLElement['animate'];
		group.getAnimations = () => [];
		return { group, inputs: group.querySelectorAll('input'), animate };
	};

	const choose = (input: HTMLInputElement) => {
		input.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		input.checked = true;
		input.dispatchEvent(new Event('change', { bubbles: true }));
	};

	it('slides the pill from the segment that was checked', () => {
		const { inputs, animate } = setup();
		unbind = bindSegmentedPill();
		choose(inputs[1]);
		expect(animate).toHaveBeenCalledTimes(1);
		expect((animate.mock.calls[0] as unknown as [Keyframe[]])[0][0]['transform']).toBe('translate(-80px, 0px) scale(1, 1)');
	});

	it('leaves a radio group that is not segmented alone', () => {
		const { inputs, animate } = setup(false);
		unbind = bindSegmentedPill();
		choose(inputs[1]);
		expect(animate).not.toHaveBeenCalled();
	});

	it('listens once however often it is called, until the last remover', () => {
		const { inputs, animate } = setup();
		const first = bindSegmentedPill();
		unbind = bindSegmentedPill();
		choose(inputs[1]);
		expect(animate).toHaveBeenCalledTimes(1);
		first();
		choose(inputs[0]);
		expect(animate).toHaveBeenCalledTimes(2);
		unbind();
		unbind = undefined;
		choose(inputs[1]);
		expect(animate).toHaveBeenCalledTimes(2);
	});
});
