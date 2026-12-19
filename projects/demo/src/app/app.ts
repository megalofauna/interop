import {
	afterNextRender,
	Component,
	DestroyRef,
	ElementRef,
	inject,
	viewChild,
} from "@angular/core";
import {
	Router,
	RouterLink,
	RouterLinkActive,
	RouterOutlet,
} from "@angular/router";
import { bindTooltips } from "interop";
import { catalog } from "./components/catalog";
import { InteropBadge } from "interop/badge";
import { InteropColorScheme } from "interop/color-scheme";
import { InteropFilter } from "interop/filter";
import { InteropIcon } from "interop/icon";
import { InteropDrawer } from "interop/popover";
import { InteropShortcut } from "interop/shortcut";
import { InteropToasts } from "interop/toast";

/** The controls whose pill bindSegmentedPill() slides: segmented radio groups and segmented tabs. */
const SEGMENTED =
	'fieldset[interop-radio-group~="segmented"], interop-tabs[itx-variant~="segmented"] > [role="tablist"]';

@Component({
	selector: "demo-root",
	imports: [
		RouterOutlet,
		RouterLink,
		RouterLinkActive,
		InteropBadge,
		InteropColorScheme,
		InteropDrawer,
		InteropFilter,
		InteropIcon,
		InteropShortcut,
		InteropToasts,
	],
	templateUrl: "./app.html",
	styleUrl: "./app.css",
})
export class App {
	/** Every page with a title, for the Go to page search. A lab's route marks it with `data.lab`. */
	protected readonly pageLinks = inject(Router)
		.config.filter((route) => typeof route.title === "string")
		.map((route) => ({
			path: route.path ?? "",
			title: route.title as string,
			lab: route.data?.["lab"] === true,
		}))
		.sort((a, b) => a.title.localeCompare(b.title));

	/** The component pages, for the sidebar, in the catalog's order. */
	protected readonly catalog = catalog;

	private readonly nav = viewChild.required<ElementRef<HTMLElement>>("nav");

	constructor() {
		// An open drawer stays in the top layer. Once the sidebar shows in the page, close it. The
		// shell's container query decides, and says so in --shell-nav (app.css).
		const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
		const resized = new ResizeObserver(() => {
			const shell = host.querySelector(".shell");
			const nav = this.nav().nativeElement;
			if (
				shell &&
				getComputedStyle(shell).getPropertyValue("--shell-nav").trim() ===
					"sidebar" &&
				nav.matches(":popover-open")
			)
				nav.hidePopover();
		});
		resized.observe(host);
		inject(DestroyRef).onDestroy(() => resized.disconnect());

		// Every tooltip on every page, read from its markup when the pointer or focus reaches it.
		inject(DestroyRef).onDestroy(bindTooltips());

		// Every segmented control's pill slides in every engine. Controls come and go with the page
		// and with each example, so each is bound when it appears and unbound when it leaves. The
		// binder loads after the first render: until then the anchored pill is already in place.
		const pills = new Map<HTMLElement, () => void>();
		let bindSegmentedPill: ((control: HTMLElement) => () => void) | undefined;
		let frame = 0;
		let destroyed = false;
		const sweep = () => {
			frame = 0;
			for (const [control, unbind] of pills)
				if (!control.isConnected) {
					unbind();
					pills.delete(control);
				}
			if (!bindSegmentedPill) return;
			for (const control of document.querySelectorAll<HTMLElement>(SEGMENTED))
				if (!pills.has(control)) pills.set(control, bindSegmentedPill(control));
		};
		const added = new MutationObserver(() => {
			frame ||= requestAnimationFrame(sweep);
		});
		afterNextRender(async () => {
			({ bindSegmentedPill } = await import("interop/segmented-pill"));
			if (destroyed) return;
			sweep();
			added.observe(document.body, { childList: true, subtree: true });
		});
		inject(DestroyRef).onDestroy(() => {
			destroyed = true;
			added.disconnect();
			cancelAnimationFrame(frame);
			for (const unbind of pills.values()) unbind();
		});
	}
}
