import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { api, apiError } from "@/lib/api";
import { Loading, PageHeader, Shell } from "@/components/Shell";
import { AvailabilityBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";

export default function AdminAgents() {
  const [agents, setAgents] = useState(null);
  const [users, setUsers] = useState([]);

  const load = useCallback(() => {
    Promise.all([api.get("/admin/agents"), api.get("/admin/users")])
      .then(([a, u]) => {
        setAgents(a.data);
        setUsers(u.data);
      })
      .catch(() => setAgents([]));
  }, []);

  useEffect(load, [load]);

  const toggle = async (u) => {
    try {
      await api.patch(`/admin/users/${u.id}/active`, { active: !u.active });
      toast.success(`${u.name} ${u.active ? "deactivated" : "activated"}`);
      load();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  return (
    <Shell>
      <PageHeader title="Agents & Users" subtitle="Availability, zone coverage and simulated distance drive assignment." />

      {agents === null ? (
        <Loading />
      ) : (
        <>
          <div className="overflow-x-auto border border-border bg-card">
            <table data-testid="admin-agents-table" className="w-full min-w-[820px] text-sm">
              <thead className="border-b border-border bg-muted/60">
                <tr className="text-left font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5">Agent</th>
                  <th className="px-4 py-2.5">Zone</th>
                  <th className="px-4 py-2.5">Availability</th>
                  <th className="px-4 py-2.5">Sim. distance</th>
                  <th className="px-4 py-2.5">Priority</th>
                  <th className="px-4 py-2.5">Active load</th>
                  <th className="px-4 py-2.5">Delivered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {agents.map((a) => (
                  <tr key={a.id} data-testid={`agent-row-${a.id}`} className="transition-colors hover:bg-muted/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{a.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{a.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{a.zone}</td>
                    <td className="px-4 py-3"><AvailabilityBadge value={a.availability} /></td>
                    <td className="px-4 py-3 font-mono tabular-nums">{a.sim_distance_km} km</td>
                    <td className="px-4 py-3 font-mono tabular-nums">{a.priority}</td>
                    <td className="px-4 py-3 font-mono tabular-nums">{a.active_orders}</td>
                    <td className="px-4 py-3 font-mono tabular-nums">{a.delivered}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="mb-3 mt-8 font-heading text-lg font-bold">All users</h2>
          <div className="overflow-x-auto border border-border bg-card">
            <table data-testid="admin-users-table" className="w-full min-w-[700px] text-sm">
              <thead className="border-b border-border bg-muted/60">
                <tr className="text-left font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5">Name</th>
                  <th className="px-4 py-2.5">Email</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Zone</th>
                  <th className="px-4 py-2.5">State</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {users.map((u) => (
                  <tr key={u.id} data-testid={`user-row-${u.id}`} className="transition-colors hover:bg-muted/60">
                    <td className="px-4 py-3 font-semibold">{u.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{u.email}</td>
                    <td className="px-4 py-3 font-mono text-xs uppercase">{u.role}</td>
                    <td className="px-4 py-3 font-mono text-xs">{u.zone || "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`font-mono text-xs font-bold ${u.active ? "text-emerald-700" : "text-destructive"}`}>
                        {u.active ? "ACTIVE" : "DISABLED"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.role !== "admin" ? (
                        <Button size="sm" variant="outline" className="rounded-none" data-testid={`toggle-user-${u.id}`} onClick={() => toggle(u)}>
                          {u.active ? "Deactivate" : "Activate"}
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Shell>
  );
}
