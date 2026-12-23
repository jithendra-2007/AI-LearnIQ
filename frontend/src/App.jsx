import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';

import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { TopicsPage } from './pages/TopicsPage';
import { QuizPage } from './pages/QuizPage';
import { PlannerPage } from './pages/PlannerPage';
import { RetentionPage } from './pages/RetentionPage';

function ProtectedRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="card" style={{ padding: 40, textAlign: 'center' }}>
        Loading AI LearnIQ...
      </div>
    );
  }

  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

function PublicRoute() {
  const { user, loading } = useAuth();

  if (loading) return <div>Loading...</div>;

  return user ? <Navigate to="/" replace /> : <AuthPage />;
}

function ComingSoon({ title }) {
  return (
    <div className="card" style={{ padding: 32 }}>
      <h2>{title}</h2>
      <p className="muted">
        This feature is not implemented yet. It will be added in a later development step.
      </p>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicRoute />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/topics" element={<TopicsPage />} />
          <Route path="/quizzes" element={<QuizPage />} />
          <Route path="/retention" element={<RetentionPage />} />
          <Route path="/planner" element={<PlannerPage />} />
          <Route path="/analytics" element={<ComingSoon title="Learning Analytics" />} />
          <Route path="/settings" element={<ComingSoon title="Settings & Model Info" />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}