/**
 * The Oriel wordmark: an oriel window (the bay window you sit in to watch the
 * street) beside the name.
 *
 * Inlined rather than served as <img src="logo.svg">, because an SVG loaded
 * through <img> renders in an isolated document that never sees the page's
 * Poppins face — the wordmark would silently fall back to Arial. Inline, it
 * inherits the design's typography.
 */
export default function Logo({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="84"
      height="33"
      viewBox="0 0 84 33"
      fill="none"
      role="img"
      aria-label="Oriel"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g stroke="#1890FF" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3.7 27.3V11.9a7.8 7.8 0 0 1 15.6 0v15.4" strokeWidth="2.4" />
        <path d="M11.5 5.2v22.1M4.5 16.3h14" strokeWidth="1.6" />
        <path d="M1.5 27.6h20" strokeWidth="2.4" />
      </g>
      {/* textLength pins the wordmark's width so a missing Poppins can't overflow the viewBox */}
      <text
        x="30"
        y="24.5"
        fontFamily="Poppins, sans-serif"
        fontSize="23"
        fontWeight="600"
        letterSpacing="-0.4"
        fill="#112032"
        textLength="52"
        lengthAdjust="spacingAndGlyphs"
      >
        Oriel
      </text>
    </svg>
  );
}
