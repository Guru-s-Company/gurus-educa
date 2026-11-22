import "./Progress.css";

export function ProgressBar({ value = 0, label = "Progresso" }) {
  const safeValue = Math.max(0, Math.min(100, Number(value) || 0));

  return (
    <div
      className="progress-bar"
      role="progressbar"
      aria-label={label}
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow={safeValue}
    >
      <span className="progress-bar__fill" style={{ width: `${safeValue}%` }} />
    </div>
  );
}

export function ProgressRing({ value = 0, label = "Progresso geral" }) {
  const safeValue = Math.max(0, Math.min(100, Number(value) || 0));
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safeValue / 100) * circumference;

  return (
    <div className="progress-ring">
      <svg viewBox="0 0 100 100" role="img" aria-label={`${label}: ${safeValue}%`}>
        <circle className="progress-ring__track" cx="50" cy="50" r={radius} />
        <circle
          className="progress-ring__fill"
          cx="50"
          cy="50"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <strong className="progress-ring__value">{Math.round(safeValue)}%</strong>
    </div>
  );
}
