import { ArrowRight, CalendarDays, ClipboardCheck, Clock } from "lucide-react";
import LessonStatusBadge from "../../lessons/components/LessonStatusBadge";
import { formatDateLong, formatTimeRange } from "../../lessons/utils/lessonDate";
import { SESSION_STATUS } from "../utils/attendanceMapper";
import "./AttendanceNextCard.css";

/**
 * Destaque da próxima chamada da turma selecionada.
 * @param {{ session: Object|null, className: string|null, onOpen: (session: Object) => void }} props
 * @returns {JSX.Element}
 */
export default function AttendanceNextCard({ session, className, onOpen }) {
  if (!session) {
    return (
      <section className="attendance-next-card attendance-next-card--empty" aria-label="Próxima chamada">
        <span className="attendance-next-card__empty-icon" aria-hidden="true">
          <CalendarDays size={30} />
        </span>
        <div>
          <h2 className="attendance-next-card__empty-title">Nenhuma chamada agendada</h2>
          <p className="attendance-next-card__empty-text">
            Quando a turma tiver um próximo encontro, ele aparecerá aqui.
          </p>
        </div>
      </section>
    );
  }

  const isCancelled = session.status === SESSION_STATUS.CANCELLED;
  const timeRange = formatTimeRange(session.scheduledStart, session.scheduledEnd);

  return (
    <section className="attendance-next-card" aria-labelledby="attendance-next-card-title">
      <header className="attendance-next-card__header">
        <span className="attendance-next-card__eyebrow">Próxima chamada</span>
        <LessonStatusBadge status={session.status} />
      </header>

      <h2 className="attendance-next-card__title" id="attendance-next-card-title">
        {session.title}
      </h2>

      <ul className="attendance-next-card__meta">
        {session.classSubjectName && (
          <li>{session.classSubjectName}</li>
        )}
        {className && <li>{className}</li>}
      </ul>

      <div className="attendance-next-card__schedule">
        <span>
          <CalendarDays size={17} aria-hidden="true" />
          {formatDateLong(session.scheduledStart)}
        </span>
        {timeRange && (
          <span>
            <Clock size={17} aria-hidden="true" />
            {timeRange}
          </span>
        )}
      </div>

      {!isCancelled && (
        <footer className="attendance-next-card__actions">
          <button
            type="button"
            className="attendance-next-card__button"
            onClick={() => onOpen(session)}
          >
            <ClipboardCheck size={17} aria-hidden="true" />
            Registrar frequência
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </footer>
      )}
    </section>
  );
}
