import { Directive, ElementRef, afterRenderEffect, inject, input } from '@angular/core';
import { bindColorScheme, bindColorSchemeToggle, type ColorSchemeToggleLabels } from 'interop';

/**
 * Binds `bindColorScheme()` (fieldset) or `bindColorSchemeToggle()` (button) after render; unbinds on destroy.
 *
 * ```html
 * <button type="button" interop-button="icon" itx-size="sm" interopColorScheme aria-labelledby="tip-theme" hidden>
 *   <svg interop-icon name="tabler-sun" itx-color-scheme-when="dark"></svg>
 *   <svg interop-icon name="tabler-moon" itx-color-scheme-when="light"></svg>
 *   <span interop-badge="dot" itx-badge-position="top-end" itx-color-scheme-when="chosen" aria-hidden="true"></span>
 * </button>
 * <span interop-tooltip="label" id="tip-theme" popover="hint" role="tooltip"></span>
 *
 * <fieldset interop-radio-group="segmented" itx-size="sm" interopColorScheme>
 *   <legend itx-visually-hidden>Theme</legend>
 *   <label><input type="radio" name="theme" value="light"> Light</label>
 *   <label><input type="radio" name="theme" value="dark"> Dark</label>
 *   <label><input type="radio" name="theme" value="system"> System</label>
 * </fieldset>
 * ```
 *
 * Button inputs pass toggle options: `interopColorSchemeLabels`, `interopColorSchemeStatus`.
 */
@Directive({
	selector: 'fieldset[interopColorScheme], button[interopColorScheme]',
})
export class InteropColorScheme {
	private readonly element = inject<ElementRef<HTMLFieldSetElement | HTMLButtonElement>>(ElementRef).nativeElement;
	readonly interopColorSchemeLabels = input<ColorSchemeToggleLabels>();
	readonly interopColorSchemeStatus = input<HTMLElement | null>();

	constructor() {
		afterRenderEffect((onCleanup) => {
			const element = this.element;
			onCleanup(
				element instanceof HTMLButtonElement
					? bindColorSchemeToggle(element, { labels: this.interopColorSchemeLabels(), status: this.interopColorSchemeStatus() })
					: bindColorScheme(element),
			);
		});
	}
}
