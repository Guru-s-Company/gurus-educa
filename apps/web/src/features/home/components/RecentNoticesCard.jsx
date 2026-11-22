import DashboardCard from "../../../app/components/ui/DashboardCard/DashboardCard";
import { formatRelativeTime } from "../../../lib/formatRelativeTime";
import "./DashboardWidgets.css";

export default function RecentNoticesCard({ data = [], status, error, onRetry }) {
  return (
    <DashboardCard title="Avisos recentes" count={data.length} to="/conquistas" data={data} status={status} error={error} onRetry={onRetry} titleId="home-notices-title">
      <ul className="dashboard-list">
        {data.slice(0, 3).map((notice) => (
          <li className="dashboard-list__item" key={notice.id}>
            <span className="dashboard-list__dot dashboard-list__dot--purple" aria-hidden="true" />
            <span className="dashboard-list__main"><strong>{notice.title}</strong><small>{notice.content}</small></span>
            <time>{formatRelativeTime(notice.createdAt)}</time>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}
