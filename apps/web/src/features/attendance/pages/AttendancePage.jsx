import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../app/providers/AuthContext";
import AttendanceClassPicker from "../components/AttendanceClassPicker";
import AttendanceFilters from "../components/AttendanceFilters";
import AttendanceHeader from "../components/AttendanceHeader";
import AttendanceNextCard from "../components/AttendanceNextCard";
import AttendanceSessionList from "../components/AttendanceSessionList";
import AttendanceState from "../components/AttendanceState";
import AttendanceStats from "../components/AttendanceStats";
import { useAttendance } from "../hooks/useAttendance";
import MyAttendancePage from "./MyAttendancePage";
import "./AttendancePage.css";

/**
 * Visão geral das chamadas do professor/admin.
 * @returns {JSX.Element}
 */
export default function AttendancePage() {
  const navigate = useNavigate();

  const {
    classes,
    selectedClassId,
    setSelectedClassId,
    selectedClass,
    students,
    sessions,
    filteredSessions,
    nextSession,
    subjects,
    stats,
    filters,
    updateFilters,
    resetFilters,
    hasActiveFilters,
    status,
    error,
    reload,
  } = useAttendance();

  const { user } = useAuth();
  const roles = user?.roles ?? [];
  const isStudentOnly = roles.includes("STUDENT") && !roles.includes("TEACHER") && !roles.includes("ADMIN");

  if (isStudentOnly) {
    return <MyAttendancePage />;
  }

  const isLoading = status === "loading";
  const isInitialLoading = isLoading && classes.length === 0;

  function handleOpenSession(session) {
    navigate(`/chamadas/${session.id}`);
  }

  return (
    <section className="attendance-page" aria-busy={isInitialLoading}>
      <AttendanceHeader
        title="Chamadas"
        subtitle="Gerencie a frequência dos alunos e acompanhe os registros das suas turmas."
      />

      {isInitialLoading ? (
        <AttendanceState status="loading" />
      ) : status === "error" ? (
        <AttendanceState status="error" error={error} onRetry={reload} />
      ) : classes.length === 0 ? (
        <AttendanceState
          status="empty"
          title="Nenhuma turma disponível"
          description="Você ainda não possui turmas vinculadas. Elas aparecerão aqui assim que forem atribuídas."
        />
      ) : (
        <>
          <AttendanceClassPicker
            classes={classes}
            selectedClassId={selectedClassId}
            onSelect={setSelectedClassId}
            disabled={isLoading}
            studentCount={students.length || null}
          />

          <AttendanceStats
            items={[
              { label: "Alunos ativos", value: stats.activeStudents, tone: "roxo" },
              { label: "Encontros realizados", value: stats.totalSessions, tone: "verde" },
              {
                label: "Chamadas pendentes",
                value: stats.needsAttention,
                tone: stats.needsAttention > 0 ? "aviso" : "roxo",
              },
            ]}
          />

          <AttendanceNextCard
            session={nextSession}
            className={selectedClass?.name ?? null}
            onOpen={handleOpenSession}
          />

          <AttendanceFilters
            filters={filters}
            subjects={subjects}
            onChange={updateFilters}
            onReset={resetFilters}
            hasActiveFilters={hasActiveFilters}
          />

          {isLoading ? (
            <AttendanceState status="loading" />
          ) : filteredSessions.length === 0 ? (
            <AttendanceState
              status={sessions.length === 0 ? "empty" : "search"}
              title={
                sessions.length === 0
                  ? "Nenhum encontro nesta turma"
                  : "Nenhum encontro encontrado"
              }
              description={
                sessions.length === 0
                  ? "Quando a turma tiver encontros agendados, eles aparecerão aqui."
                  : "Nenhum encontro corresponde aos filtros selecionados."
              }
              actionLabel="Limpar filtros"
              onRetry={hasActiveFilters ? resetFilters : undefined}
            />
          ) : (
            <AttendanceSessionList
              sessions={filteredSessions}
              studentCount={students.length || null}
              onOpen={handleOpenSession}
            />
          )}
        </>
      )}
    </section>
  );
}