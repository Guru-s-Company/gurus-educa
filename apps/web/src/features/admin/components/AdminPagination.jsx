/**
 * Paginação das listagens administrativas.
 */
export default function AdminPagination({ pagination, onPageChange }) {
  if (!pagination) return null;

  const { page, total, totalPages } = pagination;

  return (
    <div className="admin-pagination">
      <span>
        {total} registro{total === 1 ? "" : "s"} · página {page} de {totalPages || 1}
      </span>

      <div className="admin-modal__actions">
        <button
          type="button"
          className="admin-button admin-button--small"
          onClick={() => onPageChange(page - 1)}
          disabled={!pagination.hasPrev}
        >
          Anterior
        </button>
        <button
          type="button"
          className="admin-button admin-button--small"
          onClick={() => onPageChange(page + 1)}
          disabled={!pagination.hasNext}
        >
          Próxima
        </button>
      </div>
    </div>
  );
}
