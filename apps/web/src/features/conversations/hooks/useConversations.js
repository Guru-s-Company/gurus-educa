import { useCallback, useEffect, useState } from "react";
import { conversationService } from "../services/conversationService";

export function useConversations(accessToken) {
  const [conversations, setConversations] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      setStatus("loading");
      setError(null);
      try {
        const result = await conversationService.list(accessToken, { signal: controller.signal });
        if (active) {
          setConversations(result);
          setStatus("success");
        }
      } catch (requestError) {
        if (active && !controller.signal.aborted) {
          setError(requestError);
          setStatus("error");
        }
      }
    }

    load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, reloadKey]);

  return { conversations, status, error, reload };
}
