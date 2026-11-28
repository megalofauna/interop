import { bindSegmentedPill } from './bind-segmented-pill';

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

describe('bindSegmentedPill', () => {
	let unbind: (() => void) | undefined;
	afterEach(() => {
		unbind?.();
		unbind = undefined;
		document.body.innerHTML = '';
	});

	// jsdom has no layout, so the boxes are given: each segment's left edge, and the container's.
	const setup = (checked = 1) => {
		document.body.innerHTML = `<div><fieldset interop-radio-group="segmented"><legend>View</legend>
			<label><input type="radio" name="v"${checked === 0 ? ' checked' : ''}> List</label>
			<label><input type="radio" name="v"${checked === 1 ? ' checked' : ''}> Grid</label>
		</fieldset></div>`;
		const group = document.querySelector<HTMLElement>('fieldset')!;
		const labels = group.querySelectorAll<HTMLElement>('label');
		const box = (el: HTMLElement) => {
			const index = [...labels].indexOf(el as HTMLLabelElement);
			return { left: 10 + index * 80, top: 20, width: 80, height: 32 } as DOMRect;
		};
		group.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 52 }) as DOMRect;
		labels.forEach((label) => (label.getBoundingClientRect = () => box(label)));
		unbind = bindSegmentedPill(group);
		return group;
	};

	it('writes the selected segment box to the four properties', () => {
		const group = setup(1);
		expect(group.style.getPropertyValue('--itx-segmented-pill-left')).toBe('90px');
		expect(group.style.getPropertyValue('--itx-segmented-pill-top')).toBe('20px');
		expect(group.style.getPropertyValue('--itx-segmented-pill-width')).toBe('80px');
		expect(group.style.getPropertyValue('--itx-segmented-pill-height')).toBe('32px');
	});

	it('marks the control once its box is placed', () => {
		expect(setup(1).hasAttribute('data-segmented-pill')).toBe(true);
	});

	it('re-measures when the selection changes', async () => {
		const group = setup(1);
		group.querySelectorAll('input')[0].checked = true;
		group.querySelectorAll('input')[0].dispatchEvent(new Event('change', { bubbles: true }));
		await frame();
		expect(group.style.getPropertyValue('--itx-segmented-pill-left')).toBe('10px');
	});

	it('re-measures a tab list when aria-selected moves', async () => {
		document.body.innerHTML = `<interop-tabs itx-variant="segmented"><div role="tablist">
			<button role="tab" aria-selected="true">A</button><button role="tab" aria-selected="false">B</button>
		</div></interop-tabs>`;
		const list = document.querySelector<HTMLElement>('[role="tablist"]')!;
		const [a, b] = list.querySelectorAll<HTMLElement>('[role="tab"]');
		list.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 52 }) as DOMRect;
		a.getBoundingClientRect = () => ({ left: 4, top: 4, width: 90, height: 40 }) as DOMRect;
		b.getBoundingClientRect = () => ({ left: 94, top: 4, width: 90, height: 40 }) as DOMRect;
		unbind = bindSegmentedPill(list);
		expect(list.style.getPropertyValue('--itx-segmented-pill-left')).toBe('4px');

		a.setAttribute('aria-selected', 'false');
		b.setAttribute('aria-selected', 'true');
		await new Promise((resolve) => setTimeout(resolve));
		await frame();
		expect(list.style.getPropertyValue('--itx-segmented-pill-left')).toBe('94px');
	});

	it('clears the properties when nothing is checked', () => {
		const group = setup(1);
		group.querySelector('input')!.checked = false;
		group.querySelectorAll('input')[1].checked = false;
		group.dispatchEvent(new Event('change'));
		return frame().then(() => {
			expect(group.hasAttribute('data-segmented-pill')).toBe(false);
			expect(group.style.getPropertyValue('--itx-segmented-pill-left')).toBe('');
		});
	});

	it('removes its attribute and properties when unbound', () => {
		const group = setup(1);
		unbind!();
		unbind = undefined;
		expect(group.hasAttribute('data-segmented-pill')).toBe(false);
		expect(group.style.getPropertyValue('--itx-segmented-pill-left')).toBe('');
	});
});
