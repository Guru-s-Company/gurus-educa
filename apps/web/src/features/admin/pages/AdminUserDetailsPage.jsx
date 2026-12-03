import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Ban, PhoneCall, RotateCcw, Trash2 } from "lucide-react";
import { useAuth } from "../../../app/providers/AuthContext";
import Avatar from "../../../app/components/ui/Avatar/Avatar";
import { adminService } from "../services/adminService";
import { useAdminResource } from "../hooks/useAdminResource";
import AdminState from "../components/AdminState";
import AdminPagination from "../components/AdminPagination";
import AdminConfirmModal from "../components/AdminConfirmModal";

const ROLE_LABELS = {
  STUDENT: "Estudante",
  TEACHER: "Professor",
  ADMIN: "Administrador",
  SUPER_ADMIN: "Administrador global",
};

const ROLE_OPTIONS = [
  { value: "STUDENT", label: "Estudante" },
  { value: "TEACHER", label: "Professor" },
  { value: "ADMIN", label: "Administrador" },
  { value: "SUPER_ADMIN", label: "Administrador global" },
];

const PERIODS = [
  { value: "7d", label: "Últimos 7 dias" },
  { value: "30d", label: "Últimos 30 dias" },
  { value: "90d", label: "Últimos 90 dias" },
  { value: "all", label: "Todo o período" },
];

const TABS = [
  { id: "overview", label: "01. Visão Geral" },
  { id: "messages", label: "02. Mensagens" },
  { id: "calls", label: "03. Chamadas" },
];

function formatDateTime(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatDuration(seconds) {
  if (seconds === null || seconds === undefined) return "—";

  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;

  return `${minutes}min ${String(rest).padStart(2, "0")}s`;
}

export default function AdminUserDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { accessToken, user: currentUser } = useAuth();

  const [tab, setTab] = useState("overview");
  const [period, setPeriod] = useState("all");
  const [historyPage, setHistoryPage] = useState(1);
  const [confirmAction, setConfirmAction] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [rolesDraft, setRolesDraft] = useState(null);

  const loadUser = useCallback(
    ({ signal }) => adminService.getUser(accessToken, id, { signal }),
    [accessToken, id],
  );

  const {
    data: user,
    status,
    error,
    reload,
  } = useAdminResource(loadUser, [accessToken, id]);

  const loadMessages = useCallback(
    ({ signal }) =>
      adminService.listCommunityMessages(accessToken, id, {
        page: historyPage,
        limit: 20,
        period,
        signal,
      }),
    [accessToken, id, historyPage, period],
  );

  const loadCalls = useCallback(
    ({ signal }) =>
      adminService.listCommunityCalls(accessToken, id, {
        page: historyPage,
        limit: 20,
        period,
        signal,
      }),
    [accessToken, id, historyPage, period],
  );

  const messages = useAdminResource(loadMessages, [accessToken, id, historyPage, period]);
  const calls = useAdminResource(loadCalls, [accessToken, id, historyPage, period]);

  const isMaster = Boolean(user?.isMasterAdmin);
  const selectedRoles = rolesDraft ?? user?.roles ?? [];

  async function runAction(action) {
    setIsBusy(true);
    setFeedback(null);

    try {
      if (action === "activate") {
        await adminService.setUserActive(accessToken, id, true);
        setFeedback({ type: "success", message: "Conta reativada." });
      } else if (action === "deactivate") {
        await adminService.setUserActive(accessToken, id, false);
        setFeedback({ type: "success", message: "Conta desativada e sessões revogadas." });
      } else if (action === "delete") {
        await adminService.deleteUser(accessToken, id);
        navigate("/admin/users", { replace: true });
        return;
      } else if (action === "roles") {
        await adminService.updateUserRoles(accessToken, id, selectedRoles);
        setRolesDraft(null);
        setFeedback({ type: "success", message: "Permissões atualizadas." });
      }

      reload();
    } catch (requestError) {
      setFeedback({ type: "danger", message: requestError?.message || "Não foi possível concluir a operação." });
    } finally {
      setIsBusy(false);
      setConfirmAction(null);
    }
  }

  if (status === "error") {
    return <AdminState status="error" error={error} onRetry={reload} />;
  }

  if (status === "loading" || !user) {
    return <AdminState status="loading" />;
  }

  return (
    <>
      <header className="admin-detail__header">
        <Avatar name={user.name} imageUrl={user.avatar} size="lg" />

        <div>
          <h1>{user.name}</h1>
          <p>
            {user.email} · {user.roles.map((role) => ROLE_LABELS[role] || role).join(", ")}
          </p>
        </div>

        <div className="admin-detail__actions">
          {isMaster ? (
            <span className="admin-badge admin-badge--master">Conta Mestra protegida</span>
          ) : (
            <>
              {user.isActive ? (
                <button
                  type="button"
                  className="admin-button"
                  disabled={isBusy}
                  onClick={() => setConfirmAction("deactivate")}
                >
                  <Ban size={16} aria-hidden="true" />
                  Desativar
                </button>
              ) : (
                <button
                  type="button"
                  className="admin-button"
                  disabled={isBusy}
                  onClick={() => void runAction("activate")}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  Reativar
                </button>
              )}

              <button
                type="button"
                className="admin-button admin-button--danger"
                disabled={isBusy}
                onClick={() => setConfirmAction("delete")}
              >
                <Trash2 size={16} aria-hidden="true" />
                Excluir
              </button>
            </>
          )}
        </div>
      </header>

      {feedback ? (
        <p className={`admin-notice admin-notice--${feedback.type === "danger" ? "danger" : "success"}`}>
          {feedback.message}
        </p>
      ) : null}

      <nav className="admin-tabs" aria-label="Seções do usuário">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`admin-tab${tab === item.id ? " is-active" : ""}`}
            onClick={() => {
              setTab(item.id);
              setHistoryPage(1);
            }}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === "overview" && (
        <>
          <div className="admin-metrics">
            <div className="admin-metric">
              <span>Mensagens públicas</span>
              <strong>{user.communityActivity?.messageCount ?? 0}</strong>
            </div>
            <div className="admin-metric">
              <span>Chamadas comunitárias</span>
              <strong>{user.communityActivity?.callCount ?? 0}</strong>
            </div>
            <div className="admin-metric">
              <span>Última atividade pública</span>
              <strong>{formatDateTime(user.communityActivity?.lastPublicActivityAt)}</strong>
            </div>
            <div className="admin-metric">
              <span>Cadastro</span>
              <strong>{formatDateTime(user.createdAt)}</strong>
            </div>
          </div>

          <section className="admin-card" style={{ marginBottom: "1rem" }}>
            <h2 style={{ marginTop: 0 }}>Comunidades</h2>
            {user.organizationMemberships?.length ? (
              <ul className="admin-list">
                {user.organizationMemberships.map((membership) => (
                  <li className="admin-list__item" key={membership.id}>
                    <header>
                      <strong>{membership.organizationName}</strong>
                      <span>{membership.roleName} · desde {formatDateTime(membership.joinedAt)}</span>
                    </header>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="admin-notice">Este usuário não participa de nenhuma Comunidade.</p>
            )}
          </section>

          {currentUser?.isMasterAdmin && !isMaster ? (
            <section className="admin-card">
              <h2 style={{ marginTop: 0 }}>Permissões da conta</h2>
              <p style={{ color: "var(--color-texto-secundario)" }}>
                Somente a Conta Mestra concede acesso administrativo a terceiros.
              </p>

              <div className="admin-toolbar">
                {ROLE_OPTIONS.map((option) => (
                  <label className="admin-toolbar__field" key={option.value}>
                    <span style={{ fontWeight: 700 }}>{option.label}</span>
                    <input
                      type="checkbox"
                      checked={selectedRoles.includes(option.value)}
                      onChange={(event) =>
                        setRolesDraft(
                          event.target.checked
                            ? [...selectedRoles, option.value]
                            : selectedRoles.filter((role) => role !== option.value),
                        )
                      }
                    />
                  </label>
                ))}
              </div>

              <button
                type="button"
                className="admin-button admin-button--primary"
                disabled={isBusy || !rolesDraft || rolesDraft.length === 0}
                onClick={() => void runAction("roles")}
              >
                Salvar permissões
              </button>
            </section>
          ) : null}
        </>
      )}

      {tab === "messages" && (
        <section>
          <div className="admin-toolbar">
            <div className="admin-toolbar__field">
              <label htmlFor="admin-messages-period">Período</label>
              <select
                id="admin-messages-period"
                value={period}
                onChange={(event) => {
                  setPeriod(event.target.value);
                  setHistoryPage(1);
                }}
              >
                {PERIODS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {messages.status === "error" ? (
            <AdminState status="error" error={messages.error} onRetry={messages.reload} />
          ) : messages.status === "loading" ? (
            <AdminState status="loading" />
          ) : messages.data?.data?.length ? (
            <>
              <ul className="admin-list">
                {messages.data.data.map((message) => (
                  <li className="admin-list__item" key={message.id}>
                    <header>
                      <strong>
                        {message.channel?.organizationName} · {message.channel?.name}
                      </strong>
                      <span>{formatDateTime(message.createdAt)}</span>
                    </header>
                    <p>{message.content}</p>
                  </li>
                ))}
              </ul>
              <AdminPagination pagination={messages.data.pagination} onPageChange={setHistoryPage} />
            </>
          ) : (
            <AdminState
              status="ready"
              isEmpty
              emptyMessage="Nenhuma mensagem pública encontrada neste período."
            />
          )}
        </section>
      )}

      {tab === "calls" && (
        <section>
          <div className="admin-toolbar">
            <div className="admin-toolbar__field">
              <label htmlFor="admin-calls-period">Período</label>
              <select
                id="admin-calls-period"
                value={period}
                onChange={(event) => {
                  setPeriod(event.target.value);
                  setHistoryPage(1);
                }}
              >
                {PERIODS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {calls.status === "error" ? (
            <AdminState status="error" error={calls.error} onRetry={calls.reload} />
          ) : calls.status === "loading" ? (
            <AdminState status="loading" />
          ) : calls.data?.data?.length ? (
            <>
              <ul className="admin-list">
                {calls.data.data.map((call) => (
                  <li className="admin-list__item" key={call.id}>
                    <header>
                      <strong>
                        {call.title} · {call.organization?.name}
                        {call.channel ? ` · ${call.channel.name}` : ""}
                      </strong>
                      <span>{formatDateTime(call.startedAt)}</span>
                    </header>
                    <p>
                      <PhoneCall size={14} aria-hidden="true" /> {call.callType} · {call.status} ·
                      duração {formatDuration(call.durationSeconds)} · participantes{" "}
                      {call.participants?.length ?? 0}
                      {call.recordingUrl ? " · gravação disponível" : ""}
                    </p>
                    {call.participants?.length ? (
                      <small style={{ color: "var(--color-texto-secundario)" }}>
                        {call.participants.map((participant) => participant.name).join(", ")}
                      </small>
                    ) : null}
                  </li>
                ))}
              </ul>
              <AdminPagination pagination={calls.data.pagination} onPageChange={setHistoryPage} />
            </>
          ) : (
            <AdminState
              status="ready"
              isEmpty
              emptyMessage="Nenhuma chamada comunitária encontrada neste período."
            />
          )}
        </section>
      )}

      <p style={{ marginTop: "1.5rem" }}>
        <Link className="admin-button admin-button--ghost" to="/admin/users">
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar para usuários
        </Link>
      </p>

      {confirmAction === "deactivate" ? (
        <AdminConfirmModal
          title="Desativar conta"
          description={`A conta de ${user.name} será desativada e todas as sessões ativas serão revogadas. O histórico é preservado.`}
          confirmLabel="Desativar conta"
          isBusy={isBusy}
          onConfirm={() => void runAction("deactivate")}
          onClose={() => setConfirmAction(null)}
        />
      ) : null}

      {confirmAction === "delete" ? (
        <AdminConfirmModal
          title="Excluir conta"
          description={`A conta de ${user.name} será removida de forma controlada: os dados pessoais são anonimizados e as sessões revogadas, mas as mensagens e o histórico da plataforma são preservados. Esta ação não pode ser desfeita.`}
          confirmLabel="Excluir definitivamente"
          isBusy={isBusy}
          onConfirm={() => void runAction("delete")}
          onClose={() => setConfirmAction(null)}
        />
      ) : null}
    </>
  );
}
