import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { useAuth } from "../../../app/providers/AuthContext";
import Avatar from "../../../app/components/ui/Avatar/Avatar";
import { adminService } from "../services/adminService";
import { useAdminResource } from "../hooks/useAdminResource";
import AdminState from "../components/AdminState";
import AdminPagination from "../components/AdminPagination";

const ROLE_LABELS = {
  STUDENT: "Estudante",
  TEACHER: "Professor",
  ADMIN: "Administrador",
  SUPER_ADMIN: "Administrador global",
};

const ROLE_OPTIONS = [
  { value: "", label: "Todos os tipos" },
  { value: "STUDENT", label: "Estudante" },
  { value: "TEACHER", label: "Professor" },
  { value: "ADMIN", label: "Administrador" },
  { value: "SUPER_ADMIN", label: "Administrador global" },
];

const SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Cadastro (mais recentes)" },
  { value: "createdAt:asc", label: "Cadastro (mais antigos)" },
  { value: "name:asc", label: "Nome (A–Z)" },
  { value: "name:desc", label: "Nome (Z–A)" },
  { value: "email:asc", label: "E-mail (A–Z)" },
];

function formatDate(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

export default function AdminUsersPage() {
  const { accessToken } = useAuth();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [role, setRole] = useState("");
  const [isActive, setIsActive] = useState("");
  const [sort, setSort] = useState("createdAt:desc");
  const [page, setPage] = useState(1);

  // Espera o usuário parar de digitar antes de consultar a API.
  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);

    return () => clearTimeout(timeout);
  }, [search]);

  const load = useCallback(
    ({ signal }) =>
      adminService.listUsers(accessToken, {
        page,
        limit: 20,
        search: debouncedSearch || undefined,
        role: role || undefined,
        isActive: isActive || undefined,
        sortBy: sort.split(":")[0],
        sortOrder: sort.split(":")[1],
        signal,
      }),
    [accessToken, page, debouncedSearch, role, isActive, sort],
  );

  const { data, status, error, reload } = useAdminResource(load, [
    accessToken,
    page,
    debouncedSearch,
    role,
    isActive,
    sort,
  ]);

  const users = data?.data ?? [];

  return (
    <>
      <header className="admin-page__header">
        <div>
          <span className="admin-page__eyebrow">ADMINISTRAÇÃO</span>
          <h1>Usuários</h1>
          <p>Todas as contas cadastradas na plataforma.</p>
        </div>
      </header>

      <div className="admin-toolbar">
        <div className="admin-toolbar__field admin-toolbar__search">
          <label htmlFor="admin-users-search">Pesquisar</label>
          <input
            id="admin-users-search"
            type="search"
            placeholder="Nome ou e-mail"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="admin-toolbar__field">
          <label htmlFor="admin-users-role">Tipo</label>
          <select
            id="admin-users-role"
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setPage(1);
            }}
          >
            {ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="admin-toolbar__field">
          <label htmlFor="admin-users-status">Situação</label>
          <select
            id="admin-users-status"
            value={isActive}
            onChange={(event) => {
              setIsActive(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Todas</option>
            <option value="true">Ativos</option>
            <option value="false">Desativados</option>
          </select>
        </div>

        <div className="admin-toolbar__field">
          <label htmlFor="admin-users-sort">Ordenar por</label>
          <select
            id="admin-users-sort"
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
      ) : users.length === 0 ? (
        <AdminState
          status="ready"
          isEmpty
          emptyMessage="Nenhum usuário encontrado com os filtros aplicados."
        />
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Usuário</th>
                  <th>E-mail</th>
                  <th>Tipo</th>
                  <th>Cadastro</th>
                  <th>Comunidades</th>
                  <th>Situação</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="admin-table__user">
                        <Avatar name={user.name} imageUrl={user.avatar} size="sm" />
                        <span>
                          <strong>{user.name}</strong>
                          <small>#{user.id}</small>
                        </span>
                      </div>
                    </td>
                    <td>{user.email}</td>
                    <td>{user.roles.map((item) => ROLE_LABELS[item] || item).join(", ")}</td>
                    <td>{formatDate(user.createdAt)}</td>
                    <td>{user._count?.organizationMemberships ?? 0}</td>
                    <td>
                      <span
                        className={`admin-badge admin-badge--${user.isActive ? "active" : "inactive"}`}
                      >
                        {user.isActive ? "Ativo" : "Desativado"}
                      </span>
                      {user.isMasterAdmin ? (
                        <span className="admin-badge admin-badge--master">Conta Mestra</span>
                      ) : null}
                    </td>
                    <td>
                      <Link
                        className="admin-button admin-button--small"
                        to={`/admin/users/${user.id}`}
                      >
                        <Search size={14} aria-hidden="true" />
                        Detalhes
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <AdminPagination pagination={data?.pagination} onPageChange={setPage} />
        </>
      )}
    </>
  );
}
