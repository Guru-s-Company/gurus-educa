import { useMemo, useState } from "react";
import { BookOpen, Clock, UserRound } from "lucide-react";
import ActionButton from "../../../../app/components/ui/Button/ActionButton";
import { cn } from "../../../../lib/helpers";
import LessonState from "../LessonState";
import LessonStatusBadge from "../LessonStatusBadge";
import HeroLessonCard from "./HeroLessonCard";
import LessonsSidebar from "./LessonsSidebar";
import { LESSON_STATUS, getClassGroupName, getSubjectName, getTeacherName } from "../../utils/lessonMapper";
import {
  formatDateShort,
  formatDayLabel,
  formatTime,
  formatTimeRange,
  toLocalDateKey,
} from "../../utils/lessonDate";
import "./LessonsBoard.css";

const SCOPE_STATUS = {
  ativas: [LESSON_STATUS.SCHEDULED, LESSON_STATUS.POSTPONED],
  anteriores: [LESSON_STATUS.COMPLETED, LESSON_STATUS.CANCELLED],
};

const TONE_BY_STATUS = {
  [LESSON_STATUS.SCHEDULED]: "scheduled",
  [LESSON_STATUS.POSTPONED]: "postponed",
  [LESSON_STATUS.CANCELLED]: "cancelled",
  [LESSON_STATUS.COMPLETED]: "completed",
};

/**
 * @typedef {Object} LessonsBoardProps
 * @property {import("../utils/lessonMapper").Lesson[]} lessons
 * @property {(lesson: import("../utils/lessonMapper").Lesson) => void} onOpenDetails
 */

/**
 * Quadro de aulas da comunidade: hero do próximo encontro, linha do tempo
 * agrupada por dia e resumo lateral da turma.
 * @param {LessonsBoardProps} props
 * @returns {JSX.Element}
 */
export default function LessonsBoard({
  lessons,
  onOpenDetails,
}) {
  const [scope, setScope] = useState("ativas");
  const [selectedCallDate, setSelectedCallDate] = useState("");

  const scopedLessons = useMemo(() => {
    const allowed = SCOPE_STATUS[scope] ?? SCOPE_STATUS.ativas;
    const list = lessons.filter((lesson) => allowed.includes(lesson.status));
    const ordered = scope === "anteriores" ? [...list].reverse() : list;

    if (!selectedCallDate) {
      return ordered;
    }

    return ordered.filter(
      (lesson) =>
        lesson.status === LESSON_STATUS.COMPLETED &&
        toLocalDateKey(lesson.scheduledStart) === selectedCallDate,
    );
  }, [lessons, scope, selectedCallDate]);

  const groups = useMemo(() => {
    const map = new Map();

    scopedLessons.forEach((lesson) => {
      const key = toLocalDateKey(lesson.scheduledStart) || "sem-data";
      const group = map.get(key) ?? { key, lessons: [] };
      group.lessons.push(lesson);
      map.set(key, group);
    });

    return [...map.values()];
  }, [scopedLessons]);

  const heroLesson = scopedLessons[0] ?? null;

  function handleSelectCallDate(date) {
    setScope("anteriores");
    setSelectedCallDate(date);
  }

  function handleClearSelectedCallDate() {
    setSelectedCallDate("");
  }

  return (
    <section className="lessons-board" aria-labelledby="lessons-board-title">
      <header className="lessons-board__header">
        <div>
          <h2 className="lessons-board__title" id="lessons-board-title">
            Aulas
          </h2>
          <p className="lessons-board__subtitle">
            Acompanhe os encontros da comunidade, horários e gravações.
          </p>
        </div>

        <div className="lessons-board__scope" role="group" aria-label="Período das aulas">
          <ActionButton
            type="button"
            className={cn("lessons-board__scope-button", scope === "ativas" && "is-active")}
            aria-pressed={scope === "ativas"}
            onClick={() => setScope("ativas")}
          >
            Ativas
          </ActionButton>
          <ActionButton
            type="button"
            className={cn("lessons-board__scope-button", scope === "anteriores" && "is-active")}
            aria-pressed={scope === "anteriores"}
            onClick={() => setScope("anteriores")}
          >
            Anteriores
          </ActionButton>
        </div>
      </header>

      <div className="lessons-board__layout">
        <div className="lessons-board__main">
          {heroLesson && (
            <HeroLessonCard
              lesson={heroLesson}
              showEnterRoom={scope === "ativas"}
              onOpenDetails={onOpenDetails}
            />
          )}

          {selectedCallDate && (
            <div className="lessons-board__selection" role="status">
              <span className="lessons-board__selection-label">Calendário</span>
              <p>
                Mostrando aulas realizadas em <strong>{formatDateShort(selectedCallDate)}</strong>
              </p>
              <button type="button" onClick={handleClearSelectedCallDate}>
                Limpar seleção
              </button>
            </div>
          )}

          {groups.length === 0 ? (
            <LessonState status="empty" />
          ) : (
            <div className="lessons-board__list" aria-label="Encontros do período">
              {groups.map((group) => (
                <article className="lessons-board__group" key={group.key}>
                  <h3 className="lessons-board__group-title">
                    {formatDayLabel(group.lessons[0].scheduledStart) || "Sem data"}
                  </h3>
                  <ul className="lessons-board__items">
                    {group.lessons.map((lesson) => {
                      const tone = TONE_BY_STATUS[lesson.status] ?? "scheduled";
                      return (
                        <li key={lesson.id}>
                          <button
                            type="button"
                            className={cn("lessons-board__row", `lessons-board__row--${tone}`)}
                            onClick={() => onOpenDetails(lesson)}
                          >
                            <span
                              className={cn(
                                "lessons-board__tile",
                                `lessons-board__tile--${tone}`,
                              )}
                              aria-hidden="true"
                            >
                              {formatTime(lesson.scheduledStart) || "—"}
                            </span>

                            <span className="lessons-board__row-body">
                              <span className="lessons-board__row-title">{lesson.title}</span>
                              <span className="lessons-board__row-meta">
                                <span>
                                  <Clock size={14} aria-hidden="true" />
                                  {formatTimeRange(lesson.scheduledStart, lesson.scheduledEnd) || "Sem horário"}
                                </span>
                                {getTeacherName(lesson) && (
                                  <span>
                                    <UserRound size={14} aria-hidden="true" />
                                    {getTeacherName(lesson)}
                                  </span>
                                )}
                                {(getSubjectName(lesson) || getClassGroupName(lesson)) && (
                                  <span>
                                    <BookOpen size={14} aria-hidden="true" />
                                    {getSubjectName(lesson) || getClassGroupName(lesson)}
                                  </span>
                                )}
                              </span>
                            </span>

                            <LessonStatusBadge status={lesson.status} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </article>
              ))}
            </div>
          )}
        </div>

        <LessonsSidebar
          lessons={lessons}
          selectedCallDate={selectedCallDate}
          onSelectCallDate={handleSelectCallDate}
        />
      </div>
    </section>
  );
}
