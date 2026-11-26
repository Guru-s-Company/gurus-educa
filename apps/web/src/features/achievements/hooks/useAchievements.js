import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../../app/providers/AuthContext";
import { achievementsService } from "../services/achievementsService";
import {
  ACHIEVEMENT_SORT,
  ACHIEVEMENT_STATE,
  filterAchievements,
  getEstado,
  getNextAchievement,
  getVitrineAchievements,
  sortAchievements,
} from "../utils/achievementMapper";

const MAX_VITRINE = 3;

const EMPTY_DATA = Object.freeze({
  resumo: {
    nivel: 0,
    titulo: "Estudante",
    xpAtual: 0,
    xpProximoNivel: 0,
    sequenciaDias: 0,
    totalDesbloqueadas: 0,
    total: 0,
  },
  vitrine: [],
  conquistas: [],
});

const DEFAULT_FILTERS = Object.freeze({
  categoria: "TODAS",
  status: "TODAS",
  ordenacao: ACHIEVEMENT_SORT.RECENTES,
});

/**
 * Centraliza a consulta das conquistas, o carregamento, os erros,
 * os filtros de display e a fixação na vitrine.
 * @returns {{
 *   data: typeof EMPTY_DATA,
 *   conquistas: import("../utils/achievementMapper").Achievement[],
 *   filteredAchievements: import("../utils/achievementMapper").Achievement[],
 *   nextAchievement: import("../utils/achievementMapper").Achievement|null,
 *   vitrineAchievements: import("../utils/achievementMapper").Achievement[],
 *   totalDesbloqueadas: number,
 *   status: "loading"|"success"|"error",
 *   error: Error|null,
 *   filters: typeof DEFAULT_FILTERS,
 *   hasActiveFilters: boolean,
 *   updateFilters: (patch: Partial<typeof DEFAULT_FILTERS>) => void,
 *   resetFilters: () => void,
 *   togglePin: (achievementId: string|number) => Promise<{ ok: boolean, message: string }>,
 *   reload: () => void
 * }}
 */
export function useAchievements() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(EMPTY_DATA);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    async function loadAchievements() {
      setStatus("loading");
      setError(null);

      try {
        const result = await achievementsService.getMyAchievements(accessToken, {
          signal: controller.signal,
        });

        if (!isActive) {
          return;
        }

        setData(result);
        setStatus("success");
      } catch (requestError) {
        if (!isActive || controller.signal.aborted) {
          return;
        }

        setError(requestError);
        setStatus("error");
      }
    }

    loadAchievements();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [accessToken, reloadKey]);

  const reload = useCallback(() => {
    setReloadKey((current) => current + 1);
  }, []);

  const updateFilters = useCallback((patch) => {
    setFilters((current) => ({ ...current, ...patch }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const togglePin = useCallback(
    async (achievementId) => {
      const current = data.conquistas.find(
        (achievement) => achievement.id === achievementId,
      );

      if (!current) {
        return { ok: false, message: "Conquista não encontrada." };
      }

      const willFix = !current.fixada;

      if (willFix && data.vitrine.length >= MAX_VITRINE) {
        return {
          ok: false,
          message: "A vitrine já tem 3 conquistas. Desafixe uma para fixar outra.",
        };
      }

      const previous = data;

      // Atualização otimista: a UI responde na hora e volta atrás em caso de erro.
      setData((currentData) => {
        const conquistas = currentData.conquistas.map((achievement) =>
          achievement.id === achievementId
            ? { ...achievement, fixada: willFix }
            : achievement,
        );

        const vitrine = willFix
          ? [...currentData.vitrine, achievementId].slice(0, MAX_VITRINE)
          : currentData.vitrine.filter((id) => id !== achievementId);

        return { ...currentData, conquistas, vitrine };
      });

      try {
        await achievementsService.setPinnedAchievement(
          accessToken,
          achievementId,
          willFix,
        );

        return {
          ok: true,
          message: willFix
            ? "Conquista fixada na vitrine."
            : "Conquista removida da vitrine.",
        };
      } catch (requestError) {
        setData(previous);

        return {
          ok: false,
          message:
            requestError?.message || "Não foi possível atualizar a vitrine.",
        };
      }
    },
    [accessToken, data],
  );

  const filteredAchievements = useMemo(
    () => sortAchievements(filterAchievements(data.conquistas, filters), filters.ordenacao),
    [data.conquistas, filters],
  );

  const nextAchievement = useMemo(
    () => getNextAchievement(data.conquistas),
    [data.conquistas],
  );

  const vitrineAchievements = useMemo(
    () => getVitrineAchievements(data.conquistas, data.vitrine),
    [data.conquistas, data.vitrine],
  );

  const totalDesbloqueadas = useMemo(
    () =>
      data.conquistas.filter(
        (achievement) => getEstado(achievement) === ACHIEVEMENT_STATE.DESBLOQUEADA,
      ).length,
    [data.conquistas],
  );

  const hasActiveFilters = useMemo(
    () =>
      filters.categoria !== DEFAULT_FILTERS.categoria ||
      filters.status !== DEFAULT_FILTERS.status ||
      filters.ordenacao !== DEFAULT_FILTERS.ordenacao,
    [filters],
  );

  return {
    data,
    conquistas: data.conquistas,
    filteredAchievements,
    nextAchievement,
    vitrineAchievements,
    totalDesbloqueadas,
    status,
    error,
    filters,
    hasActiveFilters,
    updateFilters,
    resetFilters,
    togglePin,
    reload,
  };
}
