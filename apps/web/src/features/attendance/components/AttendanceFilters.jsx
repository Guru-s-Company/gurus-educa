import { RotateCcw } from "lucide-react";
import InputField from "../../../app/components/ui/Field/InputField";
import SelectField from "../../../app/components/ui/Field/SelectField";
import { SESSION_STATUS_LABELS } from "../utils/attendanceMapper";
import "./AttendanceFilters.css";

const STATUS_OPTIONS = [
  { value: "all", label: "Todas as situações" },
  ...Object.entries(SESSION_STATUS_LABELS).map(([value, label]) => ({ value, label })),
];

/**
 * Filtros da lista de encontros.
 * @param {{ filters: { search: string, status: string, classSubjectId: string }, subjects: Array<{ value: string, label: string }>, onChange: (patch: Object) => void, onReset: () => void, hasActiveFilters: boolean }} props
 * @returns {JSX.Element}
 */
export default function AttendanceFilters({
  filters,
  subjects,
  onChange,
  onReset,
  hasActiveFilters,
}) {
  const subjectOptions = [
    { value: "", label: "Todas as matérias" },
    ...subjects.map((subject) => ({ value: subject.value, label: subject.label })),
  ];

  return (
    <section className="attendance-filters" aria-label="Filtros dos encontros">
      <div className="attendance-filters__search">
        <InputField
          id="attendance-session-search"
          label="Buscar encontro"
          type="search"
          placeholder="Nome do encontro"
          value={filters.search}
          onChange={(value) => onChange({ search: value })}
        />
      </div>

      <div className="attendance-filters__field">
        <SelectField
          id="attendance-session-status"
          label="Situação"
          value={filters.status}
          options={STATUS_OPTIONS}
          onChange={(value) => onChange({ status: value })}
        />
      </div>

      <div className="attendance-filters__field">
        <SelectField
          id="attendance-session-subject"
          label="Matéria"
          value={filters.classSubjectId}
          options={subjectOptions}
          onChange={(value) => onChange({ classSubjectId: value })}
        />
      </div>

      {hasActiveFilters && (
        <button type="button" className="attendance-filters__reset" onClick={onReset}>
          <RotateCcw size={16} aria-hidden="true" />
          Limpar filtros
        </button>
      )}
    </section>
  );
}
