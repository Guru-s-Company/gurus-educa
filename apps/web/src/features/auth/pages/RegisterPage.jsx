import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import RegisterForm from "../../../app/components/ui/Form/RegisterForm";
import { useAuth } from "../../../app/providers/AuthContext";
import AuthCard from "../components/AuthCard/AuthCard";
import { mapApiFieldErrors } from "../utils/authValidation";
import "./authTransition.css";
import "./RegisterPage.css";

export default function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { register, status, error, isAuthenticated } = useAuth();
  const [submitError, setSubmitError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const isSubmitting = status === "authenticating";

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, navigate]);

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
    <main
      className={`register-page auth-view ${
        location.state?.authFrom === "login" ? "auth-view--from-right" : ""
      }`}
      aria-busy={isSubmitting}
    >
      <AuthCard
        variant="register"
        mascotSide="left"
        footer={
          <>
            <Link to="/login" state={{ authFrom: "register" }}>
              Já tenho uma conta
            </Link>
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
    </main>
  );
}
