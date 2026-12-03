import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { LESSON_STATUS } from "../../utils/lessonMapper";
import { formatDateShort, toDate, toLocalDateKey } from "../../utils/lessonDate";
import "./CallsCalendar.css";

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

function getMonthStart(value) {
  return new Date(value.getFullYear(), value.getMonth(), 1);
}

function getMonthLabel(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(value);
}

function getMonthDays(value) {
  const firstDay = getMonthStart(value);
  const weekdayOffset = firstDay.getDay();
  const daysInMonth = new Date(value.getFullYear(), value.getMonth() + 1, 0).getDate();

  return [
    ...Array.from({ length: weekdayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
}

/**
 * Calendário mensal das aulas concluídas da comunidade.
 *
 * @param {{
 *   lessons: import("../../utils/lessonMapper").Lesson[],
 *   selectedDate?: string,
 *   onSelectDate?: (date: string) => void
 * }} props
 * @returns {JSX.Element}
 */
export default function CallsCalendar({ lessons, selectedDate = "", onSelectDate }) {
  const lessonsByDate = useMemo(() => {
    const groupedLessons = new Map();

    lessons
      .filter((lesson) => lesson.status === LESSON_STATUS.COMPLETED)
      .forEach((lesson) => {
        const key = toLocalDateKey(lesson.scheduledStart);
        if (!key) return;

        groupedLessons.set(key, [...(groupedLessons.get(key) ?? []), lesson]);
      });

    return groupedLessons;
  }, [lessons]);

  const latestLessonDate = useMemo(() => {
    const firstKey = [...lessonsByDate.keys()].sort().at(-1) ?? "";
    return firstKey;
  }, [lessonsByDate]);

  const [visibleMonth, setVisibleMonth] = useState(() => {
    const initial = toDate(latestLessonDate);
    return getMonthStart(initial ?? new Date());
  });

  const monthDays = useMemo(() => getMonthDays(visibleMonth), [visibleMonth]);
  const activeSelectedDate =
    selectedDate && lessonsByDate.has(selectedDate) ? selectedDate : "";

  function handleMonthChange(offset) {
    setVisibleMonth(
      (current) => new Date(current.getFullYear(), current.getMonth() + offset, 1),
    );
  }

  return (
    <section className="calls-calendar lessons-side__card" aria-labelledby="calls-calendar-title">
      <div className="calls-calendar__header">
        <h3 className="lessons-side__title" id="calls-calendar-title">Aulas realizadas</h3>
        <div className="calls-calendar__navigation" aria-label="Navegar pelos meses">
          <button
            type="button"
            className="calls-calendar__month-button"
            aria-label="Mês anterior"
            onClick={() => handleMonthChange(-1)}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="calls-calendar__month-button"
            aria-label="Próximo mês"
            onClick={() => handleMonthChange(1)}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <p className="calls-calendar__month">{getMonthLabel(visibleMonth)}</p>

      <div className="calls-calendar__weekdays" aria-hidden="true">
        {WEEKDAYS.map((day, index) => (
          <span key={`${day}-${index}`}>{day}</span>
        ))}
      </div>

      <div className="calls-calendar__grid">
        {monthDays.map((day, index) => {
          if (!day) {
            return <span className="calls-calendar__blank" key={`blank-${index}`} aria-hidden="true" />;
          }

          const date = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
          const key = toLocalDateKey(date);
          const dailyLessons = lessonsByDate.get(key) ?? [];
          const hasLessons = dailyLessons.length > 0;
          const isSelected = key === activeSelectedDate;

          return (
            <button
              type="button"
              className={[
                "calls-calendar__day",
                hasLessons && "calls-calendar__day--has-calls",
                isSelected && "is-selected",
              ].filter(Boolean).join(" ")}
              key={key}
              disabled={!hasLessons}
              aria-label={hasLessons ? `${formatDateShort(date)}: ${dailyLessons.length} aula(s)` : formatDateShort(date)}
              aria-pressed={isSelected}
              onClick={() => onSelectDate?.(key)}
            >
              {day}
              {hasLessons && <span className="calls-calendar__day-mark" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

    </section>
  );
}
