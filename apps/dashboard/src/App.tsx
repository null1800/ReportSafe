import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { isAuthenticated } from './lib/api';
import LoginPage from './pages/LoginPage';
import InviteLoginPage from './pages/InviteLoginPage';
import OverviewPage from './pages/OverviewPage';
import InboxPage from './pages/InboxPage';
import ReportDetailPage from './pages/ReportDetailPage';
import AreaMapPage from './pages/AreaMapPage';
import AlertsManagementPage from './pages/AlertsManagementPage';
import AuditLogsPage from './pages/AuditLogsPage';
import SecurityPage from './pages/SecurityPage';
import Layout from './components/Layout';

function RequireAuth({ children }: { children: React.ReactNode }) {
  return isAuthenticated() ? <>{children}</> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/*
          Invite-link entry point: /invite/<token>
          Each officer gets a unique URL — they never see a role selector.
          The token encodes who they are; the backend validates it.
        */}
        <Route path="/invite/:token" element={<InviteLoginPage />} />

        {/* Legacy / admin login (email + password, hidden from normal officers) */}
        <Route path="/login" element={<LoginPage />} />

        {/* Authenticated shell */}
        <Route
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route index element={<OverviewPage />} />
          <Route path="/overview" element={<OverviewPage />} />
          <Route path="/inbox" element={<InboxPage />} />
          <Route path="/reports/:id" element={<ReportDetailPage />} />
          <Route path="/map" element={<AreaMapPage />} />
          <Route path="/alerts" element={<AlertsManagementPage />} />
          <Route path="/audit" element={<AuditLogsPage />} />
          <Route path="/security" element={<SecurityPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
