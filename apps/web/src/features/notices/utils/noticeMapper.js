/** @typedef {{id:string|number,title:string,content:string,createdAt:string}} Notice */
export function normalizeNotice(raw) {
  return { ...raw, content: raw.content ?? raw.description ?? "", createdAt: raw.createdAt ?? raw.publishedAt ?? "" };
}
