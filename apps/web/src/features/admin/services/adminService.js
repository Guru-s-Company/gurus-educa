import { apiClient } from "../../../services/api/client";

/**
 * Cliente do Dashboard Administrativo da Guru's Company.
 *
 * Todos os números vêm da API — não há mocks neste módulo.
 * As Comunidades são o domínio `organization` na API; a interface as chama
 * de Comunidades.
 */

function toQuery(params = {}) {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    query.set(key, String(value));
  }

  const search = query.toString();
  return search ? `?${search}` : "";
}

export const adminService = {
  async getStats(accessToken, { period = "30d", signal } = {}) {
    return apiClient.request(`/admin/stats${toQuery({ period })}`, {
      accessToken,
      signal,
    });
  },

  async listUsers(accessToken, { page = 1, limit = 20, search, role, isActive, sortBy, sortOrder, signal } = {}) {
    return apiClient.request(
      `/admin/users${toQuery({ page, limit, search, role, isActive, sortBy, sortOrder })}`,
      { accessToken, signal },
    );
  },

  async getUser(accessToken, userId, { signal } = {}) {
    return apiClient.request(`/admin/users/${userId}`, { accessToken, signal });
  },

  async setUserActive(accessToken, userId, isActive, { signal } = {}) {
    return apiClient.request(`/admin/users/${userId}/active`, {
      method: "PATCH",
      body: { isActive },
      accessToken,
      signal,
    });
  },

  async updateUserRoles(accessToken, userId, roles, { signal } = {}) {
    return apiClient.request(`/admin/users/${userId}/roles`, {
      method: "PATCH",
      body: { roles },
      accessToken,
      signal,
    });
  },

  async deleteUser(accessToken, userId, { signal } = {}) {
    return apiClient.request(`/admin/users/${userId}`, {
      method: "DELETE",
      accessToken,
      signal,
    });
  },

  async listCommunityMessages(accessToken, userId, { page = 1, limit = 20, period = "all", signal } = {}) {
    return apiClient.request(
      `/admin/users/${userId}/community-messages${toQuery({ page, limit, period })}`,
      { accessToken, signal },
    );
  },

  async listCommunityCalls(accessToken, userId, { page = 1, limit = 20, period = "all", signal } = {}) {
    return apiClient.request(
      `/admin/users/${userId}/community-calls${toQuery({ page, limit, period })}`,
      { accessToken, signal },
    );
  },

  async listCommunities(accessToken, { page = 1, limit = 20, search, visibility, isActive, sortBy, sortOrder, signal } = {}) {
    return apiClient.request(
      `/admin/organizations${toQuery({ page, limit, search, visibility, isActive, sortBy, sortOrder })}`,
      { accessToken, signal },
    );
  },

  async setCommunityActive(accessToken, communityId, isActive, { signal } = {}) {
    return apiClient.request(`/admin/organizations/${communityId}`, {
      method: "PATCH",
      body: { isActive },
      accessToken,
      signal,
    });
  },

  async deleteCommunity(accessToken, communityId, { signal } = {}) {
    return apiClient.request(`/admin/organizations/${communityId}`, {
      method: "DELETE",
      accessToken,
      signal,
    });
  },
};
