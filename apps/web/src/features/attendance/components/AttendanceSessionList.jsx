import AttendanceSessionCard from "./AttendanceSessionCard";
import "./AttendanceSessionList.css";

/**
 * Histórico de chamadas da turma selecionada.
 * @param {{ sessions: Array, onOpen: (session: Object) => void }} props
 * @returns {JSX.Element}
 */
export default function AttendanceSessionList({ sessions, onOpen }) {
  return (
    <section className="attendance-session-list" aria-label="Histórico de chamadas">
      <header className="attendance-session-list__header">
        <h2 className="attendance-session-list__title">Chamadas passadas</h2>
        <span className="attendance-session-list__count">
          {sessions.length} {sessions.length === 1 ? "chamada" : "chamadas"}
        </span>
      </header>

      <ul className="attendance-session-list__items">
        {sessions.map((session) => (
          <AttendanceSessionCard key={session.id} session={session} onOpen={onOpen} />
        ))}
      </ul>
    </section>
  );
}
