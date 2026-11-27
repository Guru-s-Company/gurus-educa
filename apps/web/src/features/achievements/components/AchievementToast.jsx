import { useEffect } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import "./AchievementToast.css";

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
};

/**
 * @typedef {Object} AchievementToastProps
 * @property {string} message
 * @property {"success"|"error"|"info"} [tone="info"]
 * @property {number} [duration=4000] - Tempo em ms até o aviso se fechar sozinho.
 * @property {() => void} onClose
 */

/**
 * Aviso reutilizável da feature Conquistas (desbloqueio, vitrine, erros).
 * @param {AchievementToastProps} props
 * @returns {JSX.Element}
 */
export default function AchievementToast({
  message,
  tone = "info",
  duration = 4000,
  onClose,
}) {
  useEffect(() => {
    if (!duration) {
      return undefined;
    }

    const timer = setTimeout(onClose, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  const Icon = ICONS[tone] ?? Info;

  return createPortal(
    <div className="achievement-toast" role="status" aria-live="polite">
      <span className={`achievement-toast__icon achievement-toast__icon--${tone}`}>
        <Icon size={20} aria-hidden="true" />
      </span>
      <p className="achievement-toast__message">{message}</p>
      <button
        type="button"
        className="achievement-toast__close"
        aria-label="Fechar aviso"
        onClick={onClose}
      >
        <X size={17} aria-hidden="true" />
      </button>
    </div>,
    document.body,
  );
}
