import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, Clock, Play, Users, VideoOff } from "lucide-react";
import Avatar from "../../../app/components/ui/Avatar/Avatar";
import { formatDateLong, formatDuration, formatTimeRange } from "../../lessons/utils/lessonDate";
import AttendanceState from "../components/AttendanceState";
import { useAttendanceSession } from "../hooks/useAttendance";
import { ATTENDANCE_STATUS, SESSION_STATUS } from "../utils/attendanceMapper";
import "./AttendanceSessionPage.css";

/**
 * Gravação, duração e participantes de uma chamada encerrada.
 * @returns {JSX.Element}
 */
export default function AttendanceSessionPage() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("chamada");
  const { session, status, error, reload } = useAttendanceSession(sessionId);

  const isLoading = status === "loading";
  const participants = (session?.attendances ?? []).filter(
    (attendance) => attendance.status === ATTENDANCE_STATUS.PRESENT,
  );
  const timeRange = session ? formatTimeRange(session.scheduledStart, session.scheduledEnd) : "";
  const duration = session ? formatDuration(session.scheduledStart, session.scheduledEnd) : "";

  return (
    <section className="attendance-session-page" aria-busy={isLoading}>
      <header className="attendance-session-page__header">
        <Link to="?secao=calls" className="attendance-session-page__back">
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar para Chamadas
        </Link>

        {session?.status === SESSION_STATUS.COMPLETED && (
          <>
            <h2 className="attendance-session-page__title">{session.title}</h2>
            <ul className="attendance-session-page__meta">
              {session.classSubjectName && <li>{session.classSubjectName}</li>}
              <li>
                <CalendarDays size={15} aria-hidden="true" />
                {formatDateLong(session.scheduledStart)}
              </li>
              {(timeRange || duration) && (
                <li>
                  <Clock size={15} aria-hidden="true" />
                  {[timeRange, duration].filter(Boolean).join(" · ")}
                </li>
              )}
              <li>
                <Users size={15} aria-hidden="true" />
                {participants.length} {participants.length === 1 ? "participante" : "participantes"}
              </li>
            </ul>
          </>
        )}
      </header>

      {isLoading ? (
        <AttendanceState status="loading" />
      ) : status === "error" ? (
        <AttendanceState status="error" error={error} onRetry={reload} />
      ) : session?.status !== SESSION_STATUS.COMPLETED ? (
        <AttendanceState
          status="empty"
          title="Chamada indisponível"
          description="Somente chamadas encerradas aparecem neste histórico. Para entrar em uma chamada, acesse a aba Aulas."
        />
      ) : (
        <>
          <section className="attendance-session-page__recording" aria-labelledby="recording-title">
            <div>
              <h2 id="recording-title">Gravação da chamada</h2>
              <p>
                {session.recordingUrl
                  ? "A gravação abre em uma nova guia."
                  : "A gravação desta chamada ainda não foi disponibilizada."}
              </p>
            </div>
            {session.recordingUrl ? (
              <a
                className="attendance-session-page__recording-button"
                href={session.recordingUrl}
                target="_blank"
                rel="noreferrer"
              >
                <Play size={17} aria-hidden="true" />
                Assistir gravação
              </a>
            ) : (
              <VideoOff size={24} aria-label="Gravação indisponível" />
            )}
          </section>

          <section className="attendance-session-page__participants" aria-labelledby="participants-title">
            <h2 id="participants-title">Quem estava na chamada</h2>
            {participants.length === 0 ? (
              <p>Nenhum participante foi registrado nesta chamada.</p>
            ) : (
              <ul>
                {participants.map((participant) => (
                  <li key={participant.id ?? participant.enrollmentId ?? participant.studentId}>
                    <Avatar name={participant.studentName} size="sm" />
                    <span>{participant.studentName}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </section>
  );
}
