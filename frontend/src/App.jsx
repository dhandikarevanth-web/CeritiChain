import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import DashboardLayout from "./layouts/DashboardLayout.jsx";
import Landing from "./pages/Landing.jsx";
import Verify from "./pages/Verify.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Assistant from "./pages/Assistant.jsx";
import NotFound from "./pages/NotFound.jsx";
import InstitutionOverview from "./pages/institution/InstitutionOverview.jsx";
import IssueCertificate from "./pages/institution/IssueCertificate.jsx";
import InstitutionCertificates from "./pages/institution/InstitutionCertificates.jsx";
import StudentDashboard from "./pages/student/StudentDashboard.jsx";
import EmployerDashboard from "./pages/employer/EmployerDashboard.jsx";
import { ROLE_HOME } from "./utils/chainMeta.js";

function DashboardRedirect() {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_HOME[user.role] || "/"} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/verify" element={<Verify />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/assistant" element={<Assistant />} />
      <Route path="/dashboard" element={<DashboardRedirect />} />

      <Route
        path="/institution"
        element={
          <ProtectedRoute roles={["institution"]}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<InstitutionOverview />} />
        <Route path="issue" element={<IssueCertificate />} />
        <Route path="certificates" element={<InstitutionCertificates />} />
      </Route>

      <Route
        path="/student"
        element={
          <ProtectedRoute roles={["student"]}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<StudentDashboard />} />
      </Route>

      <Route
        path="/employer"
        element={
          <ProtectedRoute roles={["employer"]}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<EmployerDashboard />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
