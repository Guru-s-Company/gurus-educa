import { useNavigate } from "react-router-dom";
import AttendanceClassPicker from "../components/AttendanceClassPicker";
import AttendanceHeader from "../components/AttendanceHeader";
import AttendanceSessionList from "../components/AttendanceSessionList";
import AttendanceState from "../components/AttendanceState";
import { useAttendance } from "../hooks/useAttendance";
import "./AttendancePage.css";

/**
 * Histórico somente leitura das chamadas encerradas.
 * @returns {JSX.Element}
 */
export default function AttendancePage() {
  const navigate = useNavigate();
  const {
    classes,
    selectedClassId,
    setSelectedClassId,
    sessions,
    status,
    error,
    reload,
  } = useAttendance();

  const isLoading = status === "loading";
  const isInitialLoading = isLoading && classes.length === 0;

  function handleOpenSession(session) {
    navigate(`?secao=calls&chamada=${session.id}`);
  }

  return (
    <section className="attendance-page" aria-busy={isInitialLoading}>
      <AttendanceHeader
        eyebrow="Histórico da comunidade"
        title="Chamadas"
        subtitle="Assista às gravações e consulte a data, a duração e os participantes dos encontros anteriores."
      />

      {isInitialLoading ? (
        <AttendanceState status="loading" />
      ) : status === "error" ? (
        <AttendanceState status="error" error={error} onRetry={reload} />
      ) : classes.length === 0 ? (
        <AttendanceState
          status="empty"
          title="Nenhuma turma disponível"
          description="As chamadas das suas turmas aparecerão aqui depois que forem encerradas."
        />
      ) : (
        <>
          <AttendanceClassPicker
            classes={classes}
            selectedClassId={selectedClassId}
            onSelect={setSelectedClassId}
            disabled={isLoading}
          />

          {isLoading ? (
            <AttendanceState status="loading" />
          ) : sessions.length === 0 ? (
            <AttendanceState
              status="empty"
              title="Nenhuma chamada passada"
              description="Quando um encontro for concluído, sua gravação e seus participantes poderão ser consultados aqui."
            />
          ) : (
            <AttendanceSessionList sessions={sessions} onOpen={handleOpenSession} />
          )}
        </>
      )}
    </section>
  );
}
