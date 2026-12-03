import { useCallback, useState } from "react";
import {
  Activity,
  PhoneCall,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  UsersRound,
} from "lucide-react";
import { useAuth } from "../../../app/providers/AuthContext";
import { adminService } from "../services/adminService";
import { useAdminResource } from "../hooks/useAdminResource";
import AdminStatCard, { AdminStatCardSkeleton } from "../components/AdminStatCard";
import AdminState from "../components/AdminState";

const PERIODS = [
  { value: "7d", label: "Últimos 7 dias" },
  { value: "30d", label: "Últimos 30 dias" },
  { value: "90d", label: "Últimos 90 dias" },
  { value: "all", label: "Todo o período" },
];

export default function AdminDashboardPage() {
  const { accessToken } = useAuth();
  const [period, setPeriod] = useState("30d");

  const load = useCallback(
    ({ signal }) => adminService.getStats(accessToken, { period, signal }),
    [accessToken, period],
  );

  const { data, status, error, reload } = useAdminResource(load, [accessToken, period]);

  const users = data?.users;
  const organizations = data?.organizations;
  const activity = data?.activity;

  return (
    <>
      <header className="admin-page__header">
        <div>
          <span className="admin-page__eyebrow">ADMINISTRAÇÃO</span>
          <h1>Visão geral</h1>
          <p>Indicadores gerais da plataforma Guru&apos;s Educa.</p>
        </div>

        <div className="admin-toolbar__field">
          <label htmlFor="admin-period">Período</label>
          <select
            id="admin-period"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
          >
            {PERIODS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </header>

      {status === "error" ? (
        <AdminState status="error" error={error} onRetry={reload} />
      ) : status === "loading" ? (
        <div className="admin-stats">
          {Array.from({ length: 8 }, (_, index) => (
            <AdminStatCardSkeleton key={index} />
          ))}
        </div>
      ) : (
        <>
          <section className="admin-stats" aria-label="Indicadores de usuários">
            <AdminStatCard
              icon={Users}
              label="Usuários cadastrados"
              value={users?.total ?? 0}
              hint={`${users?.newInPeriod ?? 0} novos no período`}
            />
            <AdminStatCard
              icon={UserCheck}
              label="Usuários ativos"
              value={users?.active ?? 0}
              tone="success"
            />
            <AdminStatCard
              icon={UserX}
              label="Usuários desativados"
              value={users?.inactive ?? 0}
              tone="danger"
            />
            <AdminStatCard
              icon={Activity}
              label="Mensagens públicas"
              value={activity?.messagesInPeriod ?? 0}
              hint="Enviadas nas Comunidades"
            />
          </section>

          <section className="admin-stats" aria-label="Indicadores de comunidades">
            <AdminStatCard
              icon={UsersRound}
              label="Comunidades"
              value={organizations?.total ?? 0}
              hint={`${organizations?.newInPeriod ?? 0} novas no período`}
            />
            <AdminStatCard
              icon={ShieldCheck}
              label="Comunidades ativas"
              value={organizations?.active ?? 0}
              tone="success"
            />
            <AdminStatCard
              icon={UsersRound}
              label="Comunidades desativadas"
              value={organizations?.inactive ?? 0}
              tone="danger"
            />
            <AdminStatCard
              icon={PhoneCall}
              label="Chamadas comunitárias"
              value={activity?.callsInPeriod ?? 0}
              hint="Realizadas nas Comunidades"
            />
          </section>

          <section className="admin-card">
            <h2 style={{ marginTop: 0 }}>Distribuição por tipo de conta</h2>
            <div className="admin-metrics">
              {Object.entries(users?.byRole ?? {}).map(([role, count]) => (
                <div className="admin-metric" key={role}>
                  <span>{role}</span>
                  <strong>{count}</strong>
                </div>
              ))}
              {!Object.keys(users?.byRole ?? {}).length ? (
                <span className="admin-notice">Nenhuma conta cadastrada.</span>
              ) : null}
            </div>
          </section>
        </>
      )}
    </>
  );
}
