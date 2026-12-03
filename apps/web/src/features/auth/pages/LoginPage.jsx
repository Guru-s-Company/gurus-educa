import { useState } from "react";
import { Link } from "react-router-dom";
import ActionButton from "../../../app/components/ui/Button/ActionButton";
import InputField from "../../../app/components/ui/Field/InputField";
import PasswordField from "../../../app/components/ui/Field/PasswordField";
import { useAuth } from "../../../app/providers/AuthContext";
import AuthCard from "../components/AuthCard/AuthCard";
import { mapApiFieldErrors, validateLoginForm } from "../utils/authValidation";
import loginMascot from "../../../app/assets/images/macaco_laptop_vetorizado 3.svg";
import "./LoginPage.css";

export default function LoginPage() {
  const { login, status, error } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitError, setSubmitError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const isSubmitting = status === "authenticating";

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
    <section className="login-page" aria-busy={isSubmitting}>
      <AuthCard
        variant="login"
        mascotSide="right"
        eyebrow="Bem-vindo de volta"
        title="Entrar"
        mascot={<img className="auth-card__mascot-image" src={loginMascot} alt="" />}
        footer={
          <>
            <Link to="/cadastro">Ainda não tenho uma conta</Link>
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
    </section>
  );
}
