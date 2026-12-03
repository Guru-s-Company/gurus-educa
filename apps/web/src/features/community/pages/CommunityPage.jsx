import { Compass, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../app/providers/AuthContext";
import CommunityCard from "../../../app/components/ui/Card/CommunityCard";
import SelectField from "../../../app/components/ui/Field/SelectField";
import { communityService } from "../services/communityService";
import "./CommunityPage.css";

const COMMUNITY_FILTER_OPTIONS = [
  { value: "all", label: "Todas" },
  { value: "mine", label: "Minhas comunidades" },
  { value: "popular", label: "Populares" },
  { value: "recent", label: "Recentes" },
];

function CommunityGrid({
  communities,
  joinStatuses,
  joiningId,
  onJoin,
}) {
  return (
    <div className="community-page__grid">
      {communities.map((community) => {
        const joinStatus = joinStatuses[community.id];
        const cardCommunity = {
          ...community,
          isMember: community.isMember || joinStatus === "joined",
        };

        return (
          <CommunityCard
            key={community.id}
            community={cardCommunity}
            joinStatus={joinStatus}
            joining={joiningId === community.id}
            onJoin={onJoin}
          />
        );
      })}
    </div>
  );
}

export default function CommunityPage() {
  const { accessToken } = useAuth();
  const [viewMode, setViewMode] = useState("mine");
  const [filter, setFilter] = useState("all");
  const [transitionPhase, setTransitionPhase] = useState("idle");
  const [communities, setCommunities] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [joinError, setJoinError] = useState(null);
  const [joinStatuses, setJoinStatuses] = useState({});
  const [joiningId, setJoiningId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const isMineMode = viewMode === "mine";

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadCommunities() {
      setStatus("loading");
      setError(null);
      try {
        const result = await communityService.list(accessToken, {
          mine: isMineMode,
          search,
          sortBy: filter === "popular" ? "members" : "createdAt",
          signal: controller.signal,
        });

        if (active) {
          setCommunities(result);
          setStatus("success");
        }
      } catch (requestError) {
        if (active && !controller.signal.aborted) {
          setError(requestError);
          setStatus("error");
        }
      }
    }

    loadCommunities();
    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, filter, isMineMode, reloadKey, search]);

  async function handleJoin(community) {
    setJoiningId(community.id);
    setJoinError(null);
    try {
      const result = await communityService.join(community.id, accessToken);
      if (result.joined) {
        setJoinStatuses((current) => ({ ...current, [community.id]: "joined" }));
        reload();
      } else {
        setJoinStatuses((current) => ({ ...current, [community.id]: "pending" }));
      }
    } catch (requestError) {
      setJoinError(requestError.message || "Não foi possível solicitar acesso.");
    } finally {
      setJoiningId(null);
    }
  }

  function toggleViewMode() {
    if (transitionPhase !== "idle") {
      return;
    }

    setTransitionPhase("expanding");
  }

  function handleTransitionEnd(event) {
    if (
      event.target !== event.currentTarget ||
      event.propertyName !== "clip-path"
    ) {
      return;
    }

    if (transitionPhase === "expanding") {
      setViewMode((currentMode) => (currentMode === "mine" ? "discover" : "mine"));
      setFilter("all");
      setTransitionPhase("contracting");
      return;
    }

    if (transitionPhase === "contracting") {
      setTransitionPhase("idle");
    }
  }

  function selectFilter(nextFilter) {
    if (nextFilter === "mine") {
      setViewMode("mine");
      setFilter("all");
      return;
    }

    setViewMode("discover");
    setFilter(nextFilter);
  }

  const sectionTitle = isMineMode ? "Minhas comunidades" : "Explorar comunidades";
  const sectionId = isMineMode ? "my-communities-title" : "discover-title";

  return (
    <section className="community-page">
      <header className="community-page__header">
        <div>
          <p>Conecte-se com outros estudantes</p>
          <h1>Comunidades</h1>
        </div>
        <div className="community-page__search">
          <input
            type="search"
            placeholder="Buscar comunidades..."
            aria-label="Buscar comunidades"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        {!isMineMode && (
          <div className="community-page__filters">
            <SelectField
              id="community-filter"
              label="Filtrar comunidades"
              options={COMMUNITY_FILTER_OPTIONS}
              value={filter}
              onChange={selectFilter}
            />
          </div>
        )}
      </header>

      <section
        className="community-page__mode-content"
        aria-busy={transitionPhase !== "idle" || status === "loading"}
      >
        <section className="community-page__section" aria-labelledby={sectionId}>
          <div className="community-page__separator">
            <h2 id={sectionId}>{sectionTitle}</h2>
          </div>
          {joinError && <p className="community-page__error" role="alert">{joinError}</p>}
          {status === "loading" && <p role="status">Carregando comunidades...</p>}
          {status === "error" && (
            <div className="community-page__error" role="alert">
              <p>{error?.message || "Não foi possível carregar as comunidades."}</p>
              <button type="button" onClick={reload}>Tentar novamente</button>
            </div>
          )}
          {status === "success" && communities.length === 0 && (
            <p className="community-page__empty">Nenhuma comunidade encontrada.</p>
          )}
          {status === "success" && communities.length > 0 && (
            <CommunityGrid
              communities={communities}
              joinStatuses={joinStatuses}
              joiningId={joiningId}
              onJoin={handleJoin}
            />
          )}
        </section>

        <div className="community-page__transition" aria-hidden="true">
          <div
            className="community-page__transition-circle"
            aria-busy={transitionPhase === "expanding"}
            onTransitionEnd={handleTransitionEnd}
          />
        </div>
        <button
          className="community-page__mode-toggle"
          type="button"
          onClick={toggleViewMode}
          disabled={transitionPhase !== "idle"}
          aria-label={`Alternar para ${isMineMode ? "Explorar comunidades" : "Minhas comunidades"}`}
          title={`Alternar para ${isMineMode ? "Explorar comunidades" : "Minhas comunidades"}`}
        >
          {isMineMode ? (
            <Compass size={26} aria-hidden="true" />
          ) : (
            <Users size={26} aria-hidden="true" />
          )}
        </button>
      </section>

    </section>
  );
}
