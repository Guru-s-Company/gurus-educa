import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../../app/providers/AuthContext";
import { attendanceService } from "../services/attendanceService";
import { buildRoster, SESSION_STATUS } from "../utils/attendanceMapper";
import {
  computeOverviewStats,
  computeRosterStats,
  filterRoster,
} from "../utils/attendanceStats";
import { isUpcoming, toDate } from "../../lessons/utils/lessonDate";

export const ATTENDANCE_OVERVIEW_FILTERS = Object.freeze({
  search: "",
  status: "all",
  classSubjectId: "",
});

export const ATTENDANCE_ROSTER_FILTERS = Object.freeze({
  search: "",
  status: "all",
});

function compareByStartDesc(a, b) {
  return (toDate(b.scheduledStart)?.getTime() ?? 0) - (toDate(a.scheduledStart)?.getTime() ?? 0);
}

function filterSessions(sessions, filters) {
  const term = filters.search.trim().toLowerCase();

  return sessions
    .filter((session) => {
      if (term && !session.title.toLowerCase().includes(term)) {
        return false;
      }

      if (filters.status && filters.status !== "all" && session.status !== filters.status) {
        return false;
      }

      if (filters.classSubjectId && String(session.classSubjectId) !== filters.classSubjectId) {
        return false;
      }

      return true;
    })
    .sort(compareByStartDesc);
}

function getNextSession(sessions) {
  const upcoming = sessions.filter(
    (session) =>
      (session.status === SESSION_STATUS.SCHEDULED || session.status === SESSION_STATUS.POSTPONED) &&
      isUpcoming(session.scheduledStart),
  );

  return upcoming
    .slice()
    .sort((a, b) => (toDate(a.scheduledStart)?.getTime() ?? 0) - (toDate(b.scheduledStart)?.getTime() ?? 0))[0] ?? null;
}

function getSubjectOptions(sessions) {
  const subjects = new Map();

  sessions.forEach((session) => {
    if (session.classSubjectId == null) {
      return;
    }

    subjects.set(String(session.classSubjectId), session.classSubjectName ?? "Sem matéria");
  });

  return [...subjects.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function useAttendance() {
  const { accessToken } = useAuth();
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [sessions, setSessions] = useState([]);
  const [students, setStudents] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [filters, setFilters] = useState(ATTENDANCE_OVERVIEW_FILTERS);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadClasses() {
      setStatus("loading");
      setError(null);

      try {
        const result = await attendanceService.getClasses(accessToken, {
          signal: controller.signal,
        });

        if (!active) {
          return;
        }

        setClasses(result);
        setSelectedClassId((current) => current || String(result[0]?.id ?? ""));
        setStatus("success");
      } catch (err) {
        if (!active || controller.signal.aborted) {
          return;
        }

        setError(err);
        setStatus("error");
      }
    }

    loadClasses();

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, reloadKey]);

  useEffect(() => {
    if (!selectedClassId) {
      // Limpeza adiada: evita setState síncrono no corpo do effect.
      queueMicrotask(() => {
        setSessions([]);
        setStudents([]);
      });
      return;
    }

    const controller = new AbortController();
    let active = true;

    async function loadClassData() {
      setStatus("loading");
      setError(null);

      try {
        const [studentList, sessionList] = await Promise.all([
          attendanceService.getStudents(accessToken, selectedClassId, {
            signal: controller.signal,
          }),
          attendanceService.getSessions(accessToken, selectedClassId, {
            signal: controller.signal,
          }),
        ]);

        if (!active) {
          return;
        }

        setStudents(studentList);
        setSessions(sessionList);
        setStatus("success");
      } catch (err) {
        if (!active || controller.signal.aborted) {
          return;
        }

        setError(err);
        setStatus("error");
      }
    }

    loadClassData();

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, selectedClassId, reloadKey]);

  const selectedClass = useMemo(
    () => classes.find((item) => String(item.id) === String(selectedClassId)) ?? null,
    [classes, selectedClassId],
  );

  const filteredSessions = useMemo(() => filterSessions(sessions, filters), [sessions, filters]);
  const nextSession = useMemo(() => getNextSession(sessions), [sessions]);
  const subjects = useMemo(() => getSubjectOptions(sessions), [sessions]);
  const stats = useMemo(() => computeOverviewStats({ students, sessions }), [students, sessions]);

  const hasActiveFilters =
    filters.search !== "" || filters.status !== "all" || filters.classSubjectId !== "";

  function updateFilters(patch) {
    setFilters((current) => ({ ...current, ...patch }));
  }

  function resetFilters() {
    setFilters(ATTENDANCE_OVERVIEW_FILTERS);
  }

  return {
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
    reload: () => setReloadKey((key) => key + 1),
  };
}

function buildSaveMessage(result) {
  if (!result) {
    return "Chamada salva com sucesso.";
  }

  const created = result.created ?? 0;
  const updated = result.updated ?? 0;
  const parts = [];

  if (created) {
    parts.push(`${created} registro${created === 1 ? "" : "s"} novo${created === 1 ? "" : "s"}`);
  }

  if (updated) {
    parts.push(`${updated} atualizado${updated === 1 ? "" : "s"}`);
  }

  return parts.length ? `Chamada salva: ${parts.join(", ")}.` : "Chamada salva.";
}

export function useAttendanceSession(sessionId) {
  const { accessToken, user } = useAuth();
  const [detail, setDetail] = useState(null);
  const [students, setStudents] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [changes, setChanges] = useState({});
  const [rosterFilters, setRosterFilters] = useState({
    search: "",
    status: "all",
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saveNotice, setSaveNotice] = useState(null);

  useEffect(() => {
    // Reset local de sessão é adiado para a fase de efeitos segura.
    queueMicrotask(() => {
      setChanges({});
      setRosterFilters({ search: "", status: "all" });
      setSaving(false);
      setSaveError(null);
      setSaveNotice(null);
    });
  }, [sessionId]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadSession() {
      setStatus("loading");
      setError(null);

      try {
        const sessionDetail = await attendanceService.getSession(accessToken, sessionId, {
          signal: controller.signal,
        });
        const studentList = await attendanceService.getStudents(accessToken, sessionDetail.classGroupId, {
          signal: controller.signal,
        });

        if (!active) {
          return;
        }

        setDetail(sessionDetail);
        setStudents(studentList);
        setStatus("success");
      } catch (err) {
        if (!active || controller.signal.aborted) {
          return;
        }

        setError(err);
        setStatus("error");
      }
    }

    loadSession();

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, sessionId, reloadKey]);

  const originalRoster = useMemo(
    () => buildRoster(students, detail?.attendances ?? []),
    [students, detail],
  );

  const roster = useMemo(() => {
    return originalRoster.map((entry) => {
      const change = changes[String(entry.enrollmentId)];

      if (!change) {
        return entry;
      }

      return {
        ...entry,
        status: change.status !== undefined ? change.status : entry.status,
        note: change.note !== undefined ? change.note : entry.note,
      };
    });
  }, [originalRoster, changes]);

  const stats = useMemo(() => computeRosterStats(roster), [roster]);
  const filteredRoster = useMemo(
    () => filterRoster(roster, rosterFilters),
    [roster, rosterFilters],
  );

  const pendingChanges = useMemo(() => {
    const records = [];

    originalRoster.forEach((entry) => {
      const change = changes[String(entry.enrollmentId)];

      if (!change) {
        return;
      }

      const status = change.status !== undefined ? change.status : entry.status;
      const note = change.note !== undefined ? change.note : entry.note;

      if (!status) {
        return;
      }

      const statusChanged = status !== entry.status;
      const noteChanged = (note ?? "") !== (entry.note ?? "");

      if (statusChanged || noteChanged) {
        records.push({
          enrollmentId: entry.enrollmentId,
          status,
          note: note ? note : undefined,
        });
      }
    });

    return records;
  }, [originalRoster, changes]);

  const hasChanges = pendingChanges.length > 0;

  const setAttendanceStatus = useCallback((enrollmentId, status) => {
    setChanges((current) => ({
      ...current,
      [String(enrollmentId)]: { ...current[String(enrollmentId)], status },
    }));
    setSaveNotice(null);
    setSaveError(null);
  }, []);

  const setAttendanceNote = useCallback((enrollmentId, note) => {
    setChanges((current) => ({
      ...current,
      [String(enrollmentId)]: { ...current[String(enrollmentId)], note },
    }));
    setSaveNotice(null);
    setSaveError(null);
  }, []);

  const save = useCallback(async () => {
    if (saving) {
      return;
    }

    if (pendingChanges.length === 0) {
      setSaveNotice({ type: "info", message: "Nenhuma alteração para salvar." });
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSaveNotice(null);

    try {
      const result = await attendanceService.recordBulk(accessToken, sessionId, pendingChanges, {
        signal: undefined,
      });

      setChanges({});
      setSaveNotice({ type: "success", message: buildSaveMessage(result) });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setSaveError(err);
      setSaveNotice({
        type: "error",
        message: err?.message || "Não foi possível salvar a chamada.",
      });
    } finally {
      setSaving(false);
    }
  }, [accessToken, sessionId, pendingChanges, saving]);

  const canEdit = Boolean(
    detail &&
      detail.status !== SESSION_STATUS.CANCELLED &&
      (user?.roles ?? []).some((role) => role === "TEACHER" || role === "ADMIN"),
  );

  return {
    session: detail,
    students,
    roster,
    filteredRoster,
    stats,
    filters: rosterFilters,
    updateFilters: setRosterFilters,
    resetFilters: () => setRosterFilters({ search: "", status: "all" }),
    hasActiveFilters:
      rosterFilters.search !== "" || rosterFilters.status !== "all",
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
    reload: () => setReloadKey((key) => key + 1),
  };
}

export function useMyAttendance() {
  const { accessToken, user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [records, setRecords] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadClasses() {
      setStatus("loading");
      setError(null);

      try {
        const result = await attendanceService.getClasses(accessToken, {
          signal: controller.signal,
          studentId: user?.id,
        });

        if (!active) {
          return;
        }

        setClasses(result);
        setSelectedClassId((current) => current || String(result[0]?.id ?? ""));
        if (result.length === 0) {
          setStatus("success");
        }
      } catch (err) {
        if (!active || controller.signal.aborted) {
          return;
        }

        setError(err);
        setStatus("error");
      }
    }

    loadClasses();

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, user?.id, reloadKey]);

  useEffect(() => {
    if (!selectedClassId) {
      queueMicrotask(() => setRecords([]));
      return;
    }

    const controller = new AbortController();
    let active = true;

    async function loadRecords() {
      setStatus("loading");
      setError(null);

      try {
        const result = await attendanceService.getMyAttendance(accessToken, selectedClassId, {
          signal: controller.signal,
        });

        if (!active) {
          return;
        }

        setRecords(result);
        setStatus("success");
      } catch (err) {
        if (!active || controller.signal.aborted) {
          return;
        }

        setError(err);
        setStatus("error");
      }
    }

    loadRecords();

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, selectedClassId, reloadKey]);

  const selectedClass = useMemo(
    () => classes.find((item) => String(item.id) === String(selectedClassId)) ?? null,
    [classes, selectedClassId],
  );

  const stats = useMemo(() => {
    const counts = { PRESENT: 0, ABSENT: 0, JUSTIFIED_ABSENCE: 0, NOT_RECORDED: 0 };

    records.forEach((record) => {
      counts[record.status] = (counts[record.status] ?? 0) + 1;
    });

    return counts;
  }, [records]);

  return {
    classes,
    selectedClassId,
    setSelectedClassId,
    selectedClass,
    records,
    stats,
    status,
    error,
    reload: () => setReloadKey((key) => key + 1),
  };
}
