import { useEffect } from "react";

/**
 * Confirmação explícita para operações destrutivas.
 */
export default function AdminConfirmModal({
  title,
  description,
  confirmLabel = "Confirmar",
  isBusy = false,
  onConfirm,
  onClose,
}) {
  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape" && !isBusy) onClose();
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isBusy, onClose]);

  return (
    <div className="admin-modal__backdrop" onMouseDown={(event) => event.target === event.currentTarget && !isBusy && onClose()}>
      <section
        className="admin-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-modal-title"
      >
        <h2 id="admin-modal-title">{title}</h2>
        <p>{description}</p>

        <div className="admin-modal__actions">
          <button type="button" className="admin-button" onClick={onClose} disabled={isBusy}>
            Cancelar
          </button>
          <button
            type="button"
            className="admin-button admin-button--danger"
            onClick={onConfirm}
            disabled={isBusy}
          >
            {isBusy ? "Processando..." : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
