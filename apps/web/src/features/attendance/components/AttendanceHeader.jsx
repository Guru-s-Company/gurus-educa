import "./AttendanceHeader.css";

/**
 * Cabeçalho da feature Chamadas.
 * @param {{ eyebrow?: string, title: string, subtitle: string }} props
 * @returns {JSX.Element}
 */
export default function AttendanceHeader({
  eyebrow = "Frequência acadêmica",
  title,
  subtitle,
}) {
  return (
    <header className="attendance-header">
      <div className="attendance-header__copy">
        <p className="attendance-header__eyebrow">{eyebrow}</p>
        <h2 className="attendance-header__title">{title}</h2>
        <p className="attendance-header__subtitle">{subtitle}</p>
      </div>
    </header>
  );
}
