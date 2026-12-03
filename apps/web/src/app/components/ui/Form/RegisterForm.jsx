import { useEffect, useReducer, useRef, useState } from "react";
import { Check, X } from "lucide-react";

import "./RegisterForm.css";

import PasswordField from "../Field/PasswordField.jsx";
import InputField from "../Field/InputField.jsx";
import SelectField from "../Field/SelectField.jsx";
import ActionButton from "../Button/ActionButton.jsx";
import Tooltip from "../Tooltip/Tooltip.jsx";

import {
    PASSWORD_RULES,
    formatCpf,
    formatPhone,
    onlyDigits,
    validateCredentialsStep,
    validatePersonalStep,
} from "../../../../features/auth/utils/authValidation";

/**
 * @type {Object}
 */
const REGISTER_FORM_TEXTS = {
    TITLE: "Cadastro",
    STEP_LABEL: "Etapa {step} de 2",
    EMAIL_LABEL: "Email",
    PASSWORD_LABEL: "Senha",
    CONFIRM_PASSWORD_LABEL: "Confirmar senha",
    FULL_NAME_LABEL: "Nome Completo",
    FULL_NAME_PLACEHOLDER: "Cleiton Guru da Silva",
    CPF_LABEL: "CPF",
    CPF_PLACEHOLDER: "000.000.000-00",
    PHONE_LABEL: "Celular",
    PHONE_PLACEHOLDER: "(00) 00000-0000",
    EDUCATION_LABEL: "Escolaridade",
    EDUCATION_PLACEHOLDER: "Selecione sua escolaridade",
    EDUCATION_OPTIONS: [
        { value: "ensino-fundamental", label: "Ensino Fundamental" },
        { value: "ensino-medio", label: "Ensino Médio" },
        { value: "graduacao", label: "Graduação" },
        { value: "pos-graduacao", label: "Pós-Graduação" },
    ],
    PROCEED_BUTTON: "Prosseguir",
    REGISTER_BUTTON: "Cadastrar",
    REGISTERING_BUTTON: "Cadastrando...",
    BACK_BUTTON_LABEL: "Voltar",
    PASSWORD_REQUIREMENTS_TITLE: "A senha precisa ter:",
};

/**
 * @readonly
 * @enum {string}
 */
const TransitionAction = {
    START: "START",
    EXPAND_END: "EXPAND_END",
    CONTRACT_END: "CONTRACT_END",
};

/**
 * @type {Object}
 */
const initialTransitionState = {
    phase: "idle", // "idle" | "expanding" | "contracting"
    targetStep: null,
};

/**
 * @param {Object} state - Estado atual
 * @param {Object} action - Ação a ser executada
 * @returns {Object} Novo estado
 */
function transitionReducer(state, action) {
    switch (action.type) {
        case TransitionAction.START:
            if (state.phase !== "idle" || action.payload.nextStep === action.payload.currentStep) {
                return state;
            }
            return {
                phase: "expanding",
                targetStep: action.payload.nextStep,
            };

        case TransitionAction.EXPAND_END:
            if (state.phase === "expanding" && state.targetStep !== null) {
                return {
                    phase: "contracting",
                    targetStep: state.targetStep,
                };
            }
            return state;

        case TransitionAction.CONTRACT_END:
            if (state.phase === "contracting") {
                return {
                    phase: "idle",
                    targetStep: null,
                };
            }
            return state;

        default:
            return state;
    }
}

/**
 * @component
 * @param {Object} props - Props do componente
 * @param {Function} [props.onSubmit] - Callback com os dados no contrato da API
 * @param {boolean} [props.isSubmitting=false] - Indica envio em andamento
 * @param {Object} [props.fieldErrors={}] - Erros por campo devolvidos pela API
 * @returns {JSX.Element}
 */
function RegisterForm({ onSubmit, isSubmitting = false, fieldErrors = {} }) {
    const [currentStep, setCurrentStep] = useState(0);
    const [formData, setFormData] = useState({
        email: "",
        password: "",
        confirmPassword: "",
        fullName: "",
        cpf: "",
        phone: "",
        education: "",
    });
    const [errors, setErrors] = useState({});
    const [transitionState, dispatch] = useReducer(transitionReducer, initialTransitionState);
    const expandTimerRef = useRef(null);
    const contractTimerRef = useRef(null);

    const { phase: transitionPhase, targetStep } = transitionState;

    const isTransitioning = transitionPhase !== "idle";
    const isBusy = isTransitioning || isSubmitting;

    /**
     * Cancela os temporizadores da transição circular.
     */
    function clearTransitionTimers() {
        if (expandTimerRef.current) {
            clearTimeout(expandTimerRef.current);
            expandTimerRef.current = null;
        }

        if (contractTimerRef.current) {
            clearTimeout(contractTimerRef.current);
            contractTimerRef.current = null;
        }
    }

    // A troca de etapa depende do evento transitionend. Os temporizadores são a
    // rede de segurança para ambientes onde a animação não roda (ex.: prefers-reduced-motion).
    useEffect(() => {
        return () => {
            clearTransitionTimers();
        };
    }, []);

    /**
     * @param {string} name - Nome do campo
     * @param {string} value - Valor do campo
     */
    function handleFieldChange(name, value) {
        setFormData((prev) => ({ ...prev, [name]: value }));
        setErrors((prev) => {
            if (!prev[name]) return prev;
            const next = { ...prev };
            delete next[name];
            return next;
        });
    }

    /**
     * @param {number} nextStep - Índice da próxima etapa
     */
    function startStepTransition(nextStep) {
        dispatch({ type: TransitionAction.START, payload: { nextStep, currentStep } });

        clearTransitionTimers();

        expandTimerRef.current = setTimeout(() => {
            expandTimerRef.current = null;
            setCurrentStep(nextStep);
            dispatch({ type: TransitionAction.EXPAND_END });

            // Sem `transitionend` (navegador sem animação ou teste em jsdom),
            // o estado ficaria preso em "contracting". Este temporizador
            // garante o retorno para "idle".
            contractTimerRef.current = setTimeout(() => {
                contractTimerRef.current = null;
                dispatch({ type: TransitionAction.CONTRACT_END });
            }, 700);
        }, 700);
    }

    /**
     * @param {TransitionEvent} event
     */
    function handleTransitionEnd(event) {
        if (
            event.target !== event.currentTarget ||
            event.propertyName !== "clip-path"
        ) {
            return;
        }

        if (transitionPhase === "expanding" && targetStep !== null) {
            setCurrentStep(targetStep);
            dispatch({ type: TransitionAction.EXPAND_END });
            return;
        }

        if (transitionPhase === "contracting") {
            dispatch({ type: TransitionAction.CONTRACT_END });
        }
    }

    /**
     * @param {SubmitEvent} event - Evento de submit
     */
    function handleSubmit(event) {
        event.preventDefault();

        if (isSubmitting) {
            return;
        }

        if (currentStep === 0) {
            // Durante a animação circular a etapa ainda não trocou.
            if (isTransitioning) {
                return;
            }

            const stepErrors = validateCredentialsStep(formData);

            setErrors(stepErrors);

            if (Object.keys(stepErrors).length > 0) {
                return;
            }

            startStepTransition(1);
            return;
        }

        const stepErrors = validatePersonalStep(formData);

        setErrors(stepErrors);

        if (Object.keys(stepErrors).length > 0) {
            return;
        }

        onSubmit?.({
            email: formData.email.trim(),
            password: formData.password,
            confirmPassword: formData.confirmPassword,
            fullName: formData.fullName.trim(),
            cpf: onlyDigits(formData.cpf),
            phone: onlyDigits(formData.phone),
            education: formData.education,
        });
    }

    /**
     * @param {string} field - Nome do campo
     * @returns {string|undefined}
     */
    function fieldError(field) {
        return errors[field] ?? fieldErrors[field];
    }

    const passwordRules = PASSWORD_RULES.map((rule) => ({
        ...rule,
        satisfied: rule.test(formData.password),
    }));

    return (
        <form
            className="register-form"
            onSubmit={handleSubmit}
            aria-busy={isBusy}
            noValidate
        >
            <div className="register-form__header">
                <h2>{REGISTER_FORM_TEXTS.TITLE}</h2>
                <div
                    className="register-form__steps"
                    role="img"
                    aria-label={REGISTER_FORM_TEXTS.STEP_LABEL.replace(
                        "{step}",
                        currentStep + 1,
                    )}
                >
                    <span
                        className={`register-form__step-dot ${
                            currentStep === 0 ? "is-active" : ""
                        }`}
                    />
                    <span
                        className={`register-form__step-dot ${
                            currentStep === 1 ? "is-active" : ""
                        }`}
                    />
                </div>
            </div>

            <div className="register-form__content">
                {/* Etapa 1 */}
                {currentStep === 0 && (
                    <>
                        <div className="register-form__field">
                            <InputField
                                type="email"
                                label={REGISTER_FORM_TEXTS.EMAIL_LABEL}
                                name="email"
                                autoComplete="email"
                                required
                                value={formData.email}
                                error={fieldError("email")}
                                onChange={(value) => handleFieldChange("email", value)}
                            />
                        </div>

                        <div className="register-form__field">
                            <PasswordField
                                label={REGISTER_FORM_TEXTS.PASSWORD_LABEL}
                                name="password"
                                autoComplete="new-password"
                                required
                                value={formData.password}
                                error={fieldError("password")}
                                onChange={(value) => handleFieldChange("password", value)}
                                labelAdornment={
                                    <Tooltip
                                        label="Requisitos da senha"
                                        className="register-form__password-tooltip"
                                    >
                                        <span className="register-form__requirements-title">
                                            {REGISTER_FORM_TEXTS.PASSWORD_REQUIREMENTS_TITLE}
                                        </span>
                                        <ul className="register-form__requirements-list">
                                            {passwordRules.map((rule) => (
                                                <li
                                                    key={rule.id}
                                                    className={
                                                        rule.satisfied
                                                            ? "is-satisfied"
                                                            : "is-pending"
                                                    }
                                                >
                                                    {rule.satisfied ? (
                                                        <Check
                                                            size={14}
                                                            aria-hidden="true"
                                                        />
                                                    ) : (
                                                        <X size={14} aria-hidden="true" />
                                                    )}
                                                    {rule.label}
                                                </li>
                                            ))}
                                        </ul>
                                    </Tooltip>
                                }
                            />
                        </div>

                        <div className="register-form__field">
                            <PasswordField
                                label={REGISTER_FORM_TEXTS.CONFIRM_PASSWORD_LABEL}
                                name="confirmPassword"
                                autoComplete="new-password"
                                required
                                value={formData.confirmPassword}
                                error={fieldError("confirmPassword")}
                                onChange={(value) => handleFieldChange("confirmPassword", value)}
                            />
                        </div>
                    </>
                )}

                {/* Etapa 2 */}
                {currentStep === 1 && (
                    <>
                        <div className="register-form__field">
                            <InputField
                                type="text"
                                label={REGISTER_FORM_TEXTS.FULL_NAME_LABEL}
                                name="fullName"
                                autoComplete="name"
                                required
                                placeholder={REGISTER_FORM_TEXTS.FULL_NAME_PLACEHOLDER}
                                value={formData.fullName}
                                error={fieldError("fullName")}
                                onChange={(value) => handleFieldChange("fullName", value)}
                            />
                        </div>

                        <div className="register-form__field">
                            <InputField
                                type="text"
                                inputMode="numeric"
                                label={REGISTER_FORM_TEXTS.CPF_LABEL}
                                name="cpf"
                                required
                                placeholder={REGISTER_FORM_TEXTS.CPF_PLACEHOLDER}
                                value={formData.cpf}
                                error={fieldError("cpf")}
                                onChange={(value) => handleFieldChange("cpf", formatCpf(value))}
                            />
                            <InputField
                                type="tel"
                                inputMode="numeric"
                                label={REGISTER_FORM_TEXTS.PHONE_LABEL}
                                name="phone"
                                autoComplete="tel"
                                required
                                placeholder={REGISTER_FORM_TEXTS.PHONE_PLACEHOLDER}
                                value={formData.phone}
                                error={fieldError("phone")}
                                onChange={(value) => handleFieldChange("phone", formatPhone(value))}
                            />
                        </div>

                        <div className="register-form__field">
                            <SelectField
                                className="register-form__education-select"
                                label={REGISTER_FORM_TEXTS.EDUCATION_LABEL}
                                name="education"
                                options={REGISTER_FORM_TEXTS.EDUCATION_OPTIONS}
                                placeholder={REGISTER_FORM_TEXTS.EDUCATION_PLACEHOLDER}
                                value={formData.education}
                                error={fieldError("education")}
                                onChange={(value) => handleFieldChange("education", value)}
                            />
                        </div>
                    </>
                )}
            </div>

            <div className="register-form__footer">
                <div className="register-form__actions">
                    {currentStep === 1 && (
                        <ActionButton
                            className="outline register-form__previous"
                            type="button"
                            onClick={() => startStepTransition(0)}
                            disabled={isBusy}
                            aria-label={REGISTER_FORM_TEXTS.BACK_BUTTON_LABEL}
                        >
                            <span className="sr-only">{REGISTER_FORM_TEXTS.BACK_BUTTON_LABEL}</span>
                            <span aria-hidden="true">V</span>
                        </ActionButton>
                    )}

                    <ActionButton
                        className="fill"
                        type="submit"
                        disabled={isSubmitting}
                    >
                        {currentStep === 0
                            ? REGISTER_FORM_TEXTS.PROCEED_BUTTON
                            : isSubmitting
                                ? REGISTER_FORM_TEXTS.REGISTERING_BUTTON
                                : REGISTER_FORM_TEXTS.REGISTER_BUTTON}
                    </ActionButton>
                </div>
            </div>

            {/* Camada da transição circular */}
            <div
                className="register-form__step-transition"
                aria-hidden="true"
            >
                <div
                    className="register-form__step-transition-circle"
                    aria-busy={transitionPhase === "expanding"}
                    onTransitionEnd={handleTransitionEnd}
                />
            </div>
        </form>
    );
}

export default RegisterForm;
