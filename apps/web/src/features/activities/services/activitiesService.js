import { apiClient } from "../../../services/api/client";
import { activitiesMock } from "../mocks/activitiesMock";
import { normalizeActivity } from "../utils/activityMapper";

const MOCK_LATENCY_MS = 250;

function wait(signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Requisição cancelada.", "AbortError"));
    const timer = setTimeout(resolve, MOCK_LATENCY_MS);
    signal?.addEventListener("abort", () => { clearTimeout(timer); reject(new DOMException("Requisição cancelada.", "AbortError")); }, { once: true });
  });
}

export const activitiesService = {
  async getPending(accessToken, options = {}) {
    if (!accessToken) {
      await wait(options.signal);
      return activitiesMock.map(normalizeActivity);
    }
    const payload = await apiClient.request("/activities?pending=true&limit=4", { accessToken, signal: options.signal });
    const list = Array.isArray(payload) ? payload : payload.activities ?? [];
    return list.map(normalizeActivity);
  },
};
