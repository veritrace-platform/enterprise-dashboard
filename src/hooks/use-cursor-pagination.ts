import { useCallback, useState } from "react";

/** Keeps the cursors of the visited pages, because the API only hands out the next one. */
export function useCursorPagination() {
  const [cursors, setCursors] = useState<string[]>([]);

  return {
    cursor: cursors.at(-1),
    page: cursors.length + 1,
    hasPrevious: cursors.length > 0,
    next: useCallback(
      (cursor: string) => setCursors((visited) => [...visited, cursor]),
      [],
    ),
    previous: useCallback(
      () => setCursors((visited) => visited.slice(0, -1)),
      [],
    ),
    reset: useCallback(() => setCursors([]), []),
  };
}

export type CursorPagination = ReturnType<typeof useCursorPagination>;
