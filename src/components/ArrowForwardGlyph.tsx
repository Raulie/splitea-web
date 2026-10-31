/// SF Symbol `arrow.forward` at semibold, drawn as a stroke that
/// matches Apple's outline to within 2% of its pixels. Points
/// right; add `rtl-mirror` for right-to-left layouts.
export interface ArrowForwardGlyphProps {
  /// Rendered height in pixels.
  size: number;
  class?: string;
}

export function ArrowForwardGlyph(props: ArrowForwardGlyphProps) {
  const ratio = 159 / 131;
  return (
    <svg
      viewBox="0 0 159 131"
      width={props.size * ratio}
      height={props.size}
      fill="none"
      stroke="currentColor"
      stroke-width="21"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={props.class}
    >
      <path d="M10.5 65.5H148.5M94 10.5L148.5 65.5L94 120.5" />
    </svg>
  );
}
