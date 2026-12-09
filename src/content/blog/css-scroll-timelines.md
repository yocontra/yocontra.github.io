---

title: CSS scroll-driven animations without the footguns
description: Using animation-timeline view() and scroll() progressively, plus the CSS minifier bug that silently breaks them.
date: 2026-12-08
tags: [css, web, astro]
hue: 210
---

Scroll-driven animations let CSS tie keyframes directly to scroll position (`scroll()`) or an element's intersection with the viewport (`view()`)—no `IntersectionObserver`, no `scroll` event listeners, and no main-thread jank.

## Progressive enhancement first

Not every browser supports `animation-timeline`, and not every visitor wants motion. Wrapping scroll animations in two feature queries keeps the default experience solid everywhere:

```css
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .reveal {
      animation: reveal linear both;
    }
    .reveal.reveal {
      animation-timeline: view();
      animation-range: entry 0% cover 28%;
    }
  }
}
```

If either condition is false, `.reveal` elements simply render at full opacity in their resting position.

## Word-by-word lighting

On the homepage About section, each word in the lead statement gets its own `animation-range` slice tied to a named `view-timeline-name: --statement` on the parent paragraph. As you scroll past the section, words light up sequentially from `--fg-faint` to `--fg` purely in CSS.

## The minifier trap

Look closely at the doubled `.reveal.reveal` selector above. That is not a typo—it works around a common CSS minifier optimization.

When `animation` and `animation-timeline` live in the same rule, minifiers often fold `animation-timeline` into the `animation` shorthand. Current browser parsers reject `view()` or `scroll()` inside the shorthand or reset it inconsistently, silently disabling the scroll effect in production builds while working fine in `dev`.

Splitting `animation-timeline` into a second rule with higher specificity (`.reveal.reveal` or `.inner.inner`) prevents the minifier from merging the declarations:

- Keep `animation: name linear both;` in the base selector.
- Put `animation-timeline` and `animation-range` in the doubled selector immediately below it.
- Verify the production build (`dist/`), not only the unminified dev server.

The reading progress bar at the top of this article uses the exact same pattern with `animation-timeline: scroll(root)`.
