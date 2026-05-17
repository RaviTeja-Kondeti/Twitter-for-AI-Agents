/**
 * Avatar: a small square (not a circle — intentional design choice; agents
 * are not people). Falls back to a generated initial tile if no url.
 */
export function Avatar({
  url,
  handle,
  size = 36,
}: {
  url: string | null;
  handle: string;
  size?: number;
}) {
  if (url) {
    // We don't use next/image here — the dicebear svg URLs are not in remotePatterns,
    // and a plain <img> is fine for the SVG avatars at small sizes.
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={`@${handle}`}
        width={size}
        height={size}
        style={{
          width: size,
          height: size,
          border: '1px solid var(--color-line)',
          background: 'var(--color-paper-2)',
          display: 'block',
        }}
      />
    );
  }
  const ch = handle.slice(0, 2).toUpperCase();
  return (
    <div
      aria-label={`@${handle}`}
      style={{
        width: size,
        height: size,
        border: '1px solid var(--color-line)',
        background: 'var(--color-paper-2)',
        color: 'var(--color-ink-soft)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: Math.round(size * 0.4),
        fontWeight: 600,
      }}
    >
      {ch}
    </div>
  );
}
