import DashboardCard from "../../../app/components/ui/DashboardCard/DashboardCard";
import { ProgressBar, ProgressRing } from "../../../app/components/ui/Progress/Progress";
import "./SideWidgets.css";

export default function ProgressSummaryCard({ data, status, error, onRetry }) {
  const safeData = data ?? { overall: 0, subjects: [] };
  return (
    <DashboardCard title="Seu progresso" count={safeData.subjects.length} to="/conquistas" data={status === "success" ? safeData.subjects : []} status={status} error={error} onRetry={onRetry} titleId="home-progress-title" className="side-card">
      <div className="progress-summary">
        <div className="progress-summary__ring"><ProgressRing value={safeData.overall} label="Média geral" /><span>Média geral</span></div>
        <ul className="progress-summary__subjects">
          {safeData.subjects.map((subject) => (
            <li key={subject.id}><div><strong>{subject.name}</strong><span>{subject.progress}%</span></div><ProgressBar value={subject.progress} label={`Progresso em ${subject.name}`} /></li>
          ))}
        </ul>
      </div>
    </DashboardCard>
  );
}
