import { Link } from "react-router-dom";
import DashboardCard from "../../../app/components/ui/DashboardCard/DashboardCard";
import Avatar from "../../../app/components/ui/Avatar/Avatar";
import "./CommunityWidgets.css";

export default function FrequentCommunitiesSection({ data = [], status, error, onRetry }) {
  return (
    <DashboardCard title="Comunidades mais acessadas" count={data.length} to="/comunidades" data={data} status={status} error={error} onRetry={onRetry} titleId="home-frequent-title">
      <ul className="community-shortcuts">
        {data.slice(0, 4).map((community, index) => (
          <li key={community.id}>
            <Link className="community-shortcut" to={`/comunidades/${community.id}`}>
              <Avatar name={community.name} tone={["purple", "blue", "pink", "orange"][index % 4]} size="md" />
              <span><strong>{community.name}</strong><small>{community.members} membros</small></span>
              <span className="community-shortcut__action">Entrar no canal</span>
            </Link>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}
