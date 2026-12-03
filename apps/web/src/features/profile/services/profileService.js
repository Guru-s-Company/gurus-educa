import { apiClient } from "../../../services/api/client";

export const profileService = {
  getMyProfile(accessToken, options = {}) {
    return apiClient.request("/profile/me", {
      accessToken,
      signal: options.signal,
    });
  },

  updateMyProfile(data, accessToken, options = {}) {
    return apiClient.request("/profile/me", {
      method: "PATCH",
      body: data,
      accessToken,
      signal: options.signal,
    });
  },

  createAvatarUploadUrl(file, accessToken, options = {}) {
    return apiClient.request("/profile/me/avatar/presign", {
      method: "POST", body: { originalName: file.name, mimeType: file.type, sizeBytes: file.size }, accessToken, signal: options.signal,
    });
  },

  confirmAvatarUpload(storageKey, accessToken, options = {}) {
    return apiClient.request("/profile/me/avatar", { method: "POST", body: { storageKey }, accessToken, signal: options.signal });
  },

  deleteAvatar(accessToken, options = {}) {
    return apiClient.request("/profile/me/avatar", { method: "DELETE", accessToken, signal: options.signal });
  },

  createBannerUploadUrl(file, accessToken, options = {}) {
    return apiClient.request("/profile/me/banner/presign", {
      method: "POST", body: { originalName: file.name, mimeType: file.type, sizeBytes: file.size }, accessToken, signal: options.signal,
    });
  },

  confirmBannerUpload(storageKey, accessToken, options = {}) {
    return apiClient.request("/profile/me/banner", { method: "POST", body: { storageKey }, accessToken, signal: options.signal });
  },

  deleteBanner(accessToken, options = {}) {
    return apiClient.request("/profile/me/banner", { method: "DELETE", accessToken, signal: options.signal });
  },
};
