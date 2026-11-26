import AttendanceSessionCard from "./AttendanceSessionCard";
import "./AttendanceSessionList.css";

/**
 * Histórico de encontros da turma selecionada.
 * @param {{ sessions: Array, studentCount: number|null, onOpen: (session: Object) => void }} props
 * @returns {JSX.Element}
 */
export default function AttendanceSessionList({ sessions, studentCount, onOpen }) {
  return (
    <section className="attendance-session-list" aria-label="Histórico de encontros">
      <header className="attendance-session-list__header">
        <h2 className="attendance-session-list__title">Encontros da turma</h2>
        <span className="attendance-session-list__count">
          {sessions.length} {sessions.length === 1 ? "encontro" : "encontros"}
        </span>
      </header>

      <ul className="attendance-session-list__items">
        {sessions.map((session) => (
          <AttendanceSessionCard
            key={session.id}
            session={session}
            studentCount={studentCount}
            onOpen={onOpen}
          />
        ))}
      </ul>
    </section>
  );
}
