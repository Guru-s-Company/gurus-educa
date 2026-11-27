import { AlertCircle, ClipboardList, LoaderCircle, SearchX } from "lucide-react";
import ActionButton from "../../../app/components/ui/Button/ActionButton";
import "./AttendanceState.css";

/**
 * @typedef {Object} AttendanceStateProps
 * @property {"loading"|"error"|"empty"|"search"} status
 * @property {Error|null} [error]
 * @property {() => void} [onRetry]
 * @property {string} [title]
 * @property {string} [description]
 * @property {string} [actionLabel]
 */

/**
 * Estados da feature Chamadas: carregamento, erro, vazio e sem resultados.
 * @param {AttendanceStateProps} props
 * @returns {JSX.Element}
 */
export default function AttendanceState({
  status,
  error,
  onRetry,
  title,
  description,
  actionLabel = "Tentar novamente",
}) {
  if (status === "loading") {
    return (
      <section className="attendance-state" role="status">
        <LoaderCircle className="attendance-state__spinner" size={34} aria-hidden="true" />
        <strong>Carregando as chamadas</strong>
        <span>Estamos buscando as turmas e os encontros.</span>
      </section>
    );
  }

  if (status === "error") {
    return (
      <section className="attendance-state attendance-state--error" role="alert">
        <AlertCircle size={34} aria-hidden="true" />
        <strong>Não foi possível carregar as chamadas</strong>
        <span>{error?.message || "Ocorreu um erro ao consultar os dados de frequência."}</span>
        {onRetry && (
          <ActionButton type="button" className="attendance-state__action fill" onClick={onRetry}>
            {actionLabel}
          </ActionButton>
        )}
      </section>
    );
  }

  if (status === "empty") {
    return (
      <section className="attendance-state" role="status">
        <ClipboardList size={34} aria-hidden="true" />
        <strong>{title || "Nenhuma chamada por aqui"}</strong>
        <span>
          {description || "Quando você tiver turmas com encontros, eles aparecerão nesta página."}
        </span>
      </section>
    );
  }

  return (
    <section className="attendance-state" role="status">
      <SearchX size={34} aria-hidden="true" />
      <strong>{title || "Nenhum encontro encontrado"}</strong>
      <span>
        {description || "Nenhum encontro corresponde aos filtros selecionados."}
      </span>
      {onRetry && (
        <ActionButton type="button" className="attendance-state__action fill" onClick={onRetry}>
          {actionLabel}
        </ActionButton>
      )}
    </section>
  );
}
