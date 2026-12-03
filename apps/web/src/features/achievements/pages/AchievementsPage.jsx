import { useCallback, useState } from "react";
import { useAchievements } from "../hooks/useAchievements";
import AchievementFilters from "../components/AchievementFilters";
import AchievementGrid from "../components/AchievementGrid";
import AchievementModal from "../components/AchievementModal";
import AchievementState from "../components/AchievementState";
import AchievementToast from "../components/AchievementToast";
import AchievementsStats from "../components/AchievementsStats";
import AchievementsSummary from "../components/AchievementsSummary";
import NextAchievement from "../components/NextAchievement";
import "./AchievementsPage.css";

/**
 * View Conquistas: nível, indicadores, próxima conquista, filtros e a
 * grade de conquistas.
 * @returns {JSX.Element}
 */
export default function AchievementsPage() {
  const {
    data,
    filteredAchievements,
    nextAchievement,
    vitrineAchievements,
    totalDesbloqueadas,
    status,
    error,
    filters,
    updateFilters,
    resetFilters,
    togglePin,
    reload,
  } = useAchievements();

  const [selectedAchievement, setSelectedAchievement] = useState(null);
  const [toast, setToast] = useState(null);

  const handleOpenDetails = useCallback((achievement) => {
    setSelectedAchievement(achievement);
  }, []);

  const handleCloseDetails = useCallback(() => {
    setSelectedAchievement(null);
  }, []);

  const handleCloseToast = useCallback(() => {
    setToast(null);
  }, []);

  const handleTogglePin = useCallback(
    async (achievementId) => {
      const result = await togglePin(achievementId);

      setToast({
        message: result.message,
        tone: result.ok ? "success" : "error",
      });

      return result;
    },
    [togglePin],
  );

  const isLoading = status === "loading";
  const isInitialLoading = isLoading && data.conquistas.length === 0;

  return (
    <section className="achievements-page" aria-busy={isInitialLoading}>
      <header className="achievements-page__header">
        <p className="achievements-page__eyebrow">Seu progresso</p>
        <h1 className="achievements-page__title">Conquistas</h1>
        <p className="achievements-page__subtitle">
          Acompanhe suas medalhas, sequências e recompensas por continuar estudando.
        </p>
      </header>

      {isInitialLoading ? (
        <AchievementState status="loading" />
      ) : status === "error" ? (
        <AchievementState status="error" error={error} onRetry={reload} />
      ) : (
        <>
          <AchievementsSummary resumo={data.resumo} />

          <AchievementsStats
            totalDesbloqueadas={totalDesbloqueadas}
            total={data.resumo.total}
            sequenciaDias={data.resumo.sequenciaDias}
            vitrineAchievements={vitrineAchievements}
          />

          <AchievementFilters
            filters={filters}
            onFiltersChange={updateFilters}
            onResetFilters={resetFilters}
          />

          <NextAchievement
            achievement={nextAchievement}
            onOpenDetails={handleOpenDetails}
          />

          {filteredAchievements.length === 0 ? (
            <AchievementState
              status="empty"
              title="Nenhuma conquista encontrada"
              description="Nenhuma conquista corresponde aos filtros selecionados."
              onRetry={resetFilters}
            />
          ) : (
            <AchievementGrid
              achievements={filteredAchievements}
              onOpenDetails={handleOpenDetails}
              onTogglePin={handleTogglePin}
            />
          )}
        </>
      )}

      {selectedAchievement && (
        <AchievementModal
          achievement={selectedAchievement}
          onClose={handleCloseDetails}
          onTogglePin={handleTogglePin}
          vitrineCheia={data.vitrine.length >= 3}
        />
      )}

      {toast && (
        <AchievementToast
          message={toast.message}
          tone={toast.tone}
          onClose={handleCloseToast}
        />
      )}
    </section>
  );
}
