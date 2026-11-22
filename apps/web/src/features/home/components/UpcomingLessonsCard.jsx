import { useState } from "react";
import DashboardCard from "../../../app/components/ui/DashboardCard/DashboardCard";
import LessonDetails from "../../lessons/components/LessonDetails";
import { formatDayLabel, formatTimeRange } from "../../lessons/utils/lessonDate";
import "./DashboardWidgets.css";

export default function UpcomingLessonsCard({ data = [], status, error, onRetry }) {
  const [selected, setSelected] = useState(null);
  return (
    <>
      <DashboardCard title="Próximas aulas" count={data.length} to="/aulas" data={data} status={status} error={error} onRetry={onRetry} titleId="home-lessons-title">
        <ul className="dashboard-list">
          {data.slice(0, 3).map((lesson) => (
            <li key={lesson.id}>
              <button type="button" className="dashboard-list__item" onClick={() => setSelected(lesson)}>
                <span className="dashboard-list__date">{formatDayLabel(lesson.scheduledStart)}</span>
                <span className="dashboard-list__main"><strong>{lesson.title}</strong><small>{formatTimeRange(lesson.scheduledStart, lesson.scheduledEnd)}</small></span>
              </button>
            </li>
          ))}
        </ul>
      </DashboardCard>
      {selected && <LessonDetails lesson={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
