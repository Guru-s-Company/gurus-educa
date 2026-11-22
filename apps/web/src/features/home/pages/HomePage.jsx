import { useAuth } from "../../../app/providers/AuthContext";
import { useHomeDashboard } from "../hooks/useHomeDashboard";
import HomeHero from "../components/HomeHero";
import UpcomingLessonsCard from "../components/UpcomingLessonsCard";
import PendingTasksCard from "../components/PendingTasksCard";
import RecentNoticesCard from "../components/RecentNoticesCard";
import ContinueLearningSection from "../components/ContinueLearningSection";
import FrequentCommunitiesSection from "../components/FrequentCommunitiesSection";
import JoinedCommunitiesCard from "../components/JoinedCommunitiesCard";
import RecentMessagesCard from "../components/RecentMessagesCard";
import ProgressSummaryCard from "../components/ProgressSummaryCard";
import "./HomePage.css";

export default function HomePage() {
  const { user } = useAuth();
  const dashboard = useHomeDashboard();
  const firstName = user?.name?.trim().split(/\s+/)[0] || "estudante";
  const nextCourse = dashboard.courses.status === "success" ? dashboard.courses.data[0] : null;

  return (
    <main className="home-page">
      <HomeHero
        name={firstName}
        nextLabel={nextCourse ? `${nextCourse.title}: ${nextCourse.currentLesson}` : null}
      />

      <div className="home-page__layout">
        <div className="home-page__main">
          <section className="home-page__summary" aria-label="Resumo acadêmico">
            <UpcomingLessonsCard
              data={dashboard.lessons.upcomingLessons}
              status={dashboard.lessons.status}
              error={dashboard.lessons.error}
              onRetry={dashboard.lessons.reload}
            />
            <PendingTasksCard
              data={dashboard.activities.data}
              status={dashboard.activities.status}
              error={dashboard.activities.error}
              onRetry={dashboard.activities.reload}
            />
            <RecentNoticesCard
              data={dashboard.notices.data}
              status={dashboard.notices.status}
              error={dashboard.notices.error}
              onRetry={dashboard.notices.reload}
            />
          </section>

          <ContinueLearningSection
            data={dashboard.courses.data}
            status={dashboard.courses.status}
            error={dashboard.courses.error}
            onRetry={dashboard.courses.reload}
          />

          <FrequentCommunitiesSection
            data={dashboard.communities.data}
            status={dashboard.communities.status}
            error={dashboard.communities.error}
            onRetry={dashboard.communities.reload}
          />
        </div>

        <aside className="home-page__panel" aria-label="Painel lateral do aluno">
          <JoinedCommunitiesCard
            data={dashboard.communities.data}
            status={dashboard.communities.status}
            error={dashboard.communities.error}
            onRetry={dashboard.communities.reload}
          />
          <RecentMessagesCard
            data={dashboard.messages.data}
            status={dashboard.messages.status}
            error={dashboard.messages.error}
            onRetry={dashboard.messages.reload}
          />
          <ProgressSummaryCard
            data={dashboard.progress.data}
            status={dashboard.progress.status}
            error={dashboard.progress.error}
            onRetry={dashboard.progress.reload}
          />
        </aside>
      </div>
    </main>
  );
}
