import { Sparkles } from "lucide-react";
import "./HomeHero.css";

export default function HomeHero({
  name = "estudante",
  banner = null,
  nextLabel = null,
  audienceLabel = "Painel do aluno",
}) {
  return (
    <header
      className="home-hero"
      style={banner ? { backgroundImage: `url("${banner}")` } : undefined}
    >
      <div className="home-hero__overlay" aria-hidden="true" />
      <div>
        <p className="home-hero__eyebrow">{audienceLabel}</p>
        <h1>Olá, {name}!</h1>
      </div>
      <p className="home-hero__continue">
        <Sparkles size={18} aria-hidden="true" />
        {nextLabel ? `Continue em ${nextLabel}` : "Continue aprendendo de onde parou"}
      </p>
    </header>
  );
}
