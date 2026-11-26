import { Search } from "lucide-react";
import InputField from "../../../app/components/ui/Field/InputField";
import { ATTENDANCE_STATUS_OPTIONS, getAttendanceStatusLabel } from "../utils/attendanceMapper";
import AttendanceStudentRow from "./AttendanceStudentRow";
import "./AttendanceRoster.css";

const FILTER_OPTIONS = [
  { value: "all", label: "Todos" },
  { value: "pending", label: "Pendentes" },
  ...ATTENDANCE_STATUS_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
  })),
];

/**
 * Lista de alunos da chamada com busca e filtro por situação.
 * @param {{ roster: Array, stats: Object, filters: { search: string, status: string }, updateFilters: (patch: Object) => void, resetFilters: () => void, hasActiveFilters: boolean, canEdit: boolean, onChangeStatus: Function, onChangeNote: Function }} props
 * @returns {JSX.Element}
 */
export default function AttendanceRoster({
  roster,
  stats,
  filters,
  updateFilters,
  resetFilters,
  hasActiveFilters,
  canEdit,
  onChangeStatus,
  onChangeNote,
}) {
  return (
    <section className="attendance-roster" aria-label="Lista de alunos da chamada">
      <header className="attendance-roster__toolbar">
        <div className="attendance-roster__search">
          <InputField
            id="attendance-roster-search"
            label="Buscar aluno"
            type="search"
            placeholder="Nome do aluno"
            value={filters.search}
            onChange={(value) => updateFilters({ search: value })}
          />
        </div>

        <div
          className="attendance-roster__chips"
          role="group"
          aria-label="Filtrar por situação"
        >
          {FILTER_OPTIONS.map((option) => {
            const isActive = filters.status === option.value;

            return (
              <button
                key={option.value}
                type="button"
                className={`attendance-roster__chip${isActive ? " is-active" : ""}`}
                aria-pressed={isActive}
                onClick={() => updateFilters({ status: option.value })}
              >
                {option.label}
                <span className="attendance-roster__chip-count">
                  {option.value === "all"
                    ? stats.total
                    : option.value === "pending"
                      ? stats.pending
                      : option.value === "PRESENT"
                        ? stats.present
                        : option.value === "ABSENT"
                          ? stats.absent
                          : stats.justified}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      {roster.length === 0 ? (
        <p className="attendance-roster__empty" role="status">
          <Search size={18} aria-hidden="true" />
          {hasActiveFilters
            ? "Nenhum aluno corresponde aos filtros. "
            : "Nenhum aluno ativo nesta turma. "}
          {hasActiveFilters && (
            <button type="button" className="attendance-roster__clear" onClick={resetFilters}>
              Limpar filtros
            </button>
          )}
        </p>
      ) : (
        <ul className="attendance-roster__list">
          {roster.map((student) => (
            <AttendanceStudentRow
              key={student.enrollmentId ?? student.userId ?? student.name}
              student={student}
              canEdit={canEdit}
              onChangeStatus={onChangeStatus}
              onChangeNote={onChangeNote}
            />
          ))}
        </ul>
      )}

      <p className="attendance-roster__hint" aria-live="polite">
        {getAttendanceStatusLabel(null)}: {stats.pending} · Classificados: {stats.classified} de{" "}
        {stats.total}
      </p>
    </section>
  );
}
