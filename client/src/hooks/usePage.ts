import { useCallback, useEffect, useRef } from 'react';

const SITE = 'EduAI Tanzania';
export const focusHeading = () => document.querySelector<HTMLElement>('#main h1')?.focus({ preventScroll: true });

/** Names the browser tab after the page, so tabs and history can be told apart. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | ${SITE}`;
    return () => { document.title = SITE; };
  }, [title]);
}

let shown: string | null = null;
/** After a link was followed, the keyboard and the screen reader start at the heading of the new page. */
export function useHeadingFocus() {
  useEffect(() => {
    const path = window.location.pathname;
    if (shown !== null && shown !== path && !document.querySelector('[role=dialog]')) focusHeading();
    shown = path;
  }, []);
}

/** The menu closes when one of its items opens a dialog, so the button of the menu stands in for the item. */
const lasting = (element: Element | null) => {
  const menu = element?.closest('[role=menu]')?.getAttribute('aria-labelledby');
  return menu ? document.getElementById(menu) : (element as HTMLElement | null);
};
/** Gives the focus back to the control that opened a dialog. Returns the handler for `onCloseAutoFocus`. */
export function useReturnFocus(open: boolean) {
  const opener = useRef<{ element: HTMLElement | null; path: string } | null>(null);
  const was = useRef(false);
  // Read while rendering: afterwards the focus has already moved into the dialog.
  if (open && !was.current) opener.current = { element: lasting(document.activeElement), path: window.location.pathname };
  was.current = open;
  return useCallback((event: Event) => {
    event.preventDefault();
    const from = opener.current;
    if (from?.element?.isConnected && from.element !== document.body && from.path === window.location.pathname) from.element.focus({ preventScroll: true });
    else focusHeading();
  }, []);
}
