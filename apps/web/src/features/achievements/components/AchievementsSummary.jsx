import { ProgressBar } from "../../../app/components/ui/Progress/Progress";
import "./AchievementsSummary.css";

/**
 * @typedef {Object} AchievementsSummaryProps
 * @property {import("../utils/achievementMapper").AchievementsSummary} resumo
 */

/**
 * Faixa de nível: badge do nível, título do personagem e barra de XP.
 * @param {AchievementsSummaryProps} props
 * @returns {JSX.Element}
 */
export default function AchievementsSummary({ resumo }) {
  const percentualXp =
    resumo.xpProximoNivel > 0
      ? Math.min(100, Math.round((resumo.xpAtual / resumo.xpProximoNivel) * 100))
      : 0;

  return (
    <section className="achievements-summary" aria-label="Seu nível e experiência">
      <div className="achievements-summary__level">
        <span className="achievements-summary__level-label">Nível</span>
        <strong className="achievements-summary__level-value">{resumo.nivel}</strong>
      </div>

      <div className="achievements-summary__content">
        <h2 className="achievements-summary__title">{resumo.titulo}</h2>
        <ProgressBar
          value={percentualXp}
          label={`Experiência do nível ${resumo.nivel}`}
        />
        <p className="achievements-summary__xp">
          <strong>{resumo.xpAtual}</strong>
          <span aria-hidden="true"> / </span>
          <span>{resumo.xpProximoNivel} XP</span>
        </p>
      </div>
    </section>
  );
}
