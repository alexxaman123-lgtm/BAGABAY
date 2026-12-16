import type { MouseEvent } from 'react';

/** True for an ordinary click, so links still open in new tabs when a visitor asks for that. */
export const plainClick = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
