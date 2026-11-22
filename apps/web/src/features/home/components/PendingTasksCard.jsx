import DashboardCard from "../../../app/components/ui/DashboardCard/DashboardCard";
import { formatDateShort } from "../../lessons/utils/lessonDate";
import "./DashboardWidgets.css";

export default function PendingTasksCard({ data = [], status, error, onRetry }) {
  return (
    <DashboardCard title="Tarefas pendentes" count={data.length} to="/conquistas" data={data} status={status} error={error} onRetry={onRetry} titleId="home-tasks-title">
      <ul className="dashboard-list">
        {data.slice(0, 3).map((task) => (
          <li className="dashboard-list__item" key={task.id}>
            <span className="dashboard-list__dot dashboard-list__dot--warning" aria-hidden="true" />
            <span className="dashboard-list__main"><strong>{task.title}</strong><small>{task.subject || "Atividade"} · até {formatDateShort(task.dueAt) || "sem prazo"}</small></span>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}
