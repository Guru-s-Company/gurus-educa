import SelectField from "../../../app/components/ui/Field/SelectField";
import {
  ACHIEVEMENT_CATEGORY,
  ACHIEVEMENT_CATEGORY_LABELS,
  ACHIEVEMENT_SORT,
  ACHIEVEMENT_STATUS_FILTER,
} from "../utils/achievementMapper";
import "./AchievementFilters.css";

const CATEGORY_OPTIONS = [
  { value: "TODAS", label: "Todas" },
  { value: ACHIEVEMENT_CATEGORY.ESTUDO, label: ACHIEVEMENT_CATEGORY_LABELS.ESTUDO },
  {
    value: ACHIEVEMENT_CATEGORY.CONSTANCIA,
    label: ACHIEVEMENT_CATEGORY_LABELS.CONSTANCIA,
  },
  {
    value: ACHIEVEMENT_CATEGORY.CRONOGRAMA,
    label: ACHIEVEMENT_CATEGORY_LABELS.CRONOGRAMA,
  },
  { value: ACHIEVEMENT_CATEGORY.SOCIAL, label: ACHIEVEMENT_CATEGORY_LABELS.SOCIAL },
];

const STATUS_OPTIONS = [
  { value: ACHIEVEMENT_STATUS_FILTER.TODAS, label: "Todas" },
  {
    value: ACHIEVEMENT_STATUS_FILTER.DESBLOQUEADAS,
    label: "Desbloqueadas",
  },
  {
    value: ACHIEVEMENT_STATUS_FILTER.EM_PROGRESSO,
    label: "Em progresso",
  },
];

const SORT_OPTIONS = [
  { value: ACHIEVEMENT_SORT.RECENTES, label: "Mais recentes" },
  { value: ACHIEVEMENT_SORT.PROGRESSO, label: "Mais próximas" },
  { value: ACHIEVEMENT_SORT.XP, label: "Maior XP" },
  { value: ACHIEVEMENT_SORT.ALFABETICA, label: "Alfabética" },
];

/**
 * @typedef {Object} AchievementFiltersProps
 * @property {{ categoria: string, status: string, ordenacao: string }} filters
 * @property {(patch: Partial<{ categoria: string, status: string, ordenacao: string }>) => void} onFiltersChange
 * @property {() => void} onResetFilters
 */

/**
 * Filtros da página Conquistas: categoria, situação e ordenação.
 * Tudo é resolvido no cliente, sem nova requisição.
 * @param {AchievementFiltersProps} props
 * @returns {JSX.Element}
 */
export default function AchievementFilters({
  filters,
  onFiltersChange,
  onResetFilters,
}) {
  return (
    <section className="achievement-filters" aria-label="Filtros de conquistas">
      <div
        className="achievement-filters__tabs"
        role="group"
        aria-label="Filtrar por categoria"
      >
        {CATEGORY_OPTIONS.map((option) => {
          const isActive = filters.categoria === option.value;

          return (
            <button
              key={option.value}
              type="button"
              className={`achievement-filters__tab${
                isActive ? " is-active" : ""
              }`}
              aria-pressed={isActive}
              onClick={() => onFiltersChange({ categoria: option.value })}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <div className="achievement-filters__controls">
        <div
          className="achievement-filters__chips"
          role="group"
          aria-label="Filtrar por situação"
        >
          {STATUS_OPTIONS.map((option) => {
            const isActive = filters.status === option.value;

            return (
              <button
                key={option.value}
                type="button"
                className={`achievement-filters__chip${
                  isActive ? " is-active" : ""
                }`}
                aria-pressed={isActive}
                onClick={() => onFiltersChange({ status: option.value })}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="achievement-filters__sort">
          <SelectField
            id="achievement-sort"
            label="Ordenar por"
            options={SORT_OPTIONS}
            value={filters.ordenacao}
            onChange={(value) => onFiltersChange({ ordenacao: value })}
          />
        </div>

        <button
          type="button"
          className="achievement-filters__reset"
          onClick={onResetFilters}
        >
          Limpar filtros
        </button>
      </div>
    </section>
  );
}
