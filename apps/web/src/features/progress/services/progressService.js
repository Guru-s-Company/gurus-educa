import { apiClient } from "../../../services/api/client";
import { progressMock } from "../mocks/progressMock";
import { normalizeProgress } from "../utils/progressMapper";

const MOCK_LATENCY_MS = 250;
function wait(signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Requisição cancelada.", "AbortError"));
    const timer = setTimeout(resolve, MOCK_LATENCY_MS);
    signal?.addEventListener("abort", () => { clearTimeout(timer); reject(new DOMException("Requisição cancelada.", "AbortError")); }, { once: true });
  });
}

export const progressService = {
  async getMyProgress(accessToken, options = {}) {
    if (!accessToken) {
      await wait(options.signal);
      return normalizeProgress(progressMock);
    }
    const payload = await apiClient.request("/me/progress", { accessToken, signal: options.signal });
    return normalizeProgress(payload);
  },
};
