import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { CalendarCheck, Pin, PinOff, Sparkles, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ProgressBar } from "../../../app/components/ui/Progress/Progress";
import {
  ACHIEVEMENT_STATE,
  getCategoryLabel,
  getEstado,
  getPercentual,
  getProgressLabel,
  getRarityLabel,
  getTypeLabel,
  getUnlockDateLabel,
} from "../utils/achievementMapper";
import "./AchievementModal.css";

/**
 * @typedef {Object} AchievementModalProps
 * @property {import("../utils/achievementMapper").Achievement} achievement
 * @property {() => void} onClose
 * @property {(achievementId: string|number) => void} [onTogglePin]
 * @property {boolean} [vitrineCheia=false]
 */

/**
 * Modal de detalhe de uma conquista.
 * @param {AchievementModalProps} props
 * @returns {JSX.Element}
 */
export default function AchievementModal({
  achievement,
  onClose,
  onTogglePin,
  vitrineCheia = false,
}) {
  const dialogRef = useRef(null);
  const navigate = useNavigate();

  const estado = getEstado(achievement);
  const isSecreta = estado === ACHIEVEMENT_STATE.SECRETA;
  const isDesbloqueada = estado === ACHIEVEMENT_STATE.DESBLOQUEADA;
  const unlockDate = getUnlockDateLabel(achievement.desbloqueadaEm);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;

    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;

      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus();
      }
    };
  }, []);

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  function handleDialogKeyDown(event) {
    if (event.key !== "Tab") return;

    const focusable = dialogRef.current?.querySelectorAll(
      'button:not([disabled]), a:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );

    if (!focusable?.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function handleGoToSchedule() {
    onClose();
    navigate("/aulas");
  }

  const nome = isSecreta ? "???" : achievement.nome;
  const descricao = isSecreta
    ? "Esta conquista ainda não foi revelada. Continue estudando para descobrir."
    : achievement.descricao;

  const pinDisabled = !isDesbloqueada || (!achievement.fixada && vitrineCheia);

  return (
    createPortal(
      <div
        className="achievement-modal__backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <section
          ref={dialogRef}
          className="achievement-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="achievement-modal-title"
          tabIndex={-1}
          onKeyDown={handleDialogKeyDown}
        >
          <header className="achievement-modal__header">
            <div>
              <span className="achievement-modal__eyebrow">
                {isSecreta ? "Conquista secreta" : getRarityLabel(achievement.raridade)}
              </span>
              <h2 className="achievement-modal__title" id="achievement-modal-title">
                {nome}
              </h2>
            </div>
            <button
              className="achievement-modal__close"
              type="button"
              aria-label="Fechar detalhes da conquista"
              onClick={onClose}
            >
              <X size={21} aria-hidden="true" />
            </button>
          </header>

          <div className="achievement-modal__body">
            <p className="achievement-modal__description">{descricao}</p>

            <dl className="achievement-modal__facts">
              <div>
                <dt>Categoria</dt>
                <dd>{getCategoryLabel(achievement.categoria)}</dd>
              </div>
              <div>
                <dt>Tipo</dt>
                <dd>{getTypeLabel(achievement.tipo)}</dd>
              </div>
              <div>
                <dt>Raridade</dt>
                <dd>{getRarityLabel(achievement.raridade)}</dd>
              </div>
              <div>
                <dt>Recompensa</dt>
                <dd>{achievement.xp} XP</dd>
              </div>
              {isDesbloqueada && (
                <div>
                  <dt>Desbloqueada em</dt>
                  <dd>{unlockDate}</dd>
                </div>
              )}
            </dl>

            {!isSecreta && (
              <div className="achievement-modal__progress">
                <div className="achievement-modal__progress-head">
                  <span>Progresso</span>
                  <strong>{getProgressLabel(achievement)}</strong>
                </div>
                <ProgressBar
                  value={getPercentual(achievement)}
                  label={`Progresso de ${nome}`}
                />
              </div>
            )}

            {isSecreta && (
              <p className="achievement-modal__secret">
                <Sparkles size={17} aria-hidden="true" />
                Os detalhes desta conquista só aparecem depois do desbloqueio.
              </p>
            )}

            {onTogglePin && !isDesbloqueada && (
              <p className="achievement-modal__hint">
                <PinOff size={17} aria-hidden="true" />
                Desbloqueie a conquista para fixá-la na vitrine.
              </p>
            )}
          </div>

          <footer className="achievement-modal__footer">
            {onTogglePin && (
              <button
                type="button"
                className="achievement-modal__secondary-button"
                disabled={pinDisabled}
                aria-disabled={pinDisabled}
                onClick={() => onTogglePin(achievement.id)}
              >
                {achievement.fixada ? (
                  <>
                    <PinOff size={17} aria-hidden="true" />
                    Desafixar da vitrine
                  </>
                ) : (
                  <>
                    <Pin size={17} aria-hidden="true" />
                    Fixar na vitrine
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              className="achievement-modal__primary-button"
              onClick={handleGoToSchedule}
            >
              <CalendarCheck size={17} aria-hidden="true" />
              Ir para o cronograma
            </button>
          </footer>
        </section>
      </div>,
      document.body,
    )
  );
}
