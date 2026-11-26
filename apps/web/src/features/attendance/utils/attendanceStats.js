/**
 * @file Indicadores derivados dos dados de chamada.
 *
 * Nada aqui inventa percentuais: os números saem apenas das listas já
 * carregadas. Alunos sem registro entram como "pendentes".
 */

import { ATTENDANCE_STATUS, SESSION_STATUS } from "./attendanceMapper";

/**
 * Indicadores da visão geral de uma turma.
 * @param {{ students: Array, sessions: Array }} data
 */
export function computeOverviewStats({ students, sessions }) {
  const activeStudents = students.length;
  const totalSessions = sessions.length;

  // Encontros que ainda aceitam registro e não têm todos os alunos classificados.
  const needsAttention = sessions.filter((session) => {
    const pending =
      session.status === SESSION_STATUS.SCHEDULED ||
      session.status === SESSION_STATUS.POSTPONED;

    return pending && (session.attendanceCount ?? 0) < activeStudents;
  }).length;

  return { activeStudents, totalSessions, needsAttention };
}

/**
 * Contagem da chamada exibida.
 * @param {Array} roster
 */
export function computeRosterStats(roster) {
  const counts = { present: 0, absent: 0, justified: 0, pending: 0 };

  roster.forEach((entry) => {
    if (entry.status === ATTENDANCE_STATUS.PRESENT) {
      counts.present += 1;
    } else if (entry.status === ATTENDANCE_STATUS.ABSENT) {
      counts.absent += 1;
    } else if (entry.status === ATTENDANCE_STATUS.JUSTIFIED_ABSENCE) {
      counts.justified += 1;
    } else {
      counts.pending += 1;
    }
  });

  return {
    ...counts,
    total: roster.length,
    classified: roster.length - counts.pending,
  };
}

/**
 * Filtra a lista exibida sem alterar os registros originais.
 * @param {Array} roster
 * @param {{ search?: string, status?: string }} filters
 */
export function filterRoster(roster, { search = "", status = "all" } = {}) {
  const term = search.trim().toLowerCase();

  return roster.filter((entry) => {
    if (term && !entry.name.toLowerCase().includes(term)) {
      return false;
    }

    if (status === "all") {
      return true;
    }

    if (status === "pending") {
      return entry.status == null;
    }

    return entry.status === status;
  });
}
