import { FileText, Link as LinkIcon, Play, Search } from "lucide-react";
import { useMemo, useState } from "react";
import "./CommunityContents.css";

const contents = [
  { id: 1, title: "Introdução a SQL na prática", type: "Vídeo", author: "Marina Costa", ago: "há 2 dias", color: "green", description: "Consultas SQL aplicadas a bancos de dados relacionais.", likes: 12, comments: 4 },
  { id: 2, title: "Resumo de Cálculo I", type: "PDF", author: "Bia Nunes", ago: "há 3 dias", color: "purple", description: "Conceitos fundamentais de limites e derivadas.", likes: 8, comments: 2 },
  { id: 3, title: "Guia oficial de React", type: "Link", author: "Caio Ferreira", ago: "há 1 semana", color: "yellow", description: "Referência externa para aprofundar seus estudos.", likes: 5, comments: 1 },
  { id: 4, title: "Resumo: redes de computadores", type: "Resumo", author: "Theo Martins", ago: "há 1 semana", color: "purple", description: "Anotações sobre protocolos, redes e endereçamento.", likes: 9, comments: 3 },
  { id: 5, title: "Git e GitHub em equipe", type: "Vídeo", author: "Marina Costa", ago: "há 2 semanas", color: "green", description: "Boas práticas para colaborar em repositórios.", likes: 21, comments: 6 },
  { id: 6, title: "Lista de exercícios de Física", type: "PDF", author: "Bia Nunes", ago: "há 2 semanas", color: "purple", description: "Exercícios para revisão da avaliação.", likes: 3, comments: 0 },
];
const types = ["Todos", "Vídeo", "PDF", "Link", "Resumo"];
const icons = { Vídeo: Play, PDF: FileText, Link: LinkIcon, Resumo: FileText };
export default function CommunityContents() {
  const [query, setQuery] = useState(""); const [type, setType] = useState("Todos");
  const [view, setView] = useState(() => localStorage.getItem("gurus-educa-community-contents-view") || "grid");
  const [selectedId, setSelectedId] = useState(1);
  const results = useMemo(() => contents.filter((item) => (type === "Todos" || item.type === type) && (item.title + item.author + item.description).toLowerCase().includes(query.toLowerCase())), [query, type]);
  const selected = results.find((item) => item.id === selectedId) || results[0];
  function changeView(mode) { setView(mode); localStorage.setItem("gurus-educa-community-contents-view", mode); }
  return <section className="community-contents"><div className="community-contents__tools"><label><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar conteúdos..." /></label><div><button className={view === "grid" ? "is-active" : ""} onClick={() => changeView("grid")}>Grade</button><button className={view === "list" ? "is-active" : ""} onClick={() => changeView("list")}>Lista</button></div><button className="community-contents__share">Compartilhar conteúdo</button></div><div className="community-contents__filters">{types.map((item) => <button key={item} className={type === item ? "is-active" : ""} onClick={() => setType(item)}>{item}</button>)}</div>{!results.length ? <p className="community-contents__empty">Nenhum conteúdo corresponde à sua busca.</p> : view === "grid" ? <div className="community-contents__grid">{results.map((item) => <Card key={item.id} item={item} onClick={() => setSelectedId(item.id)} />)}</div> : <div className="community-contents__list"><ul>{results.map((item) => <li key={item.id}><button className={selected && selected.id === item.id ? "is-selected" : ""} onClick={() => setSelectedId(item.id)}><strong>{item.title}</strong><span>{item.author} · {item.ago}</span><em>{item.type}</em></button></li>)}</ul><Details item={selected} /></div>}</section>;
}
function Card({ item, onClick }) { const Icon = icons[item.type]; return <button className="content-card" onClick={onClick}><span className={"content-card__cover content-card__cover--" + item.color}><Icon size={30} /><em>{item.type}</em></span><span><strong>{item.title}</strong><small>{item.author} · {item.ago}</small><small>{item.likes} curtidas · {item.comments} comentários</small></span></button>; }
function Details({ item }) { if (!item) return null; const Icon = icons[item.type]; return <article className="content-detail"><div className={"content-card__cover content-card__cover--" + item.color}><Icon size={42} /></div><h2>{item.title}</h2><p>{item.author} · {item.ago} · {item.likes} curtidas</p><em>{item.type}</em><p>{item.description}</p><div><button>Abrir conteúdo</button><button>Salvar</button></div><h3>Comentários ({item.comments})</h3><input placeholder="Escreva um comentário..." /></article>; }
