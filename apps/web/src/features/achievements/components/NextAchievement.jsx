import { ProgressBar } from "../../../app/components/ui/Progress/Progress";
import { getPercentual, getProgressLabel } from "../utils/achievementMapper";
import "./NextAchievement.css";

/**
 * @typedef {Object} NextAchievementProps
 * @property {import("../utils/achievementMapper").Achievement|null} achievement
 * @property {(achievement: import("../utils/achievementMapper").Achievement) => void} [onOpenDetails]
 */

/**
 * Faixa verde com a conquista mais próxima de ser concluída.
 * @param {NextAchievementProps} props
 * @returns {JSX.Element}
 */
export default function NextAchievement({ achievement, onOpenDetails }) {
  if (!achievement) {
    return null;
  }

  const percentual = getPercentual(achievement);
  const progressLabel = getProgressLabel(achievement);

  return (
    <section className="next-achievement" aria-label="Próxima conquista">
      <div className="next-achievement__content">
        <span className="next-achievement__eyebrow">Próxima conquista</span>
        <h2 className="next-achievement__title">{achievement.nome}</h2>
        <p className="next-achievement__progress">
          {progressLabel} {achievement.tipo === "SEQUENCIA" ? "dias" : "tarefas"}
        </p>
      </div>

      <div className="next-achievement__progress-box">
        <ProgressBar value={percentual} label={`Progresso de ${achievement.nome}`} />
        {onOpenDetails && (
          <button
            type="button"
            className="next-achievement__action"
            onClick={() => onOpenDetails(achievement)}
          >
            Ver detalhes
          </button>
        )}
      </div>
    </section>
  );
}
