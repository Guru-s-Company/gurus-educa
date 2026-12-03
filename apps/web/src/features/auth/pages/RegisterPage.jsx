import { useState } from "react";
import { Link } from "react-router-dom";
import RegisterForm from "../../../app/components/ui/Form/RegisterForm";
import { useAuth } from "../../../app/providers/AuthContext";
import AuthCard from "../components/AuthCard/AuthCard";
import { mapApiFieldErrors } from "../utils/authValidation";
import registerMascot from "../../../app/assets/images/macaco_vetorizado 1.svg";
import "./RegisterPage.css";

export default function RegisterPage() {
  const { register, status, error } = useAuth();
  const [submitError, setSubmitError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const isSubmitting = status === "authenticating";

  async function handleSubmit(formData) {
    setSubmitError(null);
    setFieldErrors({});

    try {
      await register(formData);
    } catch (requestError) {
      setSubmitError(requestError);
      setFieldErrors(mapApiFieldErrors(requestError?.details));
    }
  }

  return (
    <section className="register-page" aria-busy={isSubmitting}>
      <AuthCard
        variant="register"
        mascotSide="left"
        mascot={<img className="auth-card__mascot-image" src={registerMascot} alt="" />}
        footer={
          <>
            <Link to="/login">Já tenho uma conta</Link>
            <span className="register-page__hint">
              O cadastro leva menos de um minuto.
            </span>
          </>
        }
      >
        <RegisterForm
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          fieldErrors={fieldErrors}
        />
        {(submitError || error) && (
          <p className="register-page__error" role="alert">
            {(submitError || error).message}
          </p>
        )}
      </AuthCard>
    </section>
  );
}
