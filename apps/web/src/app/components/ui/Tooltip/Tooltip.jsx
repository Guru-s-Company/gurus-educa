import "./Tooltip.css";
import { useId, useState } from "react";
import { cn } from "../../../../lib/helpers";

/**
 * @typedef {Object} TooltipProps
 * @property {string} [label="Mais informações"] - Rótulo acessível do gatilho.
 * @property {React.ReactNode} children - Conteúdo exibido no tooltip.
 * @property {string} [className] - Classes adicionais no contêiner.
 */

/**
 * Tooltip acessível, sem ocupar espaço no fluxo do layout.
 * O conteúdo é exibido por hover, foco no gatilho ou clique.
 *
 * @param {TooltipProps} props
 * @returns {JSX.Element}
 */
export default function Tooltip({ label = "Mais informações", children, className }) {
  const tooltipId = useId();
  const [isOpen, setIsOpen] = useState(false);

  const containerClassName = cn("tooltip", isOpen && "is-open", className);

  return (
    <span
      className={containerClassName}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onFocus={() => setIsOpen(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsOpen(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setIsOpen(false);
        }
      }}
    >
      <button
        type="button"
        className="tooltip__trigger"
        aria-label={label}
        aria-describedby={tooltipId}
        aria-expanded={isOpen}
      >
        <span aria-hidden="true">?</span>
      </button>

      <span role="tooltip" id={tooltipId} className="tooltip__content">
        {children}
      </span>
    </span>
  );
}
