import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { observeVisiblePolling } from "@/lib/visiblePolling";

const subscriptionsChanged = "avyron:subscriptions-changed";
export function useSubscriptionData<T>(loader: () => Promise<T>) {
  const { user } = useAuth(),
    [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    sequence = useRef(0),
    alive = useRef(false),
    refreshSource = useRef({});
  const refresh = useCallback(async () => {
    const seq = ++sequence.current;
    try {
      const result = await loader();
      if (alive.current && seq === sequence.current) {
        setData(result);
        setError("");
      }
    } catch (e) {
      if (alive.current && seq === sequence.current) {
        setData(null);
        setError(
          e instanceof Error ? e.message : "Datele nu pot fi încărcate.",
        );
      }
    } finally {
      if (alive.current && seq === sequence.current) setLoading(false);
    }
  }, [loader]);
  const deactivate = useCallback(() => {
    alive.current = false;
    ++sequence.current;
  }, []);
  useEffect(() => {
    alive.current = true;
    setData(null);
    setLoading(true);
    void refresh();
    const stop = observeVisiblePolling(refresh, 60_000, {
      event: subscriptionsChanged,
      source: refreshSource.current,
    });
    return () => {
      deactivate();
      stop();
    };
  }, [refresh, user?.id, deactivate]);
  const refreshAfterMutation = async () => {
    await refresh();
    window.dispatchEvent(new CustomEvent(subscriptionsChanged, { detail: refreshSource.current }));
  };
  return { data, error, loading, refresh, refreshAfterMutation };
}
