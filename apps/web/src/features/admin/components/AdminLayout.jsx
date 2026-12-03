import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, MessagesSquare, Users } from "lucide-react";
import { useAuth } from "../../../app/providers/AuthContext";
import "../styles/admin.css";

const NAV_ITEMS = [
  { to: "/admin", label: "Visão Geral", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "Usuários", icon: Users, end: false },
  { to: "/admin/communities", label: "Comunidades", icon: MessagesSquare, end: false },
];

/**
 * Estrutura do Dashboard Administrativo: navegação lateral própria +
 * área de conteúdo. Reutiliza a sessão existente do Guru's Educa.
 */
export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
    } catch {
      // A sessão local é encerrada mesmo se a requisição falhar.
    } finally {
      navigate("/login", { replace: true });
    }
  }

  return (
    <div className="admin-shell">
      <nav className="admin-shell__nav" aria-label="Navegação administrativa">
        <div className="admin-shell__brand">
          <span>GURU&apos;S COMPANY</span>
          <strong>Administração</strong>
        </div>

        <div className="admin-shell__group">
          <span>ADMINISTRAÇÃO</span>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `admin-shell__link${isActive ? " is-active" : ""}`}
              >
                <Icon size={18} aria-hidden="true" />
                {item.label}
              </NavLink>
            );
          })}
        </div>

        <div className="admin-shell__group">
          <span>SYSTEM</span>
          <div className="admin-shell__account">
            <strong>{user?.name || "Conta administrativa"}</strong>
            <span>{user?.email}</span>
            <span>
              {user?.isMasterAdmin
                ? "Conta Mestra — acesso global"
                : "Operador administrativo delegado"}
            </span>
          </div>
          <button
            type="button"
            className="admin-shell__link admin-shell__link--button"
            onClick={handleLogout}
          >
            <LogOut size={18} aria-hidden="true" />
            Sair
          </button>
        </div>
      </nav>

      <main className="admin-shell__main">
        <Outlet />
      </main>
    </div>
  );
}
