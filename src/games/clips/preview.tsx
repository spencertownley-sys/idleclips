import key from './assets/key.webp';

/** Launcher card art: the screen-print key art, made with Higgsfield. */
export function ClipsPreview() {
  return (
    <img
      src={key}
      alt="Screen-print poster: a brick factory with a watching camera eye; a spiral of paperclips rises from its chimney toward a ringed planet."
      className="h-full w-full object-cover"
      style={{ objectPosition: '50% 65%' }}
    />
  );
}
