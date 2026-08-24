import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import "@/App.css";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import CustomerDashboard from "@/pages/CustomerDashboard";
import CreateOrder from "@/pages/CreateOrder";
import OrderDetail from "@/pages/OrderDetail";
import AgentDashboard from "@/pages/AgentDashboard";
import AdminDashboard from "@/pages/AdminDashboard";
import AdminOrders from "@/pages/AdminOrders";
import AdminAgents from "@/pages/AdminAgents";
import AdminAudit from "@/pages/AdminAudit";

const Splash = () => (
  <div data-testid="app-loading" className="flex min-h-screen items-center justify-center">
    <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">Loading…</p>
  </div>
);

const Protected = ({ roles, children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Splash />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={home(user.role)} replace />;
  return children;
};

const home = (role) => (role === "admin" ? "/admin" : role === "agent" ? "/agent" : "/customer");

const Landing = () => {
  const { user, loading } = useAuth();
  if (loading) return <Splash />;
  return <Navigate to={user ? home(user.role) : "/login"} replace />;
};

const PublicOnly = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Splash />;
  if (user) return <Navigate to={home(user.role)} replace />;
  return children;
};

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-right" richColors />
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
      </AuthProvider>
    </BrowserRouter>
  );
}
