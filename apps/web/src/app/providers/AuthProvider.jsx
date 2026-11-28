import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { authService } from "../../features/auth/services/authService";
import { AuthContext } from "./AuthContext";

/**
 * Estados possíveis da sessão:
 * - idle: sem sessão e sem verificação em andamento.
 * - authenticating: login, cadastro ou renovação em andamento.
 * - authenticated: sessão ativa.
 * - error: a última operação falhou.
 */
export default function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  /**
   * Monta a sessão a partir do cookie HttpOnly de refresh token.
   * O access token fica apenas em memória.
   */
  const bootstrapSession = useCallback(async (options) => {
    const tokens = await authService.refresh(options);
    const { user } = await authService.getCurrentUser(tokens.accessToken, options);

    return { user, accessToken: tokens.accessToken };
  }, []);

  // Restaura a sessão ao carregar a aplicação.
  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
        const restored = await bootstrapSession();

        if (!cancelled && mountedRef.current) {
          setSession(restored);
          setStatus("authenticated");
        }
      } catch {
        // Sem cookie válido: o usuário simplesmente não está autenticado.
        if (!cancelled && mountedRef.current) {
          setSession(null);
          setStatus("idle");
        }
      } finally {
        if (!cancelled && mountedRef.current) {
          setIsInitializing(false);
        }
      }
    }

    initialize();

    return () => {
      cancelled = true;
    };
  }, [bootstrapSession]);

  const execute = useCallback(async (operation) => {
    setStatus("authenticating");
    setError(null);

    try {
      const result = await operation();
      setSession(result);
      setStatus("authenticated");
      return result;
    } catch (requestError) {
      setStatus("error");
      setError(requestError);
      throw requestError;
    }
  }, []);

  const login = useCallback(
    (credentials, options) => execute(() => authService.login(credentials, options)),
    [execute],
  );

  const register = useCallback(
    (data, options) => execute(() => authService.register(data, options)),
    [execute],
  );

  const refresh = useCallback(
    async (options) => {
      setStatus("authenticating");
      setError(null);

      try {
        const restored = await bootstrapSession(options);
        setSession(restored);
        setStatus("authenticated");
        return restored;
      } catch (requestError) {
        setSession(null);
        setStatus("idle");
        setError(requestError);
        throw requestError;
      }
    },
    [bootstrapSession],
  );

  const updateUser = useCallback((updates) => {
    setSession((currentSession) => {
      if (!currentSession?.user) return currentSession;

      return {
        ...currentSession,
        user: {
          ...currentSession.user,
          ...updates,
        },
      };
    });
  }, []);

  const logout = useCallback(async (options) => {
    const accessToken = session?.accessToken;

    try {
      if (accessToken) {
        await authService.logout(accessToken, options);
      }
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSession(null);
      setStatus("idle");
      setError(null);
    }
  }, [session]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      accessToken: session?.accessToken ?? null,
      status,
      error,
      isInitializing,
      isAuthenticated: Boolean(session?.user && session?.accessToken),
      login,
      register,
      refresh,
      updateUser,
      logout,
    }),
    [
      error,
      isInitializing,
      login,
      logout,
      refresh,
      register,
      session,
      status,
      updateUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
