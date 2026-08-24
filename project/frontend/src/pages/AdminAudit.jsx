import { useEffect, useState } from "react";
import { api, when } from "@/lib/api";
import { Empty, Loading, PageHeader, Shell } from "@/components/Shell";
import { StatusBadge } from "@/components/StatusBadge";

export default function AdminAudit() {
  const [rows, setRows] = useState(null);

  useEffect(() => {
    api.get("/admin/audit", { params: { limit: 150 } }).then((r) => setRows(r.data)).catch(() => setRows([]));
  }, []);

  return (
    <Shell>
      <PageHeader title="Audit Log" subtitle="Immutable record of every status change, assignment and override." />
      {rows === null ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty title="No audit events yet" testid="audit-empty" />
      ) : (
        <div className="overflow-x-auto border border-border bg-card">
          <table data-testid="audit-table" className="w-full min-w-[900px] text-sm">
            <thead className="border-b border-border bg-muted/60">
              <tr className="text-left font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Transition</th>
                <th className="px-4 py-2.5">Reason</th>
                <th className="px-4 py-2.5">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {rows.map((e) => (
                <tr key={e.id} data-testid={`audit-row-${e.id}`} className="transition-colors hover:bg-muted/60">
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{when(e.created_at)}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{e.actor_name || "System"}</p>
                    <p className="font-mono text-[10px] uppercase text-muted-foreground">{e.actor_role}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {e.from_status ? <span className="font-mono text-[10px] text-muted-foreground">{e.from_status} →</span> : null}
                      <StatusBadge status={e.to_status} />
                    </div>
                  </td>
                  <td className="px-4 py-3 max-w-[220px] text-muted-foreground">{e.reason || "—"}</td>
                  <td className="px-4 py-3">
                    <pre className="max-w-[280px] overflow-x-auto font-mono text-[10px] text-muted-foreground">
                      {Object.keys(e.metadata || {}).length ? JSON.stringify(e.metadata) : "—"}
                    </pre>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}
