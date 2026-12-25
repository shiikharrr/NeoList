/** Display the approved artwork without its presentation-sheet whitespace. */
export function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <svg role="img" aria-label="WAHHList" viewBox="75 265 1395 260"
      className={`block h-auto w-36 invert mix-blend-screen ${className}`}>
      <image href="/brand/wahhlist-logo.png" width="1536" height="1024" />
    </svg>
  );
}
