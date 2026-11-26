import { ATTENDANCE_STATUS_OPTIONS } from "../utils/attendanceMapper";
import "./AttendanceStatusControl.css";

/**
 * Controle segmentado da situação de frequência de um aluno.
 * @param {{ value: string|null, onChange: (status: string) => void, disabled?: boolean, studentName: string }} props
 * @returns {JSX.Element}
 */
export default function AttendanceStatusControl({
  value,
  onChange,
  disabled = false,
  studentName,
}) {
  return (
    <div
      className="attendance-status-control"
      role="group"
      aria-label={`Situação de ${studentName}`}
    >
      {ATTENDANCE_STATUS_OPTIONS.map((option) => {
        const isSelected = value === option.value;

        return (
          <button
            key={option.value}
            type="button"
            className={`attendance-status-control__option attendance-status-control__option--${option.value.toLowerCase()}${
              isSelected ? " is-selected" : ""
            }`}
            aria-pressed={isSelected}
            disabled={disabled}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
