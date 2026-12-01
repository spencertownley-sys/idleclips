import { useEffect, useState } from 'react';

function parts(): string[] {
  return window.location.hash.replace(/^#\/?/, '').split(/[/?]/);
}

function read(): string {
  return parts()[0] ?? '';
}

/** The view after the game id: `/#/clips/classic` gives `classic`, `/#/clips` gives ''. */
function readView(): string {
  return parts()[1] ?? '';
}

/** Hash routing: `/#/` is the launcher, `/#/<gameId>` a game. Works on static hosts. */
export function useHashRoute(): string {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

/** Like `useHashRoute`, for the view segment after the game id. */
export function useHashView(): string {
  const [view, setView] = useState(readView);
  useEffect(() => {
    const onChange = () => setView(readView());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return view;
}

export function navigate(route: string): void {
  window.location.hash = route ? `/${route}` : '/';
}
