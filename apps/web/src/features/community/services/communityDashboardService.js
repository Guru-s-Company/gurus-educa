import { apiClient } from "../../../services/api/client";
import { communities } from "../mocks/communityList";
import { initialMessages } from "../mocks/communityMocks";

const MOCK_LATENCY_MS = 250;
function wait(signal) { return new Promise((resolve, reject) => { if (signal?.aborted) return reject(new DOMException("Requisição cancelada.", "AbortError")); const timer = setTimeout(resolve, MOCK_LATENCY_MS); signal?.addEventListener("abort", () => { clearTimeout(timer); reject(new DOMException("Requisição cancelada.", "AbortError")); }, { once: true }); }); }

export const communityDashboardService = {
  async getMyCommunities(accessToken, options = {}) {
    if (!accessToken) { await wait(options.signal); return communities.slice(0, 4).map((item) => ({ id: item.id, name: item.title, members: item.id === 1 ? 248 : 136, lastAccessedAt: item.id === 1 ? "2026-11-18T10:00:00-03:00" : "2026-11-17T15:30:00-03:00" })); }
    const payload = await apiClient.request("/organizations?mine=true", { accessToken, signal: options.signal });
    const list = Array.isArray(payload) ? payload : payload.organizations ?? [];
    return list.map((item) => ({ id: item.id, name: item.name ?? item.title, members: item.membersCount ?? item.memberCount ?? 0, lastAccessedAt: item.lastAccessedAt ?? null }));
  },
  async getRecentMessages(accessToken, options = {}) {
    if (!accessToken) { await wait(options.signal); return initialMessages.filter((message) => message.type !== "admin").slice(-3).map((message) => ({ id: message.id, author: message.author?.name ?? "Comunidade", content: message.content, createdAt: message.createdAt, unread: false })); }
    const payload = await apiClient.request("/messages/recent?limit=3", { accessToken, signal: options.signal });
    const list = Array.isArray(payload) ? payload : payload.messages ?? [];
    return list.map((item) => ({ id: item.id, author: item.author?.name ?? item.authorName ?? "Comunidade", content: item.content ?? "", createdAt: item.createdAt ?? "", unread: Boolean(item.unread) }));
  },
};
