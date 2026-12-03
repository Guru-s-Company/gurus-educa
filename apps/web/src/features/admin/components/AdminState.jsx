import { AlertCircle, LoaderCircle, Inbox } from "lucide-react";

/**
 * Estados de carregamento, erro e ausência de resultados do dashboard.
 */
export default function AdminState({ status, error, isEmpty, emptyMessage, onRetry }) {
  if (status === "loading") {
    return (
      <div className="admin-state" role="status">
        <LoaderCircle className="admin-spinner" size={30} aria-hidden="true" />
        <strong>Carregando informações</strong>
        <span>Estamos consultando a API da plataforma.</span>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="admin-state admin-state--error" role="alert">
        <AlertCircle size={30} aria-hidden="true" />
        <strong>Não foi possível carregar os dados</strong>
        <span>{error?.message || "Ocorreu um erro ao consultar a API."}</span>
        {onRetry ? (
          <button type="button" className="admin-button" onClick={onRetry}>
            Tentar novamente
          </button>
        ) : null}
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="admin-state" role="status">
        <Inbox size={30} aria-hidden="true" />
        <strong>Nenhum resultado encontrado</strong>
        <span>{emptyMessage || "Ajuste os filtros para ampliar a busca."}</span>
      </div>
    );
  }

  return null;
}
