import { useLessons } from "../../lessons/hooks/useLessons";
import { useActivities } from "../../activities/hooks/useActivities";
import { useNotices } from "../../notices/hooks/useNotices";
import { useContinueLearning } from "../../courses/hooks/useContinueLearning";
import { useMyCommunities, useRecentMessages } from "../../community/hooks/useDashboardCommunity";
import { useProgress } from "../../progress/hooks/useProgress";

export function useHomeDashboard() {
  const lessons = useLessons();
  const activities = useActivities();
  const notices = useNotices();
  const courses = useContinueLearning();
  const communities = useMyCommunities();
  const messages = useRecentMessages();
  const progress = useProgress();

  return { lessons, activities, notices, courses, communities, messages, progress };
}
