/** Refresh while visible, with at most one automatic request in flight. */
export function observeVisiblePolling(
  refresh: () => Promise<void>,
  intervalMs: number,
  invalidation?: { event: string; source?: object },
) {
  let timer: number | undefined;
  let running = false;
  let invalidated = false;
  let disposed = false;

  const schedule = () => {
    window.clearTimeout(timer);
    if (!disposed && document.visibilityState === "visible") timer = window.setTimeout(run, intervalMs);
  };

  function run() {
    window.clearTimeout(timer);
    if (disposed || document.visibilityState !== "visible" || running) return;
    running = true;
    invalidated = false;
    const settled = () => {
      running = false;
      if (invalidated) run();
      else schedule();
    };
    void refresh().then(settled, settled);
  }

  const invalidate = (event: Event) => {
    if (invalidation?.source && (event as CustomEvent<unknown>).detail === invalidation.source) return;
    invalidated = true;
    run();
  };
  document.addEventListener("visibilitychange", run);
  if (invalidation) window.addEventListener(invalidation.event, invalidate);
  schedule();
  return () => {
    disposed = true;
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", run);
    if (invalidation) window.removeEventListener(invalidation.event, invalidate);
  };
}
