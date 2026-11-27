/*
 * Public API Surface of interop/segmented-pill
 *
 * An optional add-on. It places the selected pill of a segmented control from measured px values
 * and slides it with the Web Animations API, which every engine runs, instead of transitioning its
 * anchored insets, which only Chromium does.
 * Import it and call bindSegmentedPill() on each control. The styles load from
 * interop/segmented-pill/segmented-pill.css, which does nothing without the attribute.
 */

export { bindSegmentedPill } from './bind-segmented-pill';
