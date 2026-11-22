/** @typedef {{id:string|number,title:string,subject:string|null,dueAt:string|null,status:string,maxPoints:number|null}} Activity */
export function normalizeActivity(raw) {
  return { ...raw, subject: raw.subject?.name ?? raw.subject ?? null, dueAt: raw.dueAt ?? raw.dueDate ?? null, maxPoints: raw.maxPoints ?? null };
}
