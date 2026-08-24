import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api, apiError, inr, when } from "@/lib/api";
import { Empty, Loading, PageHeader, Shell, StatCard } from "@/components/Shell";
import { AvailabilityBadge, StatusBadge } from "@/components/StatusBadge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ACTIVE = ["ASSIGNED", "PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY", "RESCHEDULED", "FAILED_ATTEMPT", "ADDRESS_EXCEPTION"];

export default function AgentDashboard() {
  const [orders, setOrders] = useState(null);
  const [stats, setStats] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    Promise.all([api.get("/orders"), api.get("/agent/stats")])
      .then(([o, s]) => {
        setOrders(o.data);
        setStats(s.data);
      })
      .catch(() => setOrders([]));
  }, []);

  useEffect(load, [load]);

  const setAvailability = async (v) => {
    setBusy(true);
    try {
      await api.patch("/agent/availability", { availability: v });
      toast.success(`You are now ${v.toLowerCase()}`);
      load();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const active = (orders || []).filter((o) => ACTIVE.includes(o.status));
  const done = (orders || []).filter((o) => !ACTIVE.includes(o.status));

  const Table = ({ rows, testid }) => (
    <div className="overflow-x-auto border border-border bg-card">
      <table data-testid={testid} className="w-full min-w-[720px] text-sm">
        <thead className="border-b border-border bg-muted/60">
          <tr className="text-left font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            <th className="px-4 py-2.5">Tracking</th>
            <th className="px-4 py-2.5">Destination</th>
            <th className="px-4 py-2.5">Receiver</th>
            <th className="px-4 py-2.5">Status</th>
            <th className="px-4 py-2.5">Pay</th>
            <th className="px-4 py-2.5 text-right">Amount</th>
            <th className="px-4 py-2.5">Updated</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {rows.map((o) => (
            <tr key={o.id} data-testid={`agent-order-row-${o.tracking_id}`} className="transition-colors hover:bg-muted/60">
              <td className="px-4 py-3">
                <Link to={`/orders/${o.id}`} data-testid={`agent-order-link-${o.tracking_id}`} className="font-mono font-semibold underline decoration-dotted">
                  {o.tracking_id}
                </Link>
              </td>
              <td className="px-4 py-3">
                {o.destination_area}
                <span className="ml-1.5 font-mono text-[10px] uppercase text-muted-foreground">{o.destination_zone}</span>
              </td>
              <td className="px-4 py-3 text-muted-foreground">{o.receiver_name}</td>
              <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
              <td className="px-4 py-3 font-mono text-xs">{o.payment_mode}</td>
              <td className="px-4 py-3 text-right font-mono tabular-nums">{inr(o.total_amount)}</td>
              <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{when(o.updated_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <Shell>
      <PageHeader
        title="My Deliveries"
        subtitle="Advance each delivery through legal statuses only."
        actions={
          <div className="flex items-center gap-3">
            <AvailabilityBadge value={stats?.availability} />
            <Select value={stats?.availability || "OFFLINE"} onValueChange={setAvailability} disabled={busy}>
              <SelectTrigger data-testid="availability-select" className="w-[150px] rounded-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="AVAILABLE" data-testid="availability-available">Available</SelectItem>
                <SelectItem value="BUSY" data-testid="availability-busy">Busy</SelectItem>
                <SelectItem value="OFFLINE" data-testid="availability-offline">Offline</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard testid="agent-stat-active" label="Active deliveries" value={stats?.active ?? "—"} />
        <StatCard testid="agent-stat-delivered" label="Delivered" value={stats?.delivered ?? "—"} />
        <StatCard testid="agent-stat-exceptions" label="Exceptions" tone="alert" value={stats?.exceptions ?? "—"} />
        <StatCard testid="agent-stat-zone" label="Base zone" value={stats?.zone || "—"} />
      </div>

      {orders === null ? (
        <Loading />
      ) : (
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 font-heading text-lg font-bold">Active queue</h2>
            {active.length ? <Table rows={active} testid="agent-active-table" /> : <Empty title="No active deliveries" hint="Set yourself available to receive assignments." testid="agent-active-empty" />}
          </section>
          <section>
            <h2 className="mb-3 font-heading text-lg font-bold">Closed &amp; historical</h2>
            {done.length ? <Table rows={done} testid="agent-closed-table" /> : <Empty title="Nothing closed yet" testid="agent-closed-empty" />}
          </section>
        </div>
      )}
    </Shell>
  );
}
