import { useCallback, useRef, useState } from "react";

/**
 * Runs one form submission at a time. `submitting` disables the buttons; the ref
 * also blocks a second click that arrives before React has re-rendered.
 */
export function useSubmitting() {
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);

  const run = useCallback(async (task: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setSubmitting(true);
    try {
      await task();
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }, []);

  return { submitting, run };
}
