import AchievementCard from "./AchievementCard";
import "./AchievementGrid.css";

/**
 * @typedef {Object} AchievementGridProps
 * @property {import("../utils/achievementMapper").Achievement[]} achievements
 * @property {(achievement: import("../utils/achievementMapper").Achievement) => void} [onOpenDetails]
 * @property {(achievement: import("../utils/achievementMapper").Achievement) => void} [onTogglePin]
 */

/**
 * Grade de conquistas: 4 colunas no desktop, 2 no tablet e 1 no mobile.
 * @param {AchievementGridProps} props
 * @returns {JSX.Element}
 */
export default function AchievementGrid({
  achievements,
  onOpenDetails,
  onTogglePin,
}) {
  return (
    <ul className="achievement-grid">
      {achievements.map((achievement) => (
        <li key={achievement.id} className="achievement-grid__item">
          <AchievementCard
            achievement={achievement}
            onOpenDetails={onOpenDetails}
            onTogglePin={onTogglePin}
          />
        </li>
      ))}
    </ul>
  );
}
