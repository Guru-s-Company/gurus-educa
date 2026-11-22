import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../app/providers/AuthContext";
import { settingsService } from "../services/settingsService";

export function useSettings() {
  const { accessToken } = useAuth();
  const [preferences, setPreferences] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSettings() {
      setStatus("loading");
      setError(null);

      try {
        const settings = await settingsService.getSettings(accessToken, {
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setPreferences(settings);
          setStatus("ready");
        }
      } catch (requestError) {
        if (
          !controller.signal.aborted &&
          requestError.name !== "AbortError"
        ) {
          setError(requestError);
          setStatus("error");
        }
      }
    }

    loadSettings();
    return () => controller.abort();
  }, [accessToken, reloadKey]);

  const updateSettings = useCallback(
    async (patch) => {
      setError(null);
      const settings = await settingsService.updateSettings(patch, accessToken);
      setPreferences(settings);
      return settings;
    },
    [accessToken],
  );

  const reload = useCallback(() => setReloadKey((current) => current + 1), []);

  return { preferences, status, error, reload, updateSettings };
}
