import { apiClient, ApiError } from "../../../services/api/client";
import { achievementsMock } from "../mocks/achievementsMock";
import { normalizeAchievementsPayload } from "../utils/achievementMapper";

const MOCK_LATENCY_MS = 250;
const MAX_VITRINE = 3;

/**
 * Estado do mock em memória: permite que a fixação na vitrine persista
 * durante a sessão, como o backend faria.
 */
const mockState = {
  resumo: { ...achievementsMock.resumo },
  vitrine: [...achievementsMock.vitrine],
  conquistas: achievementsMock.conquistas.map((achievement) => ({ ...achievement })),
};

function createAbortError() {
  const error = new Error("Requisição cancelada.");
  error.name = "AbortError";
  return error;
}

function wait(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", handleAbort);
      resolve();
    }, milliseconds);

    function handleAbort() {
      clearTimeout(timer);
      reject(createAbortError());
    }

    signal?.addEventListener("abort", handleAbort, { once: true });
  });
}

/**
 * Recalcula a vitrine a partir das conquistas fixadas.
 * @returns {(string|number)[]}
 */
function syncVitrine() {
  mockState.vitrine = mockState.conquistas
    .filter((achievement) => achievement.fixada)
    .map((achievement) => achievement.id)
    .slice(0, MAX_VITRINE);
  mockState.conquistas.forEach((achievement) => {
    achievement.fixada = mockState.vitrine.includes(achievement.id);
  });

  return [...mockState.vitrine];
}

export const achievementsService = {
  /**
   * Lista as conquistas do usuário autenticado.
   *
   * Futuramente usa GET /achievements com o resumo, a vitrine e a lista
   * completa de conquistas. O servidor identifica o usuário pelo token.
   *
   * @param {string|null} accessToken - Token obtido via useAuth().
   * @param {{ signal?: AbortSignal }} [options]
   * @returns {Promise<{ resumo: import("../utils/achievementMapper").AchievementsSummary, vitrine: (string|number)[], conquistas: import("../utils/achievementMapper").Achievement[] }>}
   */
  async getMyAchievements(accessToken, options = {}) {
    if (!accessToken) {
      // A autenticação ainda está desligada: devolve os dados de demonstração.
      await wait(MOCK_LATENCY_MS, options.signal);
      return normalizeAchievementsPayload(mockState);
    }

    const payload = await apiClient.request("/achievements", {
      accessToken,
      signal: options.signal,
    });

    return normalizeAchievementsPayload(payload);
  },

  /**
   * Fixa ou desafixa uma conquista na vitrine (máximo de 3).
   *
   * Futuramente usa PATCH /achievements/:id/pin com `{ fixada }`.
   *
   * @param {string|null} accessToken
   * @param {string|number} achievementId
   * @param {boolean} fixada
   * @param {{ signal?: AbortSignal }} [options]
   * @returns {Promise<{ id: string|number, fixada: boolean, vitrine: (string|number)[] }>}
   */
  async setPinnedAchievement(accessToken, achievementId, fixada, options = {}) {
    if (!accessToken) {
      await wait(MOCK_LATENCY_MS, options.signal);

      const target = mockState.conquistas.find(
        (achievement) => achievement.id === achievementId,
      );

      if (!target) {
        throw new ApiError("Conquista não encontrada.", { status: 404 });
      }

      target.fixada = fixada;
      const vitrine = syncVitrine();

      return { id: achievementId, fixada, vitrine };
    }

    const payload = await apiClient.request(
      `/achievements/${achievementId}/pin`,
      {
        method: "PATCH",
        body: { fixada },
        accessToken,
        signal: options.signal,
      },
    );

    return {
      id: achievementId,
      fixada: Boolean(payload?.fixada ?? fixada),
      vitrine: Array.isArray(payload?.vitrine) ? payload.vitrine : [],
    };
  },
};
