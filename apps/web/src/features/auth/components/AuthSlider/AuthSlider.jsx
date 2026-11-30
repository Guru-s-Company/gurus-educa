import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../../../app/providers/AuthContext";
import LoginPage from "../../pages/LoginPage";
import RegisterPage from "../../pages/RegisterPage";
import "./AuthSlider.css";

/**
 * Slider de login e cadastro.
 *
 * As duas views ficam montadas lado a lado e a trilha desliza entre elas,
 * então a view que sai permanece visível durante o arraste e some só ao sair
 * da tela.
 */
export default function AuthSlider() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const isRegister = location.pathname === "/cadastro";

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    const destination = location.state?.from?.pathname || "/";
    navigate(destination, { replace: true });
  }, [isAuthenticated, location.state, navigate]);

  return (
    <div className="auth-slider">
      <div
        className={`auth-slider__track ${
          isRegister ? "auth-slider__track--register" : ""
        }`}
      >
        <section
          className="auth-slider__panel"
          aria-hidden={isRegister ? "true" : undefined}
          inert={isRegister}
        >
          <LoginPage />
        </section>

        <section
          className="auth-slider__panel"
          aria-hidden={isRegister ? undefined : "true"}
          inert={!isRegister}
        >
          <RegisterPage />
        </section>
      </div>
    </div>
  );
}
