import { ArrowRight, CalendarDays, Clock, Users } from "lucide-react";
import LessonStatusBadge from "../../lessons/components/LessonStatusBadge";
import { formatDateShort, formatTimeRange } from "../../lessons/utils/lessonDate";
import { SESSION_STATUS } from "../utils/attendanceMapper";
import "./AttendanceSessionCard.css";

/**
 * Item da lista de encontros de uma turma.
 * @param {{ session: Object, studentCount: number|null, onOpen: (session: Object) => void }} props
 * @returns {JSX.Element}
 */
export default function AttendanceSessionCard({ session, studentCount, onOpen }) {
  const isCancelled = session.status === SESSION_STATUS.CANCELLED;
  const recorded = session.attendanceCount ?? null;
  const timeRange = formatTimeRange(session.scheduledStart, session.scheduledEnd);

  return (
    <li className={`attendance-session-card${isCancelled ? " attendance-session-card--cancelled" : ""}`}>
      <div className="attendance-session-card__info">
        <header className="attendance-session-card__header">
          <h3 className="attendance-session-card__title">{session.title}</h3>
          <LessonStatusBadge status={session.status} />
        </header>

        <ul className="attendance-session-card__meta">
          <li>
            <CalendarDays size={15} aria-hidden="true" />
            {formatDateShort(session.scheduledStart)}
          </li>
          {timeRange && (
            <li>
              <Clock size={15} aria-hidden="true" />
              {timeRange}
            </li>
          )}
          <li>{session.classSubjectName || "Sem matéria"}</li>
          {recorded !== null && (
            <li>
              <Users size={15} aria-hidden="true" />
              {recorded}/{studentCount ?? "?"} com registro
            </li>
          )}
        </ul>
      </div>

      {!isCancelled && (
        <button
          type="button"
          className="attendance-session-card__action"
          onClick={() => onOpen(session)}
        >
          Abrir chamada
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}
