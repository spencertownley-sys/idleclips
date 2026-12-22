import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { useUi } from '../store';

const DURATION_MS = 2500;

/** 2.5 s full-screen wipe carrying the new act's title. */
export function ActTransition() {
  const transition = useUi((s) => s.transition);
  const reduced = useUi((s) => s.settings.reducedMotion);
  const pictures = useUi((s) => s.bundle?.actArt);
  // Fetch ahead of time, so a picture is there when its act opens.
  useEffect(() => {
    for (const src of Object.values(pictures ?? {})) new Image().src = src;
  }, [pictures]);
  useEffect(() => {
    if (!transition) return;
    const id = window.setTimeout(() => useUi.setState({ transition: null }), DURATION_MS);
    return () => window.clearTimeout(id);
  }, [transition]);
  return (
    <AnimatePresence>
      {transition && (
        <motion.div
          key={transition.key}
          data-testid="act-transition"
          className="pointer-events-none fixed inset-0 z-[60] flex flex-col items-center justify-center bg-bg"
          initial={reduced ? { opacity: 0 } : { clipPath: 'inset(0 100% 0 0)', opacity: 1 }}
          animate={reduced ? { opacity: 1 } : { clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.12 : 0.5, ease: [0.2, 0, 0, 1] }}
        >
          {transition.art && (
            <img
              src={transition.art}
              alt=""
              data-testid="act-picture"
              className="mb-6 max-h-[55vh] w-[min(92vw,56rem)] object-contain"
            />
          )}
          <motion.p
            className="text-sm uppercase tracking-[0.4em] text-dim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            {transition.subtitle}
          </motion.p>
          <motion.h2
            className="mt-2 px-4 text-center font-heading text-4xl font-semibold uppercase tracking-[0.25em] text-accent md:text-6xl"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.5 }}
          >
            {transition.title}
          </motion.h2>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
