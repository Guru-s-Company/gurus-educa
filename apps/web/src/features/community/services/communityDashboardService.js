import { apiClient } from "../../../services/api/client";

export const communityDashboardService = {
  async getMyCommunities(accessToken, options = {}) {
    const payload = await apiClient.request("/organizations?mine=true&page=1&limit=100", {
      accessToken,
      signal: options.signal,
    });
    const list = Array.isArray(payload) ? payload : payload.data ?? payload.organizations ?? [];
    return list.map((item) => ({
      id: item.id,
      name: item.name ?? item.title,
      members: item.membersCount ?? item.memberCount ?? 0,
      lastAccessedAt: item.lastAccessedAt ?? null,
    }));
  },
  async getRecentMessages(accessToken, options = {}) {
    const payload = await apiClient.request("/organizations/recent?limit=3", {
      accessToken,
      signal: options.signal,
    });
    const list = Array.isArray(payload) ? payload : payload.messages ?? [];
    return list.map((item) => ({
      id: item.id,
      author: item.author?.name ?? item.authorName ?? "Comunidade",
      content: item.content ?? "",
      createdAt: item.createdAt ?? "",
      organizationName: item.organizationName ?? "Comunidade",
      organizationId: item.organizationId,
      channelId: item.channelId,
      channelName: item.channelName ?? "",
      unread: Boolean(item.unread),
    }));
  },
};
