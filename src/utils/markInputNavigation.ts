import type React from 'react';

export type MarkEntryKind = 'score' | 'comment';

/**
 * Moves focus to the next (or previous with Shift+Enter) mark entry box
 * inside the active marks grid/table when the user presses Enter.
 */
export function handleMarkInputEnter(
  e: React.KeyboardEvent<HTMLInputElement>,
  kind: MarkEntryKind = 'score'
): void {
  if (e.key !== 'Enter') return;
  e.preventDefault();

  const current = e.currentTarget;
  const grid =
    current.closest('[data-marks-grid="true"]') ||
    current.closest('table') ||
    current.closest('form');
  if (!grid) return;

  const inputs = Array.from(
    grid.querySelectorAll<HTMLInputElement>(
      `input[data-mark-entry="${kind}"]:not(:disabled):not([readonly])`
    )
  ).filter((el) => el.offsetParent !== null);

  const idx = inputs.indexOf(current);
  if (idx === -1) return;

  const step = e.shiftKey ? -1 : 1;
  const next = inputs[idx + step];
  if (next) {
    next.focus();
    next.select();
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
