/** @typedef {{id:string|number,title:string,currentLesson:string,progress:number,subject:string|null}} ContinueCourse */
export function normalizeContinueCourse(raw) {
  return { ...raw, currentLesson: raw.currentLesson ?? raw.lessonTitle ?? "Próxima aula", progress: Math.max(0, Math.min(100, Number(raw.progress) || 0)), subject: raw.subject?.name ?? raw.subject ?? null };
}
