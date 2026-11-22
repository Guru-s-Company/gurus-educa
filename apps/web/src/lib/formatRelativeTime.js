export function formatRelativeTime(value, reference = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  const referenceDate = reference instanceof Date ? reference : new Date(reference);

  if (Number.isNaN(date.getTime()) || Number.isNaN(referenceDate.getTime())) {
    return "";
  }

  const diffMilliseconds = referenceDate.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMilliseconds / 60000);

  if (diffMinutes < 1) return "agora";
  if (diffMinutes < 60) return `há ${diffMinutes} min`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `há ${diffHours} h`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `há ${diffDays} d`;

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  }).format(date);
}
