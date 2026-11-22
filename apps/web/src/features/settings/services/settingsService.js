import { apiClient } from "../../../services/api/client";

const STORAGE_KEY = "gurus-educa-settings";
const MOCK_LATENCY_MS = 250;

/**
 * Preferências padrão do modal de Ajustes.
 * O tema e a redução de movimento ficam no ThemeProvider, pois são aplicados
 * globalmente; o restante aguarda o contrato de `/settings/me`.
 */
export const SETTINGS_DEFAULTS = {
  notifications: {
    lessons: true,
    community: true,
    achievements: true,
  },
  study: {
    dailyGoalMinutes: 60,
    dailyReminder: false,
    reminderTime: "09:00",
  },
};

function wait(signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      return reject(new DOMException("Requisição cancelada.", "AbortError"));
    }

    const timer = setTimeout(resolve, MOCK_LATENCY_MS);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Requisição cancelada.", "AbortError"));
      },
      { once: true },
    );
  });
}

function readLocalSettings() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

function writeLocalSettings(settings) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

function normalizeSettings(payload) {
  const source = payload && typeof payload === "object" ? payload : {};

  return {
    notifications: {
      ...SETTINGS_DEFAULTS.notifications,
      ...(source.notifications ?? {}),
    },
    study: {
      ...SETTINGS_DEFAULTS.study,
      ...(source.study ?? {}),
    },
  };
}

export const settingsService = {
  async getSettings(accessToken, options = {}) {
    if (!accessToken) {
      await wait(options.signal);
      return normalizeSettings(readLocalSettings());
    }

    const payload = await apiClient.request("/settings/me", {
      accessToken,
      signal: options.signal,
    });

    return normalizeSettings(payload);
  },

  async updateSettings(settings, accessToken, options = {}) {
    if (!accessToken) {
      await wait(options.signal);
      const next = normalizeSettings({ ...readLocalSettings(), ...settings });
      writeLocalSettings(next);
      return next;
    }

    const payload = await apiClient.request("/settings/me", {
      method: "PATCH",
      body: settings,
      accessToken,
      signal: options.signal,
    });

    return normalizeSettings(payload);
  },
};
