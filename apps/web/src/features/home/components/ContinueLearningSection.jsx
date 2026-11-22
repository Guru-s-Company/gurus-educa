import { Link } from "react-router-dom";
import DashboardCard from "../../../app/components/ui/DashboardCard/DashboardCard";
import { ProgressBar } from "../../../app/components/ui/Progress/Progress";
import "./ContinueLearning.css";

export default function ContinueLearningSection({ data = [], status, error, onRetry }) {
  return (
    <DashboardCard title="Continuar estudando" count={data.length} to="/cursos" data={data} status={status} error={error} onRetry={onRetry} titleId="home-continue-title" className="continue-learning">
      <ul className="continue-learning__grid">
        {data.slice(0, 4).map((course) => (
          <li key={course.id}>
            <Link className="continue-course" to="/cursos">
              <span className="continue-course__subject">{course.subject || "Curso"}</span>
              <strong>{course.title}</strong>
              <small>{course.currentLesson}</small>
              <div className="continue-course__progress"><ProgressBar value={course.progress} label={`Progresso em ${course.title}`} /><span>{course.progress}%</span></div>
            </Link>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}
