import { Sparkles } from "lucide-react";
import "./HomeHero.css";

export default function HomeHero({ name = "estudante", nextLabel = null }) {
  return (
    <header className="home-hero">
      <div>
        <p className="home-hero__eyebrow">Painel do aluno</p>
        <h1>Olá, {name}!</h1>
      </div>
      <p className="home-hero__continue">
        <Sparkles size={18} aria-hidden="true" />
        {nextLabel ? `Continue em ${nextLabel}` : "Continue aprendendo de onde parou"}
      </p>
    </header>
  );
}
