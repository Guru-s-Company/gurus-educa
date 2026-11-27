import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../../app/providers/AuthContext";
import { attendanceService } from "../services/attendanceService";
import { SESSION_STATUS } from "../utils/attendanceMapper";
import { toDate } from "../../lessons/utils/lessonDate";

function compareByStartDesc(a, b) {
  return (toDate(b.scheduledStart)?.getTime() ?? 0) - (toDate(a.scheduledStart)?.getTime() ?? 0);
}

export function useAttendance() {
  const { accessToken } = useAuth();
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [sessions, setSessions] = useState([]);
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
        });

        if (!active) return;

        setClasses(result);
        setSelectedClassId((current) => current || String(result[0]?.id ?? ""));
        setStatus("success");
      } catch (err) {
        if (!active || controller.signal.aborted) return;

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
      queueMicrotask(() => setSessions([]));
      return;
    }

    const controller = new AbortController();
    let active = true;

    async function loadSessions() {
      setStatus("loading");
      setError(null);

      try {
        const result = await attendanceService.getSessions(accessToken, selectedClassId, {
          signal: controller.signal,
        });

        if (!active) return;

        setSessions(result);
        setStatus("success");
      } catch (err) {
        if (!active || controller.signal.aborted) return;

        setError(err);
        setStatus("error");
      }
    }

    loadSessions();

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, selectedClassId, reloadKey]);

  const pastSessions = useMemo(
    () =>
      sessions
        .filter((session) => session.status === SESSION_STATUS.COMPLETED)
        .sort(compareByStartDesc),
    [sessions],
  );

  return {
    classes,
    selectedClassId,
    setSelectedClassId,
    sessions: pastSessions,
    status,
    error,
    reload: () => setReloadKey((key) => key + 1),
  };
}

export function useAttendanceSession(sessionId) {
  const { accessToken } = useAuth();
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadSession() {
      setStatus("loading");
      setError(null);

      try {
        const result = await attendanceService.getSession(accessToken, sessionId, {
          signal: controller.signal,
        });

        if (!active) return;

        setSession(result);
        setStatus("success");
      } catch (err) {
        if (!active || controller.signal.aborted) return;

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

  return {
    session,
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

        if (!active) return;

        setClasses(result);
        setSelectedClassId((current) => current || String(result[0]?.id ?? ""));
        if (result.length === 0) setStatus("success");
      } catch (err) {
        if (!active || controller.signal.aborted) return;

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

        if (!active) return;

        setRecords(result);
        setStatus("success");
      } catch (err) {
        if (!active || controller.signal.aborted) return;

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
