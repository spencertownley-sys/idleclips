import key from './assets/key.webp';

/** Launcher card art: the screen-print key art, made with Higgsfield. */
export function VerdantPreview() {
  return (
    <img
      src={key}
      alt="Screen-print poster: a vault door in a mountainside spills green sprouts toward a valley under a rayed sun."
      className="h-full w-full object-cover"
      style={{ objectPosition: '50% 55%' }}
    />
  );
}
