import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import ActionButton from "../../../app/components/ui/Button/ActionButton";
import InputField from "../../../app/components/ui/Field/InputField";
import PasswordField from "../../../app/components/ui/Field/PasswordField";
import { useAuth } from "../../../app/providers/AuthContext";
import AuthCard from "../components/AuthCard/AuthCard";
import { mapApiFieldErrors, validateLoginForm } from "../utils/authValidation";
import "./authTransition.css";
import "./LoginPage.css";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, status, error, isAuthenticated } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitError, setSubmitError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const isSubmitting = status === "authenticating";

  useEffect(() => {
    if (isAuthenticated) {
      const destination = location.state?.from?.pathname || "/";
      navigate(destination, { replace: true });
    }
  }, [isAuthenticated, location.state, navigate]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError(null);

    const validationErrors = validateLoginForm({ email, password });
    setFieldErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    try {
      await login({ email: email.trim(), password });
    } catch (requestError) {
      setSubmitError(requestError);
      setFieldErrors(mapApiFieldErrors(requestError?.details));
    }
  }

  return (
    <main
      className={`login-page auth-view ${
        location.state?.authFrom === "register" ? "auth-view--from-left" : ""
      }`}
      aria-busy={isSubmitting}
    >
      <AuthCard
        variant="login"
        mascotSide="right"
        eyebrow="Bem-vindo de volta"
        title="Entrar"
        footer={
          <>
            <Link to="/cadastro" state={{ authFrom: "login" }}>
              Ainda não tenho uma conta
            </Link>
            <span className="login-page__hint">
              Use o e-mail cadastrado para acessar sua conta.
            </span>
          </>
        }
      >
        <form className="login-page__form" onSubmit={handleSubmit} noValidate>
          <InputField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            error={fieldErrors.email}
            onChange={(value) => {
              setEmail(value);
              setFieldErrors((current) => ({ ...current, email: undefined }));
            }}
          />
          <PasswordField
            label="Senha"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            error={fieldErrors.password}
            onChange={(value) => {
              setPassword(value);
              setFieldErrors((current) => ({ ...current, password: undefined }));
            }}
          />
          {(submitError || error) && (
            <p className="login-page__error" role="alert">
              {(submitError || error).message}
            </p>
          )}
          <ActionButton
            type="submit"
            className="fill"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Entrando..." : "Entrar"}
          </ActionButton>
        </form>
      </AuthCard>
    </main>
  );
}
