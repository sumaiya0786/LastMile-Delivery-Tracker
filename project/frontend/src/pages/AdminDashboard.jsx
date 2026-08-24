import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, inr, when } from "@/lib/api";
import { Empty, Loading, PageHeader, Shell, StatCard } from "@/components/Shell";
import { StatusBadge } from "@/components/StatusBadge";

const Queue = ({ title, rows, testid, hint }) => (
  <section className="border border-border bg-card">
    <div className="flex items-center justify-between border-b border-border bg-muted/60 px-4 py-2.5">
      <p className="font-heading text-sm font-bold uppercase tracking-wider">{title}</p>
      <span className="font-mono text-xs text-muted-foreground">{rows.length}</span>
    </div>
    {rows.length === 0 ? (
      <p data-testid={`${testid}-empty`} className="px-4 py-8 text-center text-sm text-muted-foreground">{hint}</p>
    ) : (
      <ul data-testid={testid} className="divide-y divide-border/70">
        {rows.slice(0, 6).map((o) => (
          <li key={o.id} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60">
            <Link to={`/orders/${o.id}`} data-testid={`queue-link-${o.tracking_id}`} className="font-mono text-sm font-semibold underline decoration-dotted">
              {o.tracking_id}
            </Link>
            <span className="text-xs text-muted-foreground">{o.destination_area}</span>
            <StatusBadge status={o.status} className="ml-auto" />
            <span className="hidden font-mono text-xs tabular-nums text-muted-foreground sm:inline">{inr(o.total_amount)}</span>
          </li>
        ))}
      </ul>
    )}
  </section>
);

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState(null);

  useEffect(() => {
    Promise.all([api.get("/admin/stats"), api.get("/orders")])
      .then(([s, o]) => {
        setStats(s.data);
        setOrders(o.data);
      })
      .catch(() => setOrders([]));
  }, []);

  const f = (fn) => (orders || []).filter(fn);

  return (
    <Shell>
      <PageHeader title="Operations Overview" subtitle="Pending actions and exceptions first." />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard testid="admin-stat-awaiting" label="Awaiting confirmation" tone="warn" value={stats?.awaiting_confirmation ?? "—"} />
        <StatCard testid="admin-stat-pending-assignment" label="Pending assignment" tone="warn" value={stats?.pending_assignment ?? "—"} />
        <StatCard testid="admin-stat-exceptions" label="Open exceptions" tone="alert" value={stats?.exceptions ?? "—"} />
        <StatCard testid="admin-stat-in-flight" label="In flight" value={stats?.in_flight ?? "—"} />
        <StatCard testid="admin-stat-delivered" label="Delivered" value={stats?.delivered ?? "—"} />
        <StatCard testid="admin-stat-total" label="Total orders" value={stats?.total_orders ?? "—"} />
        <StatCard testid="admin-stat-agents" label="Agents available" value={stats ? `${stats.agents_available}/${stats.agents_total}` : "—"} />
        <StatCard testid="admin-stat-review" label="Needs review" tone="alert" value={stats?.needs_review ?? "—"} />
      </div>

      {orders === null ? (
        <Loading />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Queue title="Awaiting confirmation" testid="queue-awaiting" hint="Nothing to confirm." rows={f((o) => o.status === "CREATED")} />
          <Queue title="Pending assignment" testid="queue-pending" hint="All orders are assigned." rows={f((o) => o.status === "PENDING_ASSIGNMENT")} />
          <Queue
            title="Exceptions & reviews"
            testid="queue-exceptions"
            hint="No open exceptions."
            rows={f((o) => ["DAMAGED", "LOST", "ADDRESS_EXCEPTION", "CANCELLATION_REQUESTED", "FAILED_ATTEMPT"].includes(o.status) || o.needs_admin_review)}
          />
        </div>
      )}

      <section className="mt-8">
        <h2 className="mb-3 font-heading text-lg font-bold">Recent activity</h2>
        {orders === null ? (
          <Loading testid="recent-loading" />
        ) : orders.length === 0 ? (
          <Empty title="No orders yet" testid="admin-orders-empty" />
        ) : (
          <div className="overflow-x-auto border border-border bg-card">
            <table data-testid="admin-recent-table" className="w-full min-w-[760px] text-sm">
              <thead className="border-b border-border bg-muted/60">
                <tr className="text-left font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5">Tracking</th>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-4 py-2.5">Route</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Agent</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {orders.slice(0, 10).map((o) => (
                  <tr key={o.id} className="transition-colors hover:bg-muted/60">
                    <td className="px-4 py-3">
                      <Link to={`/orders/${o.id}`} className="font-mono font-semibold underline decoration-dotted">{o.tracking_id}</Link>
                    </td>
                    <td className="px-4 py-3">{o.customer_name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{o.origin_zone} → {o.destination_zone}</td>
                    <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                    <td className="px-4 py-3 text-muted-foreground">{o.agent_name || "—"}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{inr(o.total_amount)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{when(o.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Shell>
  );
}
