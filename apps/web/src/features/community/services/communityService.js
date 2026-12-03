import { apiClient } from "../../../services/api/client";

function mapOrganization(organization) {
  return {
    id: organization.id,
    title: organization.name,
    description: organization.description ?? "",
    memberCount: organization.memberCount ?? organization._count?.members ?? 0,
    channelCount: organization.channelCount ?? organization._count?.channels ?? 0,
    isMember: Boolean(organization.isMember),
    joinPolicy: organization.joinPolicy,
  };
}

export const communityService = {
  async list(accessToken, { mine, search, sortBy = "createdAt", signal } = {}) {
    const params = new URLSearchParams({
      page: "1",
      limit: "100",
      mine: String(mine),
      sortBy,
      sortOrder: "desc",
    });

    if (search?.trim()) {
      params.set("search", search.trim());
    }

    const payload = await apiClient.request(`/organizations?${params}`, {
      accessToken,
      signal,
    });

    return payload.data.map(mapOrganization);
  },

  async getById(organizationId, accessToken, { signal } = {}) {
    const organization = await apiClient.request(`/organizations/${organizationId}`, {
      accessToken,
      signal,
    });

    return mapOrganization(organization);
  },

  async join(organizationId, accessToken) {
    return apiClient.request(`/organizations/${organizationId}/join`, {
      method: "POST",
      accessToken,
    });
  },

  async listChannels(organizationId, accessToken, { signal } = {}) {
    const payload = await apiClient.request(
      `/organizations/${organizationId}/channels`,
      { accessToken, signal },
    );
    return payload.data;
  },

  async listMessages(organizationId, channelId, accessToken, { signal } = {}) {
    const params = new URLSearchParams({ page: "1", limit: "100" });
    const payload = await apiClient.request(
      `/organizations/${organizationId}/channels/${channelId}/messages?${params}`,
      { accessToken, signal },
    );
    return payload.data;
  },

  async createMessage(organizationId, channelId, content, accessToken) {
    return apiClient.request(
      `/organizations/${organizationId}/channels/${channelId}/messages`,
      {
        method: "POST",
        body: { content },
        accessToken,
      },
    );
  },
};
