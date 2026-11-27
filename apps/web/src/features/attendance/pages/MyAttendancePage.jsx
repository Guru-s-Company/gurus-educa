import AttendanceClassPicker from "../components/AttendanceClassPicker";
import AttendanceHeader from "../components/AttendanceHeader";
import AttendanceState from "../components/AttendanceState";
import AttendanceStats from "../components/AttendanceStats";
import MyAttendanceList from "../components/MyAttendanceList";
import { useMyAttendance } from "../hooks/useAttendance";
import "./MyAttendancePage.css";

/**
 * Frequência individual do estudante (somente leitura).
 * @returns {JSX.Element}
 */
export default function MyAttendancePage() {
  const {
    classes,
    selectedClassId,
    setSelectedClassId,
    records,
    stats,
    status,
    error,
    reload,
  } = useMyAttendance();

  const isLoading = status === "loading";
  const isInitialLoading = isLoading && classes.length === 0;

  return (
    <section className="my-attendance-page" aria-busy={isInitialLoading}>
      <AttendanceHeader
        eyebrow="Minha frequência"
        title="Minha frequência"
        subtitle="Acompanhe seus registros de presença em cada encontro da turma."
      />

      {isInitialLoading ? (
        <AttendanceState status="loading" />
      ) : status === "error" ? (
        <AttendanceState status="error" error={error} onRetry={reload} />
      ) : classes.length === 0 ? (
        <AttendanceState
          status="empty"
          title="Nenhuma turma disponível"
          description="Você ainda não está matriculado em turmas com frequência disponível."
        />
      ) : (
        <>
          <AttendanceClassPicker
            classes={classes}
            selectedClassId={selectedClassId}
            onSelect={setSelectedClassId}
            disabled={isLoading}
          />

          <AttendanceStats
            items={[
              { label: "Presenças", value: stats.PRESENT, tone: "verde" },
              { label: "Ausências", value: stats.ABSENT, tone: "perigo" },
              { label: "Justificadas", value: stats.JUSTIFIED_ABSENCE, tone: "aviso" },
              { label: "Não registradas", value: stats.NOT_RECORDED, tone: "roxo" },
            ]}
          />

          {isLoading ? (
            <AttendanceState status="loading" />
          ) : records.length === 0 ? (
            <AttendanceState
              status="empty"
              title="Nenhum encontro registrado"
              description="Quando a turma tiver encontros, sua frequência aparecerá aqui."
            />
          ) : (
            <MyAttendanceList records={records} />
          )}
        </>
      )}
    </section>
  );
}