import { AlertCircle, LoaderCircle, SearchX } from "lucide-react";
import ActionButton from "../../../app/components/ui/Button/ActionButton";
import "./AchievementState.css";

/**
 * @typedef {Object} AchievementStateProps
 * @property {"loading"|"error"|"empty"|"search"} status
 * @property {Error|null} [error]
 * @property {() => void} [onRetry]
 * @property {string} [title]
 * @property {string} [description]
 */

/**
 * Estados da página Conquistas: carregamento, erro e vazio.
 * @param {AchievementStateProps} props
 * @returns {JSX.Element}
 */
export default function AchievementState({
  status,
  error,
  onRetry,
  title,
  description,
}) {
  if (status === "loading") {
    return (
      <section className="achievement-state" role="status" aria-busy="true">
        <LoaderCircle className="achievement-state__spinner" size={34} aria-hidden="true" />
        <strong>Carregando suas conquistas</strong>
        <span>Estamos buscando suas medalhas e seu progresso.</span>
        <div className="achievement-state__skeleton" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
      </section>
    );
  }

  if (status === "error") {
    return (
      <section className="achievement-state achievement-state--error" role="alert">
        <AlertCircle size={34} aria-hidden="true" />
        <strong>Não foi possível carregar suas conquistas</strong>
        <span>
          {error?.message || "Ocorreu um erro ao consultar suas conquistas."}
        </span>
        {onRetry && (
          <ActionButton
            type="button"
            className="achievement-state__action fill"
            onClick={onRetry}
          >
            Tentar novamente
          </ActionButton>
        )}
      </section>
    );
  }

  if (status === "empty") {
    return (
      <section className="achievement-state" role="status">
        <SearchX size={34} aria-hidden="true" />
        <strong>{title || "Nenhuma conquista por aqui"}</strong>
        <span>
          {description || "Quando você avançar nos estudos, elas aparecerão nesta página."}
        </span>
        {onRetry && (
          <ActionButton
            type="button"
            className="achievement-state__action outline"
            onClick={onRetry}
          >
            Limpar filtros
          </ActionButton>
        )}
      </section>
    );
  }

  return null;
}
