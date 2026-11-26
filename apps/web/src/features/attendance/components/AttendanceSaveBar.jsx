import { AlertCircle, CheckCircle2, LoaderCircle, Save } from "lucide-react";
import "./AttendanceSaveBar.css";

/**
 * Barra de ações fixa da chamada.
 * @param {{ classified: number, pending: number, hasChanges: boolean, saving: boolean, error: Error|null, notice: { type: string, message: string }|null, onSave: () => void, disabled?: boolean }} props
 * @returns {JSX.Element}
 */
export default function AttendanceSaveBar({
  classified,
  pending,
  hasChanges,
  saving,
  error,
  notice,
  onSave,
  disabled = false,
}) {
  return (
    <footer className="attendance-save-bar" aria-label="Ações da chamada">
      <div className="attendance-save-bar__summary" aria-live="polite">
        <span>
          <CheckCircle2 size={16} aria-hidden="true" />
          {classified} classificados
        </span>
        <span className={pending > 0 ? "attendance-save-bar__pending" : ""}>
          {pending} pendentes
        </span>
        {hasChanges && <span className="attendance-save-bar__dirty">alterações não salvas</span>}
      </div>

      <div className="attendance-save-bar__actions">
        {notice && (
          <p
            className={`attendance-save-bar__notice attendance-save-bar__notice--${notice.type}`}
            role={notice.type === "error" ? "alert" : "status"}
          >
            {notice.type === "success" && <CheckCircle2 size={16} aria-hidden="true" />}
            {notice.type === "error" && <AlertCircle size={16} aria-hidden="true" />}
            {notice.message}
          </p>
        )}

        {error && !notice && (
          <p className="attendance-save-bar__notice attendance-save-bar__notice--error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            {error.message || "Não foi possível salvar a chamada."}
          </p>
        )}

        <button
          type="button"
          className="attendance-save-bar__save"
          onClick={onSave}
          disabled={disabled || saving || !hasChanges}
          aria-disabled={disabled || saving || !hasChanges}
        >
          {saving ? (
            <LoaderCircle className="attendance-save-bar__spinner" size={18} aria-hidden="true" />
          ) : (
            <Save size={18} aria-hidden="true" />
          )}
          {saving ? "Salvando..." : "Salvar chamada"}
        </button>
      </div>
    </footer>
  );
}