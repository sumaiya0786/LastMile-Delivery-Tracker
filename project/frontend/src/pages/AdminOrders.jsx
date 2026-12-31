import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, apiError, inr, pretty, when } from "@/lib/api";
import { Empty, Loading, PageHeader, Shell } from "@/components/Shell";
import { StatusBadge } from "@/components/StatusBadge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ALL = "ALL";

export default function AdminOrders() {
  const [orders, setOrders] = useState(null);
  const [statuses, setStatuses] = useState([]);
  const [zones, setZones] = useState([]);
  const [agents, setAgents] = useState([]);
  const [error, setError] = useState("");
  const [f, setF] = useState({ status: ALL, zone: ALL, agent_id: ALL, search: "" });

  useEffect(() => {
    api.get("/meta/config").then((r) => {
      setStatuses(r.data.statuses);
      setZones(r.data.zones);
    }).catch(() => {});
    api.get("/admin/agents").then((r) => setAgents(r.data)).catch(() => {});
  }, []);

  const load = useCallback((signal) => {
    setError("");
    const params = {};
    if (f.status !== ALL) params.status = f.status;
    if (f.zone !== ALL) params.zone = f.zone;
    if (f.agent_id !== ALL) params.agent_id = f.agent_id;
    if (f.search.trim()) params.search = f.search.trim();
    api
      .get("/orders", { params, signal })
      .then((r) => { if (!signal.aborted) setOrders(r.data); })
      .catch((e) => {
        if (signal.aborted) return;
        setError(apiError(e));
        setOrders([]);
      });
  }, [f]);

  useEffect(() => {
    const controller = new AbortController();
    const t = setTimeout(() => load(controller.signal), 250);
    return () => { clearTimeout(t); controller.abort(); };
  }, [load]);

  const set = (k) => (v) => setF((prev) => ({ ...prev, [k]: v }));

  return (
    <Shell>
      <PageHeader title="All Orders" subtitle="Filter by status, zone, agent or tracking ID." />

      <div className="mb-5 grid gap-3 border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Status</p>
          <Select value={f.status} onValueChange={set("status")}>
            <SelectTrigger data-testid="filter-status-select" className="rounded-none"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value={ALL}>All statuses</SelectItem>
              {statuses.map((s) => (
                <SelectItem key={s} value={s} data-testid={`filter-status-${s}`}>{pretty(s)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Destination zone</p>
          <Select value={f.zone} onValueChange={set("zone")}>
            <SelectTrigger data-testid="filter-zone-select" className="rounded-none"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All zones</SelectItem>
              {zones.map((z) => (
                <SelectItem key={z.code} value={z.code} data-testid={`filter-zone-${z.code}`}>{z.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Agent</p>
          <Select value={f.agent_id} onValueChange={set("agent_id")}>
            <SelectTrigger data-testid="filter-agent-select" className="rounded-none"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All agents</SelectItem>
              <SelectItem value="unassigned" data-testid="filter-agent-unassigned">Unassigned</SelectItem>
              {agents.map((a) => (
                <SelectItem key={a.id} value={a.id} data-testid={`filter-agent-${a.id}`}>{a.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="lg:col-span-2">
          <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Search</p>
          <div className="flex gap-2">
            <Input data-testid="filter-search-input" placeholder="Tracking ID, customer or receiver"
              value={f.search} onChange={(e) => set("search")(e.target.value)} className="rounded-none" />
            <Button variant="outline" className="rounded-none" data-testid="filter-reset-button"
              onClick={() => setF({ status: ALL, zone: ALL, agent_id: ALL, search: "" })}>
              Reset
            </Button>
          </div>
        </div>
      </div>

      {error ? <p className="mb-3 text-sm text-destructive">{error}</p> : null}

      {orders === null ? (
        <Loading />
      ) : orders.length === 0 ? (
        <Empty title="No orders match these filters" hint="Try resetting the filters." testid="admin-orders-filtered-empty" />
      ) : (
        <div className="overflow-x-auto border border-border bg-card">
          <table data-testid="admin-orders-table" className="w-full min-w-[900px] text-sm">
            <thead className="border-b border-border bg-muted/60">
              <tr className="text-left font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2.5">Tracking</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5">Route</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Agent</th>
                <th className="px-4 py-2.5">Attempts</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
                <th className="px-4 py-2.5">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {orders.map((o) => (
                <tr key={o.id} data-testid={`admin-order-row-${o.tracking_id}`} className="transition-colors hover:bg-muted/60">
                  <td className="px-4 py-3">
                    <Link to={`/orders/${o.id}`} data-testid={`admin-order-link-${o.tracking_id}`} className="font-mono font-semibold underline decoration-dotted">
                      {o.tracking_id}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{o.customer_name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{o.origin_area} → {o.destination_area}</td>
                  <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                  <td className="px-4 py-3 text-muted-foreground">{o.agent_name || "—"}</td>
                  <td className="px-4 py-3 font-mono text-xs">{o.attempt_count}/2</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{inr(o.total_amount)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{when(o.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}
