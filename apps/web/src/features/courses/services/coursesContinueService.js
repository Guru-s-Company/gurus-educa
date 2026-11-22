import { apiClient } from "../../../services/api/client";
import { coursesContinueMock } from "../mocks/coursesContinueMock";
import { normalizeContinueCourse } from "../utils/courseContinueMapper";

const MOCK_LATENCY_MS = 250;
function wait(signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Requisição cancelada.", "AbortError"));
    const timer = setTimeout(resolve, MOCK_LATENCY_MS);
    signal?.addEventListener("abort", () => { clearTimeout(timer); reject(new DOMException("Requisição cancelada.", "AbortError")); }, { once: true });
  });
}

export const coursesContinueService = {
  async getContinue(accessToken, options = {}) {
    if (!accessToken) {
      await wait(options.signal);
      return coursesContinueMock.map(normalizeContinueCourse);
    }
    const payload = await apiClient.request("/me/learning/continue", { accessToken, signal: options.signal });
    const list = Array.isArray(payload) ? payload : payload.courses ?? payload.learning ?? [];
    return list.map(normalizeContinueCourse);
  },
};
