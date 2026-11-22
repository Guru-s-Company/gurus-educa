import { apiClient } from "../../../services/api/client";
import { noticesMock } from "../mocks/noticesMock";
import { normalizeNotice } from "../utils/noticeMapper";

const MOCK_LATENCY_MS = 250;
function wait(signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Requisição cancelada.", "AbortError"));
    const timer = setTimeout(resolve, MOCK_LATENCY_MS);
    signal?.addEventListener("abort", () => { clearTimeout(timer); reject(new DOMException("Requisição cancelada.", "AbortError")); }, { once: true });
  });
}

export const noticesService = {
  async getRecent(accessToken, options = {}) {
    if (!accessToken) {
      await wait(options.signal);
      return noticesMock.map(normalizeNotice);
    }
    const payload = await apiClient.request("/notices?limit=4", { accessToken, signal: options.signal });
    const list = Array.isArray(payload) ? payload : payload.notices ?? [];
    return list.map(normalizeNotice);
  },
};
