import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Bell,
  LogOut,
  Menu,
  PackageSearch,
  X,
  LayoutDashboard,
  Plus,
  Truck,
  Users,
  FileText,
  ClipboardList,
  MapPin,
  CreditCard,
  UserRound,
  Headphones,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api, when } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

const NAV = {
  customer: [
    { to: "/customer", label: "My Orders", icon: ClipboardList },
    { to: "/customer/new", label: "New Order", icon: Plus },
  ],
  agent: [
    { to: "/agent", label: "My Deliveries", icon: Truck },
  ],
  admin: [
    { to: "/admin", label: "Overview", icon: LayoutDashboard },
    { to: "/admin/orders", label: "Orders", icon: ClipboardList },
    { to: "/admin/agents", label: "Agents", icon: Users },
    { to: "/admin/audit", label: "Audit Log", icon: FileText },
  ],
};

const NotificationBell = () => {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);

  const unread = items.filter((i) => !i.read).length;

  const load = async () => {
    try {
      const { data } = await api.get("/meta/notifications");
      setItems(data);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, []);

  const toggle = async () => {
    const next = !open;
    setOpen(next);

    if (next) {
      await load();
      api.post("/meta/notifications/read").then(load).catch(() => {});
    }
  };

  return (
    <div className="relative">
      <button
        data-testid="notifications-button"
        onClick={toggle}
        className="lm-icon-button relative"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />

        {unread > 0 && (
          <span
            data-testid="notifications-unread-count"
            className="lm-notification-count"
          >
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div
          data-testid="notifications-panel"
          className="absolute right-0 z-50 mt-3 w-[330px] max-w-[85vw] overflow-hidden rounded-2xl border border-white/10 bg-[#111] shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <p className="text-xs font-bold uppercase tracking-wider">
              Notifications
            </p>

            <button
              onClick={() => setOpen(false)}
              data-testid="notifications-close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-white/10">
            {items.length === 0 ? (
              <p
                data-testid="notifications-empty"
                className="px-4 py-8 text-center text-sm text-white/45"
              >
                Nothing here yet.
              </p>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  data-testid="notification-item"
                  className="px-4 py-3 hover:bg-white/[0.03]"
                >
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="mt-1 text-xs text-white/50">{n.body}</p>
                  <p className="mt-1 font-mono text-[10px] text-white/30">
                    {when(n.created_at)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const Links = ({ role, onNavigate }) => (
  <div className="flex flex-col gap-1">
    {(NAV[role] || []).map((n) => {
      const Icon = n.icon;

      return (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.to === "/admin" || n.to === "/customer"}
          onClick={onNavigate}
          data-testid={`nav-${n.label.toLowerCase().replace(/\s+/g, "-")}`}
          className={({ isActive }) =>
            `lm-side-link ${isActive ? "lm-side-link-active" : ""}`
          }
        >
          <Icon className="h-[17px] w-[17px]" />
          <span>{n.label}</span>
        </NavLink>
      );
    })}
  </div>
);

export const Shell = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const onLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="lm-app-shell">
      {/* TOP NAVBAR */}
      <header className="lm-topbar">
        <div className="flex h-[72px] items-center px-5 lg:px-8">
          
          {/* LOGO — intentionally NOT clickable */}
          <div className="flex items-center gap-3">
            <div className="lm-logo-box">
              <PackageSearch className="h-5 w-5" />
            </div>

            <div>
              <div className="lm-logo-text">
                LAST<span>MILE</span>
              </div>
              <p className="hidden text-[9px] uppercase tracking-[0.28em] text-white/30 sm:block">
                Delivery intelligence
              </p>
            </div>
          </div>

          {/* DESKTOP TOP LINKS */}
          <nav className="ml-12 hidden items-center gap-7 lg:flex">
            {(NAV[user?.role] || []).map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === "/admin" || n.to === "/customer"}
                className={({ isActive }) =>
                  `lm-top-link ${isActive ? "lm-top-link-active" : ""}`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <NotificationBell />

            <div className="hidden h-9 w-px bg-white/10 sm:block" />

            <div className="hidden text-right sm:block">
              <p
                data-testid="current-user-name"
                className="text-xs font-semibold text-white"
              >
                {user?.name}
              </p>

              <p className="mt-0.5 font-mono text-[9px] uppercase tracking-widest text-white/35">
                {user?.role}
              </p>
            </div>

            <div className="lm-avatar hidden sm:flex">
              {user?.name?.slice(0, 2).toUpperCase()}
            </div>

            <Button
              data-testid="logout-button"
              variant="outline"
              size="sm"
              onClick={onLogout}
              className="lm-logout-button"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </Button>

            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  data-testid="mobile-menu-button"
                  variant="outline"
                  size="icon"
                  className="lm-mobile-menu lg:hidden"
                >
                  <Menu className="h-4 w-4" />
                </Button>
              </SheetTrigger>

              <SheetContent
                side="right"
                className="w-72 border-white/10 bg-[#080808] text-white"
              >
                <div className="mt-8">
                  <div className="mb-6 flex items-center gap-3">
                    <div className="lm-logo-box">
                      <PackageSearch className="h-5 w-5" />
                    </div>

                    <div className="lm-logo-text">
                      LAST<span>MILE</span>
                    </div>
                  </div>

                  <Links
                    role={user?.role}
                    onNavigate={() => setMobileOpen(false)}
                  />
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      {/* DESKTOP SIDEBAR */}
      <aside className="lm-sidebar hidden lg:flex">
        <div className="flex flex-1 flex-col">
          <div className="mb-7">
            <Link to="/customer/new" className="lm-new-order-button">
              <Plus className="h-4 w-4" />
              New Order
            </Link>
          </div>

          <p className="lm-sidebar-label">Workspace</p>

          <Links role={user?.role} />

          <div className="mt-auto">
            <div className="lm-sidebar-promo">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#b8ff00]/10 text-[#b8ff00]">
                <Truck className="h-5 w-5" />
              </div>

              <p className="text-lg font-bold leading-tight">
                On time.
                <br />
                <span className="text-[#b8ff00]">Every time.</span>
              </p>

              <p className="mt-2 text-xs leading-5 text-white/40">
                Reliable deliveries with complete shipment visibility.
              </p>
            </div>

            <button
              onClick={onLogout}
              className="mt-5 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/45 transition hover:bg-white/[0.04] hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* CONTENT */}
      <main className="lm-main">{children}</main>
    </div>
  );
};

export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 className="lm-page-title">{title}</h1>

      {subtitle ? (
        <p className="mt-2 max-w-2xl text-sm text-white/40">{subtitle}</p>
      ) : null}
    </div>

    {actions}
  </div>
);

export const StatCard = ({ label, value, tone = "default", testid }) => (
  <div
    data-testid={testid}
    className={`lm-stat-card ${
      tone === "alert" ? "lm-stat-alert" : ""
    }`}
  >
    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">
      {label}
    </p>

    <p className="mt-2 text-3xl font-black tracking-tight text-white">
      {value}
    </p>
  </div>
);

export const Empty = ({ title, hint, testid = "empty-state" }) => (
  <div
    data-testid={testid}
    className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-14 text-center"
  >
    <p className="text-base font-bold text-white">{title}</p>

    {hint ? (
      <p className="mt-2 text-sm text-white/40">{hint}</p>
    ) : null}
  </div>
);

export const Loading = ({ testid = "loading-state" }) => (
  <div data-testid={testid} className="space-y-3">
    {[0, 1, 2].map((i) => (
      <div
        key={i}
        className="h-14 animate-pulse rounded-xl border border-white/10 bg-white/[0.03]"
      />
    ))}
  </div>
);