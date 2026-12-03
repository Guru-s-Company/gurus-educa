import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { MonitorX } from "lucide-react";
import { useAuth } from "../../providers/AuthContext";
import "./AdminRoute.css";

const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];
const MIN_WIDTH = 768;

/**
 * Bloqueia o Dashboard Administrativo em smartphones.
 *
 * A restrição é só de interface: a segurança real continua na API.
 */
function useIsAdminDevice() {
  const [isAllowed, setIsAllowed] = useState(
    () => typeof window === "undefined" || window.innerWidth >= MIN_WIDTH,
  );

  useEffect(() => {
    function handleResize() {
      setIsAllowed(window.innerWidth >= MIN_WIDTH);
    }

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return isAllowed;
}

export default function AdminRoute() {
  const { user } = useAuth();
  const isAllowedDevice = useIsAdminDevice();

  const roles = user?.roles || [];
  const isAuthorized = roles.some((role) => ADMIN_ROLES.includes(role));

  if (!isAuthorized) {
    return <Navigate to="/" replace />;
  }

  if (!isAllowedDevice) {
    return (
      <div className="admin-route__blocked" role="alert">
        <MonitorX size={44} aria-hidden="true" />
        <h1>Painel administrativo indisponível neste dispositivo</h1>
        <p>
          Para acessar os recursos de administração do Guru&apos;s Educa, utilize um
          computador, notebook ou tablet.
        </p>
      </div>
    );
  }

  return <Outlet />;
}
