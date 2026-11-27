import "./AttendanceStats.css";

/**
 * @typedef {Object} AttendanceStatsProps
 * @property {Array<{ label: string, value: string|number, tone?: "roxo"|"verde"|"aviso"|"perigo" }>} items
 */

/**
 * Indicadores da visão geral de chamadas.
 * @param {AttendanceStatsProps} props
 * @returns {JSX.Element}
 */
export default function AttendanceStats({ items }) {
  return (
    <ul className="attendance-stats" aria-label="Indicadores de frequência">
      {items.map((item) => (
        <li key={item.label}>
          <article className={`attendance-stats__item attendance-stats__item--${item.tone ?? "roxo"}`}>
            <span className="attendance-stats__value">{item.value}</span>
            <span className="attendance-stats__label">{item.label}</span>
          </article>
        </li>
      ))}
    </ul>
  );
}
