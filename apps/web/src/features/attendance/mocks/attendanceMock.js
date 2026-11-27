/**
 * @file Dados de demonstração da feature Chamadas.
 *
 * Conteúdo fictício usado apenas quando não há accessToken (API de
 * autenticação desligada). Não representa alunos ou encontros reais.
 * E-mails usam example.com; salas usam meet.example.com.
 */

function at(dayOffset, hour, minute = 0) {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  date.setDate(date.getDate() + dayOffset);
  return date.toISOString();
}

const CLASSES = [
  {
    id: 1,
    name: "Análise e Desenvolvimento de Sistemas",
    code: "2IH-DS",
    teacherName: "Marina Costa",
    _count: { sessions: 4 },
  },
  {
    id: 2,
    name: "Ciência de Dados",
    code: "3IA-CD",
    teacherName: "Caio Ferreira",
    _count: { sessions: 3 },
  },
  {
    id: 3,
    name: "Redes de Computadores",
    code: "1RC",
    teacherName: "Bia Nunes",
    _count: { sessions: 2 },
  },
];

const STUDENTS = {
  1: [
    { id: 101, userId: 11, userName: "Ana Beatriz Souza", userEmail: "ana.souza@example.com", status: "ACTIVE" },
    { id: 102, userId: 12, userName: "Bruno Lima", userEmail: "bruno.lima@example.com", status: "ACTIVE" },
    { id: 103, userId: 13, userName: "Carla Mendes", userEmail: "carla.mendes@example.com", status: "ACTIVE" },
    { id: 104, userId: 14, userName: "Diego Rocha", userEmail: "diego.rocha@example.com", status: "ACTIVE" },
    { id: 105, userId: 15, userName: "Elisa Prado", userEmail: "elisa.prado@example.com", status: "ACTIVE" },
  ],
  2: [
    { id: 201, userId: 21, userName: "Felipe Nunes", userEmail: "felipe.nunes@example.com", status: "ACTIVE" },
    { id: 202, userId: 22, userName: "Gabriela Reis", userEmail: "gabriela.reis@example.com", status: "ACTIVE" },
    { id: 203, userId: 23, userName: "Hugo Alves", userEmail: "hugo.alves@example.com", status: "ACTIVE" },
  ],
  3: [
    { id: 301, userId: 31, userName: "Igor Salles", userEmail: "igor.salles@example.com", status: "ACTIVE" },
    { id: 302, userId: 32, userName: "Julia Pires", userEmail: "julia.pires@example.com", status: "ACTIVE" },
    { id: 303, userId: 33, userName: "Kauan Dias", userEmail: "kauan.dias@example.com", status: "ACTIVE" },
    { id: 304, userId: 34, userName: "Laura Pinto", userEmail: "laura.pinto@example.com", status: "ACTIVE" },
  ],
};

const SESSIONS = {
  1: [
    {
      id: 1,
      title: "Revisão de JavaScript",
      description: "Revisão dos conceitos da primeira unidade.",
      scheduledStart: at(-3, 19, 0),
      scheduledEnd: at(-3, 20, 30),
      status: "COMPLETED",
      classGroupId: 1,
      classSubjectId: 11,
      classSubjectName: "JavaScript Básico",
      meetingUrl: "https://meet.example.com/ds-js-revisao",
      recordingUrl: "https://example.com/gravacoes/ds-js-revisao",
    },
    {
      id: 2,
      title: "Introdução ao JavaScript",
      description: "Variáveis, tipos e funções.",
      scheduledStart: at(1, 19, 0),
      scheduledEnd: at(1, 20, 30),
      status: "SCHEDULED",
      classGroupId: 1,
      classSubjectId: 11,
      classSubjectName: "JavaScript Básico",
      meetingUrl: "https://meet.example.com/ds-js-intro",
    },
    {
      id: 3,
      title: "Modelagem de dados",
      description: "Encontro remarcado para a próxima semana.",
      scheduledStart: at(4, 19, 0),
      scheduledEnd: at(4, 20, 30),
      status: "POSTPONED",
      classGroupId: 1,
      classSubjectId: 12,
      classSubjectName: "Banco de Dados",
      meetingUrl: null,
    },
    {
      id: 4,
      title: "Workshop de Git",
      description: "Encontro cancelado pela coordenação.",
      scheduledStart: at(2, 19, 0),
      scheduledEnd: at(2, 21, 0),
      status: "CANCELLED",
      classGroupId: 1,
      classSubjectId: 13,
      classSubjectName: "Git e Versionamento",
      meetingUrl: null,
    },
  ],
  2: [
    {
      id: 5,
      title: "Estatística aplicada",
      description: null,
      scheduledStart: at(2, 19, 0),
      scheduledEnd: at(2, 20, 30),
      status: "SCHEDULED",
      classGroupId: 2,
      classSubjectId: 21,
      classSubjectName: "Estatística",
      meetingUrl: null,
    },
    {
      id: 6,
      title: "Python para dados",
      description: null,
      scheduledStart: at(-2, 19, 0),
      scheduledEnd: at(-2, 20, 30),
      status: "COMPLETED",
      classGroupId: 2,
      classSubjectId: 22,
      classSubjectName: "Python",
      meetingUrl: "https://meet.example.com/cd-python",
      recordingUrl: "https://example.com/gravacoes/cd-python",
    },
    {
      id: 7,
      title: "Visualização de dados",
      description: null,
      scheduledStart: at(5, 19, 0),
      scheduledEnd: at(5, 20, 30),
      status: "SCHEDULED",
      classGroupId: 2,
      classSubjectId: 23,
      classSubjectName: "Visualização de Dados",
      meetingUrl: null,
    },
  ],
  3: [
    {
      id: 8,
      title: "Endereçamento IP",
      description: null,
      scheduledStart: at(1, 10, 0),
      scheduledEnd: at(1, 12, 0),
      status: "SCHEDULED",
      classGroupId: 3,
      classSubjectId: 31,
      classSubjectName: "Redes",
      meetingUrl: null,
    },
    {
      id: 9,
      title: "Protocolos de rede",
      description: null,
      scheduledStart: at(-1, 10, 0),
      scheduledEnd: at(-1, 12, 0),
      status: "COMPLETED",
      classGroupId: 3,
      classSubjectId: 31,
      classSubjectName: "Redes",
      meetingUrl: null,
    },
  ],
};

let nextAttendanceId = 1000;
const recordsBySession = new Map();

function seed(sessionId, records) {
  recordsBySession.set(
    sessionId,
    records.map((record) => ({
      id: nextAttendanceId++,
      enrollmentId: record.enrollmentId,
      status: record.status,
      note: record.note ?? null,
      recordedAt: new Date().toISOString(),
    })),
  );
}

seed(1, [
  { enrollmentId: 101, status: "PRESENT" },
  { enrollmentId: 102, status: "PRESENT" },
  { enrollmentId: 103, status: "ABSENT", note: "Ausência sem justificativa." },
  { enrollmentId: 104, status: "PRESENT" },
  { enrollmentId: 105, status: "PRESENT" },
]);

seed(6, [
  { enrollmentId: 201, status: "PRESENT" },
  { enrollmentId: 202, status: "JUSTIFIED_ABSENCE", note: "Atestado médico apresentado." },
  { enrollmentId: 203, status: "PRESENT" },
]);

seed(9, [
  { enrollmentId: 301, status: "PRESENT" },
  { enrollmentId: 302, status: "PRESENT" },
  { enrollmentId: 303, status: "ABSENT" },
  { enrollmentId: 304, status: "PRESENT" },
]);

function findSession(sessionId) {
  const numericId = Number(sessionId);

  for (const classId of Object.keys(SESSIONS)) {
    const session = SESSIONS[classId].find((item) => item.id === numericId);
    if (session) {
      return { classId: Number(classId), session };
    }
  }

  return null;
}

function getSessionDetail(sessionId) {
  const found = findSession(sessionId);
  if (!found) {
    return null;
  }

  const students = STUDENTS[found.classId] ?? [];
  const records = recordsBySession.get(found.session.id) ?? [];

  const attendances = records.map((record) => {
    const student = students.find((item) => item.id === record.enrollmentId);

    return {
      id: record.id,
      enrollmentId: record.enrollmentId,
      studentId: student?.userId ?? null,
      studentName: student?.userName ?? "",
      studentEmail: student?.userEmail ?? "",
      status: record.status,
      note: record.note,
      recordedAt: record.recordedAt,
    };
  });

  return { ...found.session, attendances };
}

function saveBulk(sessionId, records) {
  const numericId = Number(sessionId);
  const existing = recordsBySession.get(numericId) ?? [];
  const byEnrollment = new Map(
    existing.map((record) => [String(record.enrollmentId), record]),
  );

  let created = 0;
  let updated = 0;

  records.forEach((record) => {
    const key = String(record.enrollmentId);
    const current = byEnrollment.get(key);

    if (current) {
      current.status = record.status;
      current.note = record.note ?? null;
      current.recordedAt = new Date().toISOString();
      updated += 1;
    } else {
      const entry = {
        id: nextAttendanceId++,
        enrollmentId: record.enrollmentId,
        status: record.status,
        note: record.note ?? null,
        recordedAt: new Date().toISOString(),
      };
      existing.push(entry);
      byEnrollment.set(key, entry);
      created += 1;
    }
  });

  recordsBySession.set(numericId, existing);
  return { created, updated };
}

export const attendanceMock = {
  getClasses: () => CLASSES,
  getStudents: (classId) => STUDENTS[classId] ?? [],
  getSessions: (classId) =>
    (SESSIONS[classId] ?? []).map((session) => ({
      ...session,
      _count: { attendances: (recordsBySession.get(session.id) ?? []).length },
    })),
  getSessionDetail,
  saveBulk,
  getMyAttendance: (classId) => {
    // Demonstração: usa o primeiro aluno da turma como referência.
    const firstEnrollmentId = (STUDENTS[classId] ?? [])[0]?.id ?? null;

    return (SESSIONS[classId] ?? []).map((session) => {
      const record = (recordsBySession.get(session.id) ?? []).find(
        (item) => item.enrollmentId === firstEnrollmentId,
      );

      return {
        sessionId: session.id,
        sessionTitle: session.title,
        scheduledStart: session.scheduledStart,
        scheduledEnd: session.scheduledEnd,
        status: record?.status ?? "NOT_RECORDED",
        recordedAt: record?.recordedAt ?? null,
        note: record?.note ?? null,
      };
    });
  },
};
