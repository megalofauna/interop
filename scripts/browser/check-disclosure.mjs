// Checks the disclosure look's open and close (styles/disclosure.css) in Chromium and WebKit, on a
// disclosure, a tree branch and a branch inside it: each starts from the height it had, is between
// closed and open halfway, and shows its content on the way; closed, the content is hidden and its
// link takes no focus; a closed disclosure in a taller container keeps its summary's height; under
// reduced motion nothing eases. Returns a list of failures; empty means it passed. Run through
// run-checks.mjs.

/**
 * Measures one at rest, at the start of each change and halfway through it. At a duration of 0 it
 * changes at once, for the heights at rest. At 100s it has not moved by the time it is measured, so
 * a part that jumps shows; halfway is the transitions paused at their middle.
 */
const measure = (id) => {
	const details = document.getElementById(id);
	const read = () => ({
		height: details.getBoundingClientRect().height,
		content: getComputedStyle(details, "::details-content").contentVisibility,
	});
	const change = (open, duration) => {
		document.documentElement.style.setProperty(
			"--itx-transition-duration",
			duration,
		);
		// The new duration applies before the change, so the change takes it.
		read();
		details.open = open;
		return read();
	};
	const halfway = () => {
		for (const animation of details.getAnimations({ subtree: true })) {
			animation.pause();
			animation.currentTime = animation.effect.getComputedTiming().duration / 2;
		}
		return read();
	};

	const closed = change(false, "0s");
	const opening = { start: change(true, "100s"), halfway: halfway() };
	change(false, "0s");
	const open = change(true, "0s");
	const closing = { start: change(false, "100s"), halfway: halfway() };
	change(true, "0s");
	const end = change(false, "0s");
	details.querySelector("a")?.focus();
	const focused = details.contains(document.activeElement);
	document.documentElement.style.removeProperty("--itx-transition-duration");
	return { closed, opening, open, closing, end, focused };
};

export async function checkDisclosure(page, base) {
	const failures = [];
	const expect = (label, actual, wanted) => {
		if (actual !== wanted)
			failures.push(`${label}: ${actual}, wanted ${wanted}`);
	};
	const near = (a, b) => Math.abs(a.height - b.height) < 1;

	await page.goto(`${base}/disclosure.html`);
	for (const id of ["disclosure", "branch", "nested"]) {
		if (id === "nested")
			await page.evaluate(() => {
				const root = document.documentElement.style;
				root.setProperty("--itx-transition-duration", "0s");
				document.getElementById("branch").open = true;
			});
		const { closed, opening, open, closing, end, focused } =
			await page.evaluate(measure, id);
		const between = ({ height }) =>
			height > closed.height + 1 && height < open.height - 1;
		expect(`${id} opens taller`, open.height > closed.height, true);
		expect(`${id} opens from closed`, near(opening.start, closed), true);
		expect(`${id} halfway open is between`, between(opening.halfway), true);
		expect(`${id} halfway open shows`, opening.halfway.content, "visible");
		expect(`${id} closes from open`, near(closing.start, open), true);
		expect(`${id} halfway closed is between`, between(closing.halfway), true);
		expect(`${id} halfway closed shows`, closing.halfway.content, "visible");
		expect(`${id} closes to its summary`, near(end, closed), true);
		expect(`${id} closed is hidden`, end.content, "hidden");
		expect(`${id} closed takes no focus`, focused, false);
	}

	const summary = await page.evaluate(
		() => document.querySelector("#stretched > summary").offsetHeight,
	);
	expect("summary in a taller container", summary, 40);

	await page.emulateMedia({ reducedMotion: "reduce" });
	const reduced = await page.evaluate(() => {
		const details = document.getElementById("disclosure");
		const change = (open) => {
			details.open = open;
			details.getBoundingClientRect();
			return details.getAnimations({ subtree: true }).length;
		};
		return change(true) + change(false);
	});
	expect("transitions under reduced motion", reduced, 0);
	return failures;
}
