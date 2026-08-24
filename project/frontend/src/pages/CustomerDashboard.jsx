import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { api, apiError, inr, when } from "@/lib/api";
import { Empty, Loading, PageHeader, Shell, StatCard } from "@/components/Shell";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";

export default function CustomerDashboard() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/orders")
      .then((r) => setOrders(r.data))
      .catch((e) => {
        setError(apiError(e));
        setOrders([]);
      });
  }, []);

  const count = (fn) => (orders || []).filter(fn).length;

  return (
    <Shell>
      <PageHeader
        title="My Orders"
        subtitle="Track every shipment, price breakdown and status change."
        actions={
          <Button asChild className="rounded-none" data-testid="new-order-button">
            <Link to="/customer/new">
              <Plus className="mr-1.5 h-4 w-4" /> New order
            </Link>
          </Button>
        }
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard testid="stat-total" label="Total orders" value={orders?.length ?? "—"} />
        <StatCard
          testid="stat-in-flight"
          label="In progress"
          value={count((o) => !["DELIVERED", "CANCELLED", "RETURNED"].includes(o.status))}
        />
        <StatCard testid="stat-delivered" label="Delivered" value={count((o) => o.status === "DELIVERED")} />
        <StatCard
          testid="stat-exceptions"
          label="Exceptions"
          tone="alert"
          value={count((o) => ["DAMAGED", "LOST", "ADDRESS_EXCEPTION", "FAILED_ATTEMPT"].includes(o.status))}
        />
      </div>

      {error ? (
        <p data-testid="orders-error" className="mb-4 border-l-2 border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {orders === null ? (
        <Loading />
      ) : orders.length === 0 ? (
        <Empty title="No orders yet" hint="Create your first shipment to see live pricing and tracking." />
      ) : (
        <div className="overflow-x-auto border border-border bg-card">
          <table data-testid="customer-orders-table" className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-border bg-muted/60">
              <tr className="text-left font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2.5">Tracking</th>
                <th className="px-4 py-2.5">Route</th>
                <th className="px-4 py-2.5">Package</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Agent</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
                <th className="px-4 py-2.5">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {orders.map((o) => (
                <tr key={o.id} data-testid={`order-row-${o.tracking_id}`} className="transition-colors hover:bg-muted/60">
                  <td className="px-4 py-3">
                    <Link
                      to={`/orders/${o.id}`}
                      data-testid={`order-link-${o.tracking_id}`}
                      className="font-mono font-semibold underline decoration-dotted"
                    >
                      {o.tracking_id}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {o.origin_area} → {o.destination_area}
                    <span className="ml-1.5 font-mono text-[10px] uppercase">
                      {o.origin_zone}/{o.destination_zone}
                    </span>
                  </td>
                  <td className="px-4 py-3">{o.package_description}</td>
                  <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                  <td className="px-4 py-3 text-muted-foreground">{o.agent_name || "—"}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{inr(o.total_amount)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{when(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}
