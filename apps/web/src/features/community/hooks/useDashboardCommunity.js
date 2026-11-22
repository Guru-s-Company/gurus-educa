import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../app/providers/AuthContext";
import { communityDashboardService } from "../services/communityDashboardService";

function useCommunityRequest(loader) {
  const { accessToken } = useAuth();
  const [data, setData] = useState([]); const [status, setStatus] = useState("loading"); const [error, setError] = useState(null); const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  useEffect(() => {
    const controller = new AbortController(); let active = true;
    async function load() { setStatus("loading"); setError(null); try { const result = await loader(accessToken, { signal: controller.signal }); if (active) { setData(result); setStatus("success"); } } catch (requestError) { if (active && !controller.signal.aborted) { setError(requestError); setStatus("error"); } } }
    load(); return () => { active = false; controller.abort(); };
  }, [accessToken, reloadKey, loader]);
  return { data, status, error, reload };
}

export function useMyCommunities() {
  const loader = useCallback(
    (token, options) => communityDashboardService.getMyCommunities(token, options),
    [],
  );
  return useCommunityRequest(loader);
}

export function useRecentMessages() {
  const loader = useCallback(
    (token, options) => communityDashboardService.getRecentMessages(token, options),
    [],
  );
  return useCommunityRequest(loader);
}
