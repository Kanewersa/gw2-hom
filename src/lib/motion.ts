/** Svelte transitions that respect "reduce motion". CSS animations handle it in app.css. */
import { cubicOut } from "svelte/easing";
import { slide, type TransitionConfig } from "svelte/transition";

export const reducedMotion = (): boolean =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Fade in while moving a few pixels. Used for views and small labels. */
export function rise(_node: Element, { x = 0, y = 10, duration = 260, delay = 0 } = {}): TransitionConfig {
  if (reducedMotion()) return { duration: 0 };
  return { delay, duration, easing: cubicOut, css: (t, u) => `opacity: ${t}; transform: translate(${u * x}px, ${u * y}px)` };
}

/** Open and close vertically, like a list section expanding. */
export function reveal(node: Element, { duration = 180 } = {}): TransitionConfig {
  return slide(node, { duration: reducedMotion() ? 0 : duration, easing: cubicOut });
}
