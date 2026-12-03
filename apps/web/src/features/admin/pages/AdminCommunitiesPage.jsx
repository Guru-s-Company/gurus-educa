import { useCallback, useEffect, useState } from "react";
import { Ban, RotateCcw, Trash2 } from "lucide-react";
import { useAuth } from "../../../app/providers/AuthContext";
import { adminService } from "../services/adminService";
import { useAdminResource } from "../hooks/useAdminResource";
import AdminState from "../components/AdminState";
import AdminPagination from "../components/AdminPagination";
import AdminConfirmModal from "../components/AdminConfirmModal";

const VISIBILITY_LABELS = {
  PUBLIC: "Pública",
  PRIVATE: "Privada",
};

const SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Criação (mais recentes)" },
  { value: "createdAt:asc", label: "Criação (mais antigas)" },
  { value: "name:asc", label: "Nome (A–Z)" },
  { value: "name:desc", label: "Nome (Z–A)" },
];

function formatDate(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

export default function AdminCommunitiesPage() {
  const { accessToken } = useAuth();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [visibility, setVisibility] = useState("");
  const [isActive, setIsActive] = useState("");
  const [sort, setSort] = useState("createdAt:desc");
  const [page, setPage] = useState(1);
  const [confirmAction, setConfirmAction] = useState(null);
  const [target, setTarget] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);

    return () => clearTimeout(timeout);
  }, [search]);

  const load = useCallback(
    ({ signal }) =>
      adminService.listCommunities(accessToken, {
        page,
        limit: 20,
        search: debouncedSearch || undefined,
        visibility: visibility || undefined,
        isActive: isActive || undefined,
        sortBy: sort.split(":")[0],
        sortOrder: sort.split(":")[1],
        signal,
      }),
    [accessToken, page, debouncedSearch, visibility, isActive, sort],
  );

  const { data, status, error, reload } = useAdminResource(load, [
    accessToken,
    page,
    debouncedSearch,
    visibility,
    isActive,
    sort,
  ]);

  const communities = data?.data ?? [];

  async function runAction(action) {
    setIsBusy(true);
    setFeedback(null);

    try {
      if (action === "activate") {
        await adminService.setCommunityActive(accessToken, target.id, true);
        setFeedback({ type: "success", message: `Comunidade "${target.name}" reativada.` });
      } else if (action === "deactivate") {
        await adminService.setCommunityActive(accessToken, target.id, false);
        setFeedback({
          type: "success",
          message: `Comunidade "${target.name}" desativada. Novas interações ficam bloqueadas.`,
        });
      } else if (action === "delete") {
        await adminService.deleteCommunity(accessToken, target.id);
        setFeedback({
          type: "success",
          message: `Comunidade "${target.name}" excluída de forma controlada. O histórico foi preservado.`,
        });
      }

      reload();
    } catch (requestError) {
      setFeedback({
        type: "danger",
        message: requestError?.message || "Não foi possível concluir a operação.",
      });
    } finally {
      setIsBusy(false);
      setConfirmAction(null);
    }
  }

  function openConfirm(action, community) {
    setTarget(community);
    setConfirmAction(action);
  }

  return (
    <>
      <header className="admin-page__header">
        <div>
          <span className="admin-page__eyebrow">ADMINISTRAÇÃO</span>
          <h1>Comunidades</h1>
          <p>Todas as Comunidades cadastradas na plataforma.</p>
        </div>
      </header>

      {feedback ? (
        <p className={`admin-notice admin-notice--${feedback.type === "danger" ? "danger" : "success"}`}>
          {feedback.message}
        </p>
      ) : null}

      <div className="admin-toolbar">
        <div className="admin-toolbar__field admin-toolbar__search">
          <label htmlFor="admin-communities-search">Pesquisar</label>
          <input
            id="admin-communities-search"
            type="search"
            placeholder="Nome da Comunidade"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="admin-toolbar__field">
          <label htmlFor="admin-communities-visibility">Visibilidade</label>
          <select
            id="admin-communities-visibility"
            value={visibility}
            onChange={(event) => {
              setVisibility(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Todas</option>
            <option value="PUBLIC">Públicas</option>
            <option value="PRIVATE">Privadas</option>
          </select>
        </div>

        <div className="admin-toolbar__field">
          <label htmlFor="admin-communities-status">Situação</label>
          <select
            id="admin-communities-status"
            value={isActive}
            onChange={(event) => {
              setIsActive(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Todas</option>
            <option value="true">Ativas</option>
            <option value="false">Desativadas</option>
          </select>
        </div>

        <div className="admin-toolbar__field">
          <label htmlFor="admin-communities-sort">Ordenar por</label>
          <select
            id="admin-communities-sort"
            value={sort}
            onChange={(event) => {
              setSort(event.target.value);
              setPage(1);
            }}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {status === "error" ? (
        <AdminState status="error" error={error} onRetry={reload} />
      ) : status === "loading" ? (
        <AdminState status="loading" />
      ) : communities.length === 0 ? (
        <AdminState
          status="ready"
          isEmpty
          emptyMessage="Nenhuma Comunidade encontrada com os filtros aplicados."
        />
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Comunidade</th>
                  <th>Proprietário</th>
                  <th>Visibilidade</th>
                  <th>Membros</th>
                  <th>Canais</th>
                  <th>Criação</th>
                  <th>Situação</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {communities.map((community) => (
                  <tr key={community.id}>
                    <td>
                      <strong>{community.name}</strong>
                      <br />
                      <small>#{community.id}</small>
                    </td>
                    <td>
                      {community.ownerName}
                      <br />
                      <small>{community.ownerEmail}</small>
                    </td>
                    <td>{VISIBILITY_LABELS[community.visibility] || community.visibility}</td>
                    <td>{community._count?.members ?? 0}</td>
                    <td>{community._count?.channels ?? 0}</td>
                    <td>{formatDate(community.createdAt)}</td>
                    <td>
                      <span
                        className={`admin-badge admin-badge--${community.deletedAt ? "inactive" : "active"}`}
                      >
                        {community.deletedAt ? "Desativada" : "Ativa"}
                      </span>
                    </td>
                    <td>
                      <div className="admin-modal__actions">
                        {community.deletedAt ? (
                          <button
                            type="button"
                            className="admin-button admin-button--small"
                            disabled={isBusy}
                            onClick={() => openConfirm("activate", community)}
                          >
                            <RotateCcw size={14} aria-hidden="true" />
                            Reativar
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="admin-button admin-button--small"
                            disabled={isBusy}
                            onClick={() => openConfirm("deactivate", community)}
                          >
                            <Ban size={14} aria-hidden="true" />
                            Desativar
                          </button>
                        )}

                        <button
                          type="button"
                          className="admin-button admin-button--small admin-button--danger"
                          disabled={isBusy}
                          onClick={() => openConfirm("delete", community)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <AdminPagination pagination={data?.pagination} onPageChange={setPage} />
        </>
      )}

      {confirmAction && target ? (
        <AdminConfirmModal
          title={
            confirmAction === "activate"
              ? "Reativar Comunidade"
              : confirmAction === "deactivate"
                ? "Desativar Comunidade"
                : "Excluir Comunidade"
          }
          description={
            confirmAction === "activate"
              ? `A Comunidade "${target.name}" voltará a aceitar acesso e novas interações. Os dados existentes são preservados.`
              : confirmAction === "deactivate"
                ? `A Comunidade "${target.name}" ficará indisponível: os membros perderão o acesso aos canais e as novas interações serão bloqueadas. Os registros são preservados.`
                : `A Comunidade "${target.name}" será excluída de forma controlada: o nome é anonimizado e os canais, mensagens e projetos são preservados para não quebrar o histórico.`
          }
          confirmLabel={
            confirmAction === "activate"
              ? "Reativar"
              : confirmAction === "deactivate"
                ? "Desativar Comunidade"
                : "Excluir definitivamente"
          }
          isBusy={isBusy}
          onConfirm={() => void runAction(confirmAction)}
          onClose={() => setConfirmAction(null)}
        />
      ) : null}
    </>
  );
}
