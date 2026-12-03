import { BrowserRouter, Routes, Route } from "react-router-dom";
import AppLayout from "./components/layout/AppLayout/AppLayout";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import AdminRoute from "./components/auth/AdminRoute";
import PublicLayout from "./components/layout/PublicLayout/PublicLayout";
import Home from "../features/home/pages/HomePage";
import Community from "../features/community/pages/CommunityPage";
import AuthSlider from "../features/auth/components/AuthSlider/AuthSlider";
import Achievements from "../features/achievements/pages/AchievementsPage";
import CommunityServer from "../features/community/pages/CommunityServerPage";
import Conversations from "../features/conversations/pages/ConversationsPage";
import AdminLayout from "../features/admin/components/AdminLayout";
import AdminDashboardPage from "../features/admin/pages/AdminDashboardPage";
import AdminUsersPage from "../features/admin/pages/AdminUsersPage";
import AdminUserDetailsPage from "../features/admin/pages/AdminUserDetailsPage";
import AdminCommunitiesPage from "../features/admin/pages/AdminCommunitiesPage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/login" element={<AuthSlider />} />
          <Route path="/cadastro" element={<AuthSlider />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/conversas" element={<Conversations />} />
            <Route path="/comunidades" element={<Community />} />
            <Route path="/comunidades/:communityId" element={<CommunityServer />} />
            <Route path="/conquistas" element={<Achievements />} />
          </Route>

          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboardPage />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="users/:id" element={<AdminUserDetailsPage />} />
              <Route path="communities" element={<AdminCommunitiesPage />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
