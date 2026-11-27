import SelectField from "../../../app/components/ui/Field/SelectField";
import "./AttendanceClassPicker.css";

/**
 * Seleção da turma do histórico de chamadas.
 * @param {{ classes: Array, selectedClassId: string, onSelect: (value: string) => void, disabled?: boolean }} props
 * @returns {JSX.Element}
 */
export default function AttendanceClassPicker({
  classes,
  selectedClassId,
  onSelect,
  disabled = false,
}) {
  const options = classes.map((classItem) => ({
    value: String(classItem.id),
    label: `${classItem.name} (${classItem.code})`,
  }));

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
    </section>
  );
}
