import { apiClient } from "../../../services/api/client";

export const conversationService = {
  async list(accessToken, options = {}) {
    const payload = await apiClient.request("/conversations?limit=100", {
      accessToken,
      signal: options.signal,
    });
    return payload.data;
  },

  async searchUsers(search, accessToken, options = {}) {
    const params = new URLSearchParams({ search });
    const payload = await apiClient.request(`/conversations/users?${params}`, {
      accessToken,
      signal: options.signal,
    });
    return payload.data;
  },

  async create(targetUserId, accessToken) {
    return apiClient.request("/conversations", {
      method: "POST",
      body: { targetUserId },
      accessToken,
    });
  },

  async createCallToken(conversationId, accessToken) {
    return apiClient.request(`/conversations/${conversationId}/calls/token`, {
      method: "POST",
      accessToken,
    });
  },

  async listMessages(conversationId, accessToken, options = {}) {
    const params = new URLSearchParams({ limit: "50" });
    if (options.before) params.set("before", String(options.before));
    const payload = await apiClient.request(
      `/conversations/${conversationId}/messages?${params}`,
      { accessToken, signal: options.signal },
    );
    return payload;
  },

  async createMessage(conversationId, { content, hasAttachment }, accessToken) {
    return apiClient.request(`/conversations/${conversationId}/messages`, {
      method: "POST",
      body: { content: content || undefined, hasAttachment },
      accessToken,
    });
  },

  async updateMessage(conversationId, messageId, content, accessToken) {
    return apiClient.request(`/conversations/${conversationId}/messages/${messageId}`, {
      method: "PATCH",
      body: { content },
      accessToken,
    });
  },

  async deleteMessage(conversationId, messageId, accessToken) {
    return apiClient.request(`/conversations/${conversationId}/messages/${messageId}`, {
      method: "DELETE",
      accessToken,
    });
  },

  async createAttachmentUpload(conversationId, messageId, file, accessToken) {
    return apiClient.request(
      `/conversations/${conversationId}/messages/${messageId}/attachments/presign`,
      {
        method: "POST",
        body: {
          originalName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
        },
        accessToken,
      },
    );
  },

  async uploadAttachment(uploadUrl, file) {
    const response = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!response.ok) {
      throw new Error("Não foi possível enviar o arquivo.");
    }
  },

  async deleteAttachment(conversationId, messageId, attachmentId, accessToken) {
    return apiClient.request(
      `/conversations/${conversationId}/messages/${messageId}/attachments/${attachmentId}`,
      { method: "DELETE", accessToken },
    );
  },
};
