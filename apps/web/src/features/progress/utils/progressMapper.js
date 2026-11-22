/** @typedef {{overall:number,subjects:Array<{id:string|number,name:string,progress:number}>}} ProgressSummary */
export function normalizeProgress(raw) {
  return {
    overall: Math.max(0, Math.min(100, Number(raw.overall ?? raw.average) || 0)),
    subjects: (raw.subjects ?? []).map((subject) => ({
      id: subject.id,
      name: subject.name,
      progress: Math.max(0, Math.min(100, Number(subject.progress) || 0)),
    })),
  };
}
