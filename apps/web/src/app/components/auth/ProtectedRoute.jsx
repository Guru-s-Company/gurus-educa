import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../providers/AuthContext";

export default function ProtectedRoute() {
  const location = useLocation();
  const { isAuthenticated, isInitializing, status } = useAuth();

  // A proteção só é desligada de forma explícita (ex.: ambiente de demonstração).
  // Em produção o padrão é proteger as rotas.
  const authEnabled = import.meta.env.VITE_ENABLE_AUTH !== "false";

  if (!authEnabled) {
    return <Outlet />;
  }

  // Enquanto a sessão está sendo verificada, não redirecionar: evita
  // mandar para o login um usuário que possui cookie de sessão válido.
  if (isInitializing) {
    return <p aria-live="polite">Verificando sessão...</p>;
  }

  if (status === "authenticating") {
    return <p aria-live="polite">Carregando sessão...</p>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
