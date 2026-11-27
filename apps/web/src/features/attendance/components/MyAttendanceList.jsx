import { CalendarDays, Clock } from "lucide-react";
import { formatDateShort, formatTimeRange } from "../../lessons/utils/lessonDate";
import { getMyAttendanceStatusLabel } from "../utils/attendanceMapper";
import "./MyAttendanceList.css";

const TONE_BY_STATUS = {
  PRESENT: "present",
  ABSENT: "absent",
  JUSTIFIED_ABSENCE: "justified",
  NOT_RECORDED: "pending",
};

/**
 * Histórico individual de frequência do estudante.
 * @param {{ records: Array }} props
 * @returns {JSX.Element}
 */
export default function MyAttendanceList({ records }) {
  return (
    <ul className="my-attendance-list" aria-label="Histórico de frequência">
      {records.map((record) => {
        const tone = TONE_BY_STATUS[record.status] ?? "pending";
        const timeRange = formatTimeRange(record.scheduledStart, record.scheduledEnd);

        return (
          <li key={record.sessionId} className="my-attendance-list__item">
            <div className="my-attendance-list__info">
              <h3 className="my-attendance-list__title">{record.title}</h3>
              <ul className="my-attendance-list__meta">
                <li>
                  <CalendarDays size={15} aria-hidden="true" />
                  {formatDateShort(record.scheduledStart)}
                </li>
                {timeRange && (
                  <li>
                    <Clock size={15} aria-hidden="true" />
                    {timeRange}
                  </li>
                )}
              </ul>
              {record.note && <p className="my-attendance-list__note">{record.note}</p>}
            </div>

            <span className={`my-attendance-list__status my-attendance-list__status--${tone}`}>
              {getMyAttendanceStatusLabel(record.status)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
