import { Star } from "lucide-react";
import "./AchievementsStats.css";

const MAX_VITRINE = 3;

/**
 * @typedef {Object} AchievementsStatsProps
 * @property {number} totalDesbloqueadas
 * @property {number} total
 * @property {number} sequenciaDias
 * @property {import("../utils/achievementMapper").Achievement[]} vitrineAchievements
 */

/**
 * Indicadores da página: conquistas desbloqueadas, sequência atual e a
 * vitrine (até 3 conquistas fixadas).
 * @param {AchievementsStatsProps} props
 * @returns {JSX.Element}
 */
export default function AchievementsStats({
  totalDesbloqueadas,
  total,
  sequenciaDias,
  vitrineAchievements,
}) {
  const slots = [
    ...vitrineAchievements,
    ...Array.from(
      { length: Math.max(0, MAX_VITRINE - vitrineAchievements.length) },
      () => null,
    ),
  ];

  return (
    <ul className="achievements-stats" aria-label="Resumo das conquistas">
      <li className="achievements-stats__item">
        <article className="achievement-stat">
          <span className="achievement-stat__label">Desbloqueadas</span>
          <p className="achievement-stat__value">
            <strong>{totalDesbloqueadas}</strong>
            <span aria-hidden="true"> / </span>
            <span>{total}</span>
          </p>
        </article>
      </li>

      <li className="achievements-stats__item">
        <article className="achievement-stat achievement-stat--destaque">
          <span className="achievement-stat__label">Sequência atual</span>
          <p className="achievement-stat__value">
            <strong>{sequenciaDias}</strong>
            <span>{sequenciaDias === 1 ? "dia" : "dias"}</span>
          </p>
        </article>
      </li>

      <li className="achievements-stats__item">
        <article className="achievement-stat">
          <span className="achievement-stat__label">Vitrine</span>
          <ul className="achievements-stats__vitrine">
            {slots.map((achievement, index) => (
              <li
                key={achievement?.id ?? `vazio-${index}`}
                className={`achievements-stats__slot${
                  achievement ? " is-filled" : ""
                }`}
                title={achievement ? achievement.nome : "Slot livre"}
              >
                <Star
                  size={18}
                  aria-hidden="true"
                  fill={achievement ? "currentColor" : "none"}
                />
                <span className="sr-only">
                  {achievement
                    ? `Conquista fixada: ${achievement.nome}`
                    : "Slot livre da vitrine"}
                </span>
              </li>
            ))}
          </ul>
        </article>
      </li>
    </ul>
  );
}
