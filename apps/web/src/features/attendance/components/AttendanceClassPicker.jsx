import { Users } from "lucide-react";
import SelectField from "../../../app/components/ui/Field/SelectField";
import "./AttendanceClassPicker.css";

/**
 * Seleção de turma da visão geral de chamadas.
 * @param {{ classes: Array, selectedClassId: string, onSelect: (value: string) => void, disabled?: boolean, studentCount?: number }} props
 * @returns {JSX.Element}
 */
export default function AttendanceClassPicker({
  classes,
  selectedClassId,
  onSelect,
  disabled = false,
  studentCount = null,
}) {
  const options = classes.map((classItem) => ({
    value: String(classItem.id),
    label: `${classItem.name} (${classItem.code})`,
  }));

  const selected = classes.find(
    (classItem) => String(classItem.id) === String(selectedClassId),
  );

  return (
    <section className="attendance-class-picker" aria-label="Turma selecionada">
      <div className="attendance-class-picker__field">
        <SelectField
          id="attendance-class"
          label="Turma"
          value={selectedClassId}
          options={options}
          onChange={onSelect}
          disabled={disabled || options.length === 0}
          placeholder="Selecione uma turma"
          hint={options.length === 0 ? "Nenhuma turma disponível para este usuário." : undefined}
        />
      </div>

      {selected && (
        <dl className="attendance-class-picker__meta">
          <div className="attendance-class-picker__meta-item">
            <dt>Código</dt>
            <dd>{selected.code || "—"}</dd>
          </div>
          <div className="attendance-class-picker__meta-item">
            <dt>Professor</dt>
            <dd>{selected.teacherName || "—"}</dd>
          </div>
          <div className="attendance-class-picker__meta-item">
            <dt>
              <Users size={15} aria-hidden="true" /> Alunos ativos
            </dt>
            <dd>{studentCount ?? "—"}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
