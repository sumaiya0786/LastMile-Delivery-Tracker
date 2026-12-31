import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import "@/App.css";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import Login from "@/pages/Login";

const Register = lazy(() => import("@/pages/Register"));
const CustomerDashboard = lazy(() => import("@/pages/CustomerDashboard"));
const CreateOrder = lazy(() => import("@/pages/CreateOrder"));
const OrderDetail = lazy(() => import("@/pages/OrderDetail"));
const AgentDashboard = lazy(() => import("@/pages/AgentDashboard"));
const AdminDashboard = lazy(() => import("@/pages/AdminDashboard"));
const AdminOrders = lazy(() => import("@/pages/AdminOrders"));
const AdminAgents = lazy(() => import("@/pages/AdminAgents"));
const AdminAudit = lazy(() => import("@/pages/AdminAudit"));

const Splash = () => {
  const { connectionError, refresh } = useAuth();
  return (
    <div data-testid="app-loading" className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      {connectionError ? <>
        <p className="text-sm text-muted-foreground">{connectionError}</p>
        <button className="border border-border bg-card px-4 py-2 text-sm" onClick={refresh}>Retry connection</button>
      </> : <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">Loading…</p>}
    </div>
  );
};

const Protected = ({ roles, children }) => {
  const { user, loading, connectionError } = useAuth();
  if (loading || connectionError) return <Splash />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={home(user.role)} replace />;
  return children;
};

const home = (role) => (role === "admin" ? "/admin" : role === "agent" ? "/agent" : "/customer");

const Landing = () => {
  const { user, loading, connectionError } = useAuth();
  if (loading || connectionError) return <Splash />;
  return <Navigate to={user ? home(user.role) : "/login"} replace />;
};

const PublicOnly = ({ children }) => {
  const { user, loading, connectionError } = useAuth();
  if (loading || connectionError) return <Splash />;
  if (user) return <Navigate to={home(user.role)} replace />;
  return children;
};

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-right" richColors />
        <Suspense fallback={<Splash />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
          <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
          <Route path="/customer" element={<Protected roles={["customer"]}><CustomerDashboard /></Protected>} />
          <Route path="/customer/new" element={<Protected roles={["customer", "admin"]}><CreateOrder /></Protected>} />
          <Route path="/orders/:id" element={<Protected><OrderDetail /></Protected>} />
          <Route path="/agent" element={<Protected roles={["agent"]}><AgentDashboard /></Protected>} />
          <Route path="/admin" element={<Protected roles={["admin"]}><AdminDashboard /></Protected>} />
          <Route path="/admin/orders" element={<Protected roles={["admin"]}><AdminOrders /></Protected>} />
          <Route path="/admin/agents" element={<Protected roles={["admin"]}><AdminAgents /></Protected>} />
          <Route path="/admin/audit" element={<Protected roles={["admin"]}><AdminAudit /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}
