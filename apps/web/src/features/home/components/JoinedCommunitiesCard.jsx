import { Link } from "react-router-dom";
import DashboardCard from "../../../app/components/ui/DashboardCard/DashboardCard";
import Avatar from "../../../app/components/ui/Avatar/Avatar";
import "./SideWidgets.css";

export default function JoinedCommunitiesCard({ data = [], status, error, onRetry }) {
  return (
    <DashboardCard title="Comunidades integrantes" count={data.length} to="/comunidades" data={data} status={status} error={error} onRetry={onRetry} titleId="home-joined-title" className="side-card">
      <ul className="side-avatars">
        {data.slice(0, 4).map((community, index) => (
          <li key={community.id}><Link to={`/comunidades/${community.id}`}><Avatar name={community.name} tone={["purple", "blue", "pink", "orange"][index % 4]} size="sm" /><span>{community.name}</span></Link></li>
        ))}
      </ul>
    </DashboardCard>
  );
}
