import { afterEach, expect, it, vi } from "vitest";
import { observeVisiblePolling } from "@/lib/visiblePolling";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("pauses while hidden, coalesces invalidations during a read and skips its own event", async () => {
  vi.useFakeTimers();
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  let resolve!: () => void;
  const refresh = vi.fn()
    .mockImplementationOnce(() => new Promise<void>(done => { resolve = done; }))
    .mockResolvedValue(undefined);
  const event = "test:data-changed";
  const source = {};
  const stop = observeVisiblePolling(refresh, 60_000, { event, source });

  try {
    await vi.advanceTimersByTimeAsync(120_000);
    expect(refresh).not.toHaveBeenCalled();
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new CustomEvent(event, { detail: source }));
    expect(refresh).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new CustomEvent(event));
    window.dispatchEvent(new CustomEvent(event));
    expect(refresh).toHaveBeenCalledTimes(1);
    resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(refresh).toHaveBeenCalledTimes(2);

    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(refresh).toHaveBeenCalledTimes(2);
  } finally {
    stop();
  }
});
