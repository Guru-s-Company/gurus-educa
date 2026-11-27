/**
 * @file Mapeamento e rótulos da feature Chamadas.
 *
 * Normaliza turmas, matrículas e sessões. As sessões de chamada são a
 * mesma entidade (ClassSession) usada em Aulas, então os rótulos de
 * situação são reaproveitados para manter os textos consistentes.
 */

import {
  LESSON_STATUS,
  LESSON_STATUS_LABELS,
} from "../../lessons/utils/lessonMapper";

export {
  LESSON_STATUS as SESSION_STATUS,
  LESSON_STATUS_LABELS as SESSION_STATUS_LABELS,
};

export const ATTENDANCE_STATUS = Object.freeze({
  PRESENT: "PRESENT",
  ABSENT: "ABSENT",
  JUSTIFIED_ABSENCE: "JUSTIFIED_ABSENCE",
});

export const ATTENDANCE_STATUS_LABELS = Object.freeze({
  PRESENT: "Presente",
  ABSENT: "Ausente",
  JUSTIFIED_ABSENCE: "Falta justificada",
});

export const ATTENDANCE_STATUS_OPTIONS = Object.freeze([
  { value: ATTENDANCE_STATUS.PRESENT, label: "Presente" },
  { value: ATTENDANCE_STATUS.ABSENT, label: "Ausente" },
  { value: ATTENDANCE_STATUS.JUSTIFIED_ABSENCE, label: "Justificada" },
]);

export const MY_ATTENDANCE_STATUS_LABELS = Object.freeze({
  ...ATTENDANCE_STATUS_LABELS,
  NOT_RECORDED: "Não registrada",
});

/**
 * @param {string} status
 * @returns {string}
 */
export function getSessionStatusLabel(status) {
  return LESSON_STATUS_LABELS[status] ?? status ?? "Sem situação";
}

/**
 * @param {string|null|undefined} status
 * @returns {string}
 */
export function getAttendanceStatusLabel(status) {
  if (!status) {
    return "Pendente";
  }

  return ATTENDANCE_STATUS_LABELS[status] ?? status;
}

/**
 * @param {string|null|undefined} status
 * @returns {string}
 */
export function getMyAttendanceStatusLabel(status) {
  return MY_ATTENDANCE_STATUS_LABELS[status ?? "NOT_RECORDED"] ?? "Não registrada";
}

/**
 * @param {unknown} raw
 * @returns {{ id: number|null, name: string, code: string, teacherName: string|null, sessionCount: number|null }}
 */
export function normalizeClass(raw) {
  return {
    id: raw?.id ?? null,
    name: raw?.name ?? "",
    code: raw?.code ?? "",
    teacherName: raw?.teacherName ?? null,
    sessionCount: raw?._count?.sessions ?? raw?.sessionCount ?? null,
  };
}

/**
 * Matrícula ativa de um aluno em uma turma.
 * @param {unknown} raw
 * @returns {{ enrollmentId: number|null, userId: number|null, name: string, email: string, status: string }}
 */
export function normalizeStudent(raw) {
  return {
    enrollmentId: raw?.id ?? raw?.enrollmentId ?? null,
    userId: raw?.userId ?? null,
    name: raw?.userName ?? raw?.name ?? "",
    email: raw?.userEmail ?? raw?.email ?? "",
    status: raw?.status ?? "ACTIVE",
  };
}

/**
 * @param {unknown} raw
 * @returns {Object}
 */
export function normalizeSession(raw) {
  return {
    id: raw?.id ?? null,
    title: raw?.title ?? "",
    description: raw?.description ?? null,
    scheduledStart: raw?.scheduledStart ?? null,
    scheduledEnd: raw?.scheduledEnd ?? null,
    status: raw?.status ?? LESSON_STATUS.SCHEDULED,
    classGroupId: raw?.classGroupId ?? null,
    classSubjectId: raw?.classSubjectId ?? null,
    classSubjectName: raw?.classSubjectName ?? null,
    meetingUrl: raw?.meetingUrl ?? null,
    recordingUrl: raw?.recordingUrl ?? null,
    attendanceCount: raw?._count?.attendances ?? raw?.attendanceCount ?? null,
  };
}

/**
 * @param {unknown} raw
 * @returns {Object}
 */
export function normalizeAttendanceRecord(raw) {
  return {
    id: raw?.id ?? null,
    enrollmentId: raw?.enrollmentId ?? null,
    studentId: raw?.studentId ?? null,
    studentName: raw?.studentName ?? "",
    studentEmail: raw?.studentEmail ?? "",
    status: raw?.status ?? null,
    note: raw?.note ?? null,
    recordedAt: raw?.recordedAt ?? null,
  };
}

/**
 * @param {unknown} raw
 * @returns {Object}
 */
export function normalizeSessionDetail(raw) {
  return {
    ...normalizeSession(raw),
    attendances: Array.isArray(raw?.attendances)
      ? raw.attendances.map(normalizeAttendanceRecord)
      : [],
  };
}

/**
 * Frequência individual do estudante.
 * @param {unknown} raw
 * @returns {Object}
 */
export function normalizeMyAttendance(raw) {
  return {
    sessionId: raw?.sessionId ?? null,
    title: raw?.sessionTitle ?? raw?.title ?? "",
    scheduledStart: raw?.scheduledStart ?? null,
    scheduledEnd: raw?.scheduledEnd ?? null,
    status: raw?.status ?? "NOT_RECORDED",
    recordedAt: raw?.recordedAt ?? null,
    note: raw?.note ?? null,
  };
}

/**
 * Combina os alunos ativos com os registros existentes da sessão.
 * Alunos sem registro ficam com `status: null` (pendentes).
 *
 * @param {Array} students - Resultado de normalizeStudent.
 * @param {Array} attendances - Resultado de normalizeAttendanceRecord.
 * @returns {Array}
 */
export function buildRoster(students, attendances) {
  const byEnrollment = new Map();
  attendances.forEach((record) => {
    byEnrollment.set(String(record.enrollmentId), record);
  });

  return students.map((student) => {
    const record = byEnrollment.get(String(student.enrollmentId)) ?? null;

    return {
      ...student,
      attendanceId: record?.id ?? null,
      status: record?.status ?? null,
      note: record?.note ?? "",
      recordedAt: record?.recordedAt ?? null,
    };
  });
}
