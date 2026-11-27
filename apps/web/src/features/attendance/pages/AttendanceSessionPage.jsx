import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, Clock, Users } from "lucide-react";
import { useAuth } from "../../../app/providers/AuthContext";
import LessonStatusBadge from "../../lessons/components/LessonStatusBadge";
import { formatDateLong, formatTimeRange } from "../../lessons/utils/lessonDate";
import AttendanceRoster from "../components/AttendanceRoster";
import AttendanceSaveBar from "../components/AttendanceSaveBar";
import AttendanceState from "../components/AttendanceState";
import { useAttendanceSession } from "../hooks/useAttendance";
import "./AttendanceSessionPage.css";

/**
 * Registro de frequência de um encontro.
 * @returns {JSX.Element}
 */
export default function AttendanceSessionPage() {
  const { sessionId } = useParams();

  const {
    session,
    roster,
    filteredRoster,
    stats,
    filters,
    updateFilters,
    resetFilters,
    hasActiveFilters,
    setAttendanceStatus,
    setAttendanceNote,
    save,
    saving,
    saveError,
    saveNotice,
    hasChanges,
    canEdit,
    status,
    error,
    reload,
  } = useAttendanceSession(sessionId);

  const isLoading = status === "loading";
  const timeRange = session ? formatTimeRange(session.scheduledStart, session.scheduledEnd) : "";

  const { user } = useAuth();
  const roles = user?.roles ?? [];
  const isStudentOnly =
    roles.includes("STUDENT") && !roles.includes("TEACHER") && !roles.includes("ADMIN");

  if (isStudentOnly) {
    return <Navigate to="/chamadas" replace />;
  }

  return (
    <section className="attendance-session-page" aria-busy={isLoading}>
      <header className="attendance-session-page__header">
        <Link to="/chamadas" className="attendance-session-page__back">
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar para Chamadas
        </Link>

        {session && (
          <>
            <div className="attendance-session-page__heading">
              <h1 className="attendance-session-page__title">{session.title}</h1>
              <LessonStatusBadge status={session.status} />
            </div>

            <ul className="attendance-session-page__meta">
              {session.classSubjectName && <li>{session.classSubjectName}</li>}
              <li>
                <CalendarDays size={15} aria-hidden="true" />
                {formatDateLong(session.scheduledStart)}
              </li>
              {timeRange && (
                <li>
                  <Clock size={15} aria-hidden="true" />
                  {timeRange}
                </li>
              )}
              <li>
                <Users size={15} aria-hidden="true" />
                {roster.length} alunos
              </li>
            </ul>
          </>
        )}
      </header>

      {isLoading ? (
        <AttendanceState status="loading" />
      ) : status === "error" ? (
        <AttendanceState status="error" error={error} onRetry={reload} />
      ) : (
        <>
          {!canEdit && (
            <p className="attendance-session-page__readonly" role="status">
              Esta sessão está cancelada ou concluída e não aceita novos registros.
            </p>
          )}

          <AttendanceRoster
            roster={filteredRoster}
            stats={stats}
            filters={filters}
            updateFilters={updateFilters}
            resetFilters={resetFilters}
            hasActiveFilters={hasActiveFilters}
            canEdit={canEdit}
            onChangeStatus={setAttendanceStatus}
            onChangeNote={setAttendanceNote}
          />

          {canEdit && (
            <AttendanceSaveBar
              classified={stats.classified}
              pending={stats.pending}
              hasChanges={hasChanges}
              saving={saving}
              error={saveError}
              notice={saveNotice}
              onSave={save}
            />
          )}
        </>
      )}
    </section>
  );
}