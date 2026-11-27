import { ArrowRight, CalendarDays, Clock, Play, Users } from "lucide-react";
import { formatDateShort, formatDuration, formatTimeRange } from "../../lessons/utils/lessonDate";
import "./AttendanceSessionCard.css";

/**
 * Item do histórico de chamadas encerradas.
 * @param {{ session: Object, onOpen: (session: Object) => void }} props
 * @returns {JSX.Element}
 */
export default function AttendanceSessionCard({ session, onOpen }) {
  const timeRange = formatTimeRange(session.scheduledStart, session.scheduledEnd);
  const duration = formatDuration(session.scheduledStart, session.scheduledEnd);

  return (
    <li className="attendance-session-card">
      <div className="attendance-session-card__info">
        <h3 className="attendance-session-card__title">{session.title}</h3>
        <ul className="attendance-session-card__meta">
          <li>
            <CalendarDays size={15} aria-hidden="true" />
            {formatDateShort(session.scheduledStart)}
          </li>
          {(timeRange || duration) && (
            <li>
              <Clock size={15} aria-hidden="true" />
              {[timeRange, duration].filter(Boolean).join(" · ")}
            </li>
          )}
          {session.classSubjectName && <li>{session.classSubjectName}</li>}
        </ul>
      </div>

      <div className="attendance-session-card__actions">
        {session.recordingUrl ? (
          <a
            className="attendance-session-card__action"
            href={session.recordingUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Assistir à gravação de ${session.title}`}
          >
            <Play size={16} aria-hidden="true" />
            Assistir gravação
          </a>
        ) : (
          <span className="attendance-session-card__unavailable">Gravação indisponível</span>
        )}
        <button
          type="button"
          className="attendance-session-card__details"
          onClick={() => onOpen(session)}
        >
          <Users size={16} aria-hidden="true" />
          Ver participantes
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}
