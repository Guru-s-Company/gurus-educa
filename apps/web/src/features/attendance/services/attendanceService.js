import { apiClient } from "../../../services/api/client";
import { attendanceMock } from "../mocks/attendanceMock";
import {
  normalizeClass,
  normalizeSession,
  normalizeSessionDetail,
  normalizeStudent,
  normalizeMyAttendance,
} from "../utils/attendanceMapper";

const MOCK_LATENCY_MS = 250;
const MAX_PAGES = 50;

function createAbortError() {
  const error = new Error("Requisição cancelada.");
  error.name = "AbortError";
  return error;
}

function wait(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", handleAbort);
      resolve();
    }, milliseconds);

    function handleAbort() {
      clearTimeout(timer);
      reject(createAbortError());
    }

    signal?.addEventListener("abort", handleAbort, { once: true });
  });
}

async function collectPages(fetchPage) {
  const items = [];
  let page = 1;
  let hasNext = true;

  while (hasNext && page <= MAX_PAGES) {
    const payload = await fetchPage(page);
    const data = Array.isArray(payload) ? payload : payload?.data ?? [];
    items.push(...data);
    hasNext = Boolean(payload?.pagination?.hasNext);
    page += 1;
  }

  return items;
}

export const attendanceService = {
  async getClasses(accessToken, options = {}) {
    if (!accessToken) {
      await wait(MOCK_LATENCY_MS, options.signal);
      return attendanceMock.getClasses().map(normalizeClass);
    }

    const studentQuery = options.studentId ? `&studentId=${options.studentId}` : "";

    const classes = await collectPages((page) =>
      apiClient.request(`/classes?page=${page}&limit=100${studentQuery}`, {
        accessToken,
        signal: options.signal,
      }),
    );

    return classes.map(normalizeClass);
  },

  async getStudents(accessToken, classId, options = {}) {
    if (!accessToken) {
      await wait(MOCK_LATENCY_MS, options.signal);
      return attendanceMock.getStudents(classId).map(normalizeStudent);
    }

    const students = await collectPages((page) =>
      apiClient.request(`/classes/${classId}/students?page=${page}&limit=100`, {
        accessToken,
        signal: options.signal,
      }),
    );

    return students.map(normalizeStudent);
  },

  async getSessions(accessToken, classId, options = {}) {
    if (!accessToken) {
      await wait(MOCK_LATENCY_MS, options.signal);
      return attendanceMock.getSessions(classId).map(normalizeSession);
    }

    const sessions = await collectPages((page) =>
      apiClient.request(
        `/attendance/classes/${classId}/sessions?page=${page}&limit=100&status=all`,
        { accessToken, signal: options.signal },
      ),
    );

    return sessions.map(normalizeSession);
  },

  async getSession(accessToken, sessionId, options = {}) {
    if (!accessToken) {
      await wait(MOCK_LATENCY_MS, options.signal);
      const detail = attendanceMock.getSessionDetail(sessionId);

      if (!detail) {
        throw new Error("Sessão não encontrada.");
      }

      return normalizeSessionDetail(detail);
    }

    const raw = await apiClient.request(`/attendance/sessions/${sessionId}`, {
      accessToken,
      signal: options.signal,
    });

    return normalizeSessionDetail(raw);
  },

  async recordBulk(accessToken, sessionId, records, options = {}) {
    if (!accessToken) {
      await wait(MOCK_LATENCY_MS, options.signal);
      return attendanceMock.saveBulk(sessionId, records);
    }

    const raw = await apiClient.request(`/attendance/sessions/${sessionId}/attendance/bulk`, {
      method: "POST",
      body: { records },
      accessToken,
      signal: options.signal,
    });

    return raw;
  },

  async getMyAttendance(accessToken, classId, options = {}) {
    if (!accessToken) {
      await wait(MOCK_LATENCY_MS, options.signal);
      return attendanceMock.getMyAttendance(classId).map(normalizeMyAttendance);
    }

    const raw = await apiClient.request(`/attendance/me/attendance?classId=${classId}`, {
      accessToken,
      signal: options.signal,
    });

    const data = Array.isArray(raw) ? raw : raw?.data ?? [];

    return data.map(normalizeMyAttendance);
  },
};
