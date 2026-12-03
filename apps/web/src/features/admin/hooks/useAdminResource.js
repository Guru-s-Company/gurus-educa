import { useCallback, useEffect, useState } from "react";

/**
 * Carrega um recurso do dashboard administrativo.
 *
 * `loader` recebe o accessToken e o AbortSignal, e precisa ser memorizado
 * pelo chamador (useCallback) para não refazer a requisição a cada render.
 */
export function useAdminResource(loader, deps = []) {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setStatus("loading");
      setError(null);

      try {
        const result = await loader({ signal: controller.signal });

        if (!controller.signal.aborted) {
          setData(result);
          setStatus("ready");
        }
      } catch (requestError) {
        if (!controller.signal.aborted && requestError.name !== "AbortError") {
          setError(requestError);
          setStatus("error");
        }
      }
    }

    load();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey, ...deps]);

  const reload = useCallback(() => setReloadKey((current) => current + 1), []);

  return { data, status, error, reload };
}
