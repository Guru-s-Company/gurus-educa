import {
  BookOpen,
  CalendarCheck,
  Crown,
  EyeOff,
  Flame,
  Lightbulb,
  Lock,
  Medal,
  Star,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import { ProgressBar } from "../../../app/components/ui/Progress/Progress";
import {
  ACHIEVEMENT_RARITY,
  ACHIEVEMENT_STATE,
  getCategoryLabel,
  getEstado,
  getPercentual,
  getProgressLabel,
  getRarityLabel,
  getUnlockDateLabel,
} from "../utils/achievementMapper";
import "./AchievementCard.css";

const ICONS = {
  "book-open": BookOpen,
  "calendar-check": CalendarCheck,
  crown: Crown,
  "eye-off": EyeOff,
  flame: Flame,
  lightbulb: Lightbulb,
  medal: Medal,
  star: Star,
  target: Target,
  trophy: Trophy,
  users: Users,
};

const RARITY_MODIFIER = {
  [ACHIEVEMENT_RARITY.COMUM]: "comum",
  [ACHIEVEMENT_RARITY.RARA]: "rara",
  [ACHIEVEMENT_RARITY.EPICA]: "epica",
  [ACHIEVEMENT_RARITY.LENDARIA]: "lendaria",
};

/**
 * @typedef {Object} AchievementCardProps
 * @property {import("../utils/achievementMapper").Achievement} achievement
 * @property {(achievement: import("../utils/achievementMapper").Achievement) => void} [onOpenDetails]
 * @property {(achievementId: string|number) => void} [onTogglePin]
 */

/**
 * Card de uma conquista, com os quatro estados (bloqueada, em progresso,
 * desbloqueada e secreta) e a cor conforme a raridade.
 * @param {AchievementCardProps} props
 * @returns {JSX.Element}
 */
export default function AchievementCard({
  achievement,
  onOpenDetails,
  onTogglePin,
}) {
  const estado = getEstado(achievement);
  const isSecreta = estado === ACHIEVEMENT_STATE.SECRETA;
  const isDesbloqueada = estado === ACHIEVEMENT_STATE.DESBLOQUEADA;
  const raridade = RARITY_MODIFIER[achievement.raridade] ?? "comum";

  const Icon = ICONS[achievement.icone] ?? Trophy;
  const percentual = getPercentual(achievement);
  const unlockDate = getUnlockDateLabel(achievement.desbloqueadaEm);

  const nome = isSecreta ? "???" : achievement.nome;
  const descricao = isSecreta
    ? "Conquista secreta: continue estudando para revelar."
    : achievement.descricao;

  return (
    <article
      className={`achievement-card achievement-card--${raridade} achievement-card--${estado}`}
      data-estado={estado}
    >
      <header className="achievement-card__header">
        <span className="achievement-card__icon" aria-hidden="true">
          {isSecreta ? <EyeOff size={22} /> : estado === ACHIEVEMENT_STATE.BLOQUEADA ? (
            <Lock size={22} />
          ) : (
            <Icon size={22} />
          )}
        </span>

        <span className="achievement-card__badge">
          {isSecreta ? "Secreta" : getRarityLabel(achievement.raridade)}
        </span>
      </header>

      <h3 className="achievement-card__title">{nome}</h3>
      <p className="achievement-card__description">{descricao}</p>

      <p className="achievement-card__category">{getCategoryLabel(achievement.categoria)}</p>

      <footer className="achievement-card__footer">
        {isDesbloqueada ? (
          <>
            <span className="achievement-card__status">
              Desbloqueada {unlockDate}
            </span>
            <span className="achievement-card__xp">+{achievement.xp} XP</span>
          </>
        ) : (
          <>
            <ProgressBar
              value={percentual}
              label={`Progresso de ${nome}`}
            />
            <span className="achievement-card__counter">
              {getProgressLabel(achievement)}
              <span aria-hidden="true"> · </span>
              {achievement.xp} XP
            </span>
          </>
        )}
      </footer>

      <div className="achievement-card__actions">
        {onOpenDetails && (
          <button
            type="button"
            className="achievement-card__details"
            onClick={() => onOpenDetails(achievement)}
          >
            Ver detalhes
          </button>
        )}

        {onTogglePin && isDesbloqueada && (
          <button
            type="button"
            className="achievement-card__pin"
            aria-pressed={achievement.fixada}
            onClick={() => onTogglePin(achievement.id)}
          >
            {achievement.fixada ? "Desafixar" : "Fixar na vitrine"}
          </button>
        )}
      </div>
    </article>
  );
}
