import { BookOpen, CalendarDays, Clock, UserRound, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useRef } from "react";
import {
  getSubjectName,
  getTeacherName,
} from "../../lessons/utils/lessonMapper";
import { formatDateLong, formatTimeRange } from "../../lessons/utils/lessonDate";
import "./UpcomingLessonsModal.css";

/**
 * Lista completa dos próximos encontros, aberta pelo card da página inicial.
 *
 * @param {{
 *   lessons: import("../../lessons/utils/lessonMapper").Lesson[],
 *   onClose: () => void,
 *   onOpenLesson: (lesson: import("../../lessons/utils/lessonMapper").Lesson) => void
 * }} props
 * @returns {JSX.Element}
 */
export default function UpcomingLessonsModal({ lessons, onClose, onOpenLesson }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;

    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus();
      }
    };
  }, []);

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  function handleKeyDown(event) {
    if (event.key !== "Tab") return;

    const focusable = dialogRef.current?.querySelectorAll(
      'button:not([disabled]), a:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable?.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function handleOpenLesson(lesson) {
    onClose();
    onOpenLesson(lesson);
  }

  return createPortal(
    <div
      className="upcoming-lessons-modal__backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="upcoming-lessons-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upcoming-lessons-modal-title"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <header className="upcoming-lessons-modal__header">
          <div>
            <p>Agenda acadêmica</p>
            <h2 id="upcoming-lessons-modal-title">Próximas aulas</h2>
          </div>
          <button type="button" aria-label="Fechar próximas aulas" onClick={onClose}>
            <X size={21} aria-hidden="true" />
          </button>
        </header>

        <div className="upcoming-lessons-modal__body">
          {lessons.length ? (
            <ul className="upcoming-lessons-modal__list">
              {lessons.map((lesson) => (
                <li key={lesson.id}>
                  <button type="button" onClick={() => handleOpenLesson(lesson)}>
                    <span className="upcoming-lessons-modal__date">
                      <CalendarDays size={17} aria-hidden="true" />
                      {formatDateLong(lesson.scheduledStart)}
                    </span>
                    <span className="upcoming-lessons-modal__content">
                      <strong>{lesson.title}</strong>
                      <span className="upcoming-lessons-modal__meta">
                        <span>
                          <Clock size={15} aria-hidden="true" />
                          {formatTimeRange(lesson.scheduledStart, lesson.scheduledEnd) || "Horário não informado"}
                        </span>
                        {getTeacherName(lesson) && (
                          <span>
                            <UserRound size={15} aria-hidden="true" />
                            {getTeacherName(lesson)}
                          </span>
                        )}
                        {getSubjectName(lesson) && (
                          <span>
                            <BookOpen size={15} aria-hidden="true" />
                            {getSubjectName(lesson)}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="upcoming-lessons-modal__empty">Não há aulas futuras agendadas.</p>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}
