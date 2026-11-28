import { apiClient } from "../../../services/api/client";

export const authService = {
  login(credentials, options = {}) {
    return apiClient.request("/auth/login", {
      method: "POST",
      body: credentials,
      signal: options.signal,
    });
  },

  register(data, options = {}) {
    return apiClient.request("/auth/register", {
      method: "POST",
      body: data,
      signal: options.signal,
    });
  },

  getCurrentUser(accessToken, options = {}) {
    return apiClient.request("/auth/me", {
      accessToken,
      signal: options.signal,
    });
  },

  // O refresh token viaja no cookie HttpOnly: o JavaScript nunca o manipula.
  refresh(options = {}) {
    return apiClient.request("/auth/refresh", {
      method: "POST",
      signal: options.signal,
    });
  },

  logout(accessToken, options = {}) {
    return apiClient.request("/auth/logout", {
      method: "POST",
      accessToken,
      signal: options.signal,
    });
  },
};
