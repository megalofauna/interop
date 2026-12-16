import {
	Component,
	DestroyRef,
	ElementRef,
	afterNextRender,
	inject,
	signal,
	ViewEncapsulation,
} from "@angular/core";
import { NgTemplateOutlet } from "@angular/common";
import { InteropIcon } from "interop/icon";

interface Look {
	id: string;
	name: string;
	note: string;
	/** Leads each button with a warning icon. */
	icon?: boolean;
}

interface Reading {
	rest: number;
	hover: number;
	active: number;
	edge: number;
}

/** Candidate looks for a danger button, itx-color="danger". Listed under Labs in the nav. */
@Component({
	selector: "demo-button-color-lab",
	host: { "itx-flow": "", class: "button-color-lab" },
	imports: [NgTemplateOutlet, InteropIcon],
	templateUrl: "./button-color-lab.html",
	styleUrl: "./button-color-lab.css",
	encapsulation: ViewEncapsulation.None,
})
export class ButtonColorLab {
	/** From the most subtle to the least, at rest. */
	protected readonly looks: Look[] = [
		{
			id: "escalating",
			name: "Escalating",
			note:
				"The ordinary button, with red text and a warning icon. Red comes into the fill and " +
				"border only on hover and press, as the pointer commits to it. The icon says danger " +
				"without relying on color.",
			icon: true,
		},
		{
			id: "faint",
			name: "Faint",
			note: "A 6% red tint and a softer red border; both deepen on hover.",
		},
		{
			id: "tint",
			name: "Tint",
			note: "A 12% red tint, red text and a red border; the tint deepens on hover.",
		},
		{
			id: "deep",
			name: "Deep",
			note: "A solid fill, darker and less saturated than the danger red, with white text.",
		},
	];

	protected readonly readings = signal<Record<string, Reading>>({});

	constructor() {
		const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
		const update = () =>
			requestAnimationFrame(() => this.readings.set(measure(host)));
		// Measure again when the page changes scheme, from the theme control or the system.
		const scheme = matchMedia("(prefers-color-scheme: dark)");
		const root = new MutationObserver(update);
		afterNextRender(() => {
			update();
			scheme.addEventListener("change", update);
			root.observe(document.documentElement, { attributes: true });
		});
		inject(DestroyRef).onDestroy(() => {
			scheme.removeEventListener("change", update);
			root.disconnect();
		});
	}

	/** A template's `?.` gives null, not undefined, before the first measurement. */
	protected ratio(value: number | null | undefined, minimum: number) {
		return value == null
			? "—"
			: `${value.toFixed(2)}${value < minimum ? " ✗" : ""}`;
	}
}

/**
 * For each look's measured button: its text against its fill at rest, on hover and when active
 * (4.5:1), and its edge against the page (3:1). The edge is the border where it differs from the
 * fill, and the fill otherwise. Colors come from the button's tokens through a probe, so they
 * resolve in the page's scheme and never catch the button mid-transition.
 */
function measure(host: HTMLElement): Record<string, Reading> {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 1;
	const context = canvas.getContext("2d", { willReadFrequently: true })!;
	/** Paints the colors in order, the first opaque, and reads the result back as sRGB. */
	const paint = (...colors: string[]) => {
		context.clearRect(0, 0, 1, 1);
		for (const color of colors) {
			context.fillStyle = color;
			context.fillRect(0, 0, 1, 1);
		}
		return Array.from(
			context.getImageData(0, 0, 1, 1).data.slice(0, 3),
			(v) => v / 255,
		);
	};
	const luminance = (rgb: number[]) => {
		const [r, g, b] = rgb.map((v) =>
			v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
		);
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const contrast = (a: number[], b: number[]) => {
		const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
		return (high + 0.05) / (low + 0.05);
	};
	// The page is the nearest ancestor with a background of its own.
	let surface: HTMLElement | null = host;
	while (
		surface &&
		getComputedStyle(surface).backgroundColor === "rgba(0, 0, 0, 0)"
	)
		surface = surface.parentElement;
	const page = surface ? getComputedStyle(surface).backgroundColor : "Canvas";

	const readings: Record<string, Reading> = {};
	for (const button of host.querySelectorAll<HTMLElement>("[data-measure]")) {
		const probe = document.createElement("span");
		probe.hidden = true;
		button.append(probe);
		const read = (state: string) => {
			probe.style.color = `var(--itx-button-color${state})`;
			probe.style.backgroundColor = `var(--itx-button-background-color${state})`;
			const style = getComputedStyle(probe);
			const fill = paint(page, style.backgroundColor);
			return contrast(paint(page, style.backgroundColor, style.color), fill);
		};
		const rest = read("");
		const hover = read("-hover");
		const active = read("-active");
		probe.style.border =
			"var(--itx-button-border-width) solid var(--itx-button-border-color)";
		probe.style.backgroundColor = "var(--itx-button-background-color)";
		const style = getComputedStyle(probe);
		const bordered =
			parseFloat(style.borderTopWidth) > 0 &&
			style.borderTopColor !== style.backgroundColor;
		const edge = contrast(
			paint(page, bordered ? style.borderTopColor : style.backgroundColor),
			paint(page),
		);
		probe.remove();
		readings[button.dataset["measure"]!] = { rest, hover, active, edge };
	}
	return readings;
}
