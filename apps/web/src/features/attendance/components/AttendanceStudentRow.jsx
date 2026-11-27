import Avatar from "../../../app/components/ui/Avatar/Avatar";
import AttendanceStatusControl from "./AttendanceStatusControl";
import InputField from "../../../app/components/ui/Field/InputField";
import "./AttendanceStudentRow.css";

/**
 * Linha do aluno na lista de chamada.
 * @param {{ student: Object, canEdit: boolean, onChangeStatus: (enrollmentId: number|null, status: string) => void, onChangeNote: (enrollmentId: number|null, note: string) => void }} props
 * @returns {JSX.Element}
 */
export default function AttendanceStudentRow({
  student,
  canEdit,
  onChangeStatus,
  onChangeNote,
}) {
  const pending = student.status == null;
  const disabled = !canEdit;

  return (
    <li className={`attendance-student-row${pending ? " attendance-student-row--pending" : ""}`}>
      <div className="attendance-student-row__identity">
        <Avatar name={student.name} tone={student.status ? "purple" : "blue"} />
        <div className="attendance-student-row__copy">
          <p className="attendance-student-row__name">{student.name}</p>
          <p className="attendance-student-row__email">{student.email}</p>
        </div>
      </div>

      <div className="attendance-student-row__controls">
        <AttendanceStatusControl
          value={student.status}
          onChange={(status) => onChangeStatus(student.enrollmentId ?? null, status)}
          disabled={disabled}
          studentName={student.name}
        />

        {pending && (
          <span className="attendance-student-row__badge">pendente</span>
        )}
      </div>

      <div className="attendance-student-row__note">
        <InputField
          id={`attendance-note-${student.enrollmentId ?? student.userId ?? student.name}`}
          label={`Observação de ${student.name}`}
          placeholder="Adicionar observação..."
          value={student.note ?? ""}
          disabled={disabled}
          onChange={(note) => onChangeNote(student.enrollmentId ?? null, note)}
        />
      </div>
    </li>
  );
}
