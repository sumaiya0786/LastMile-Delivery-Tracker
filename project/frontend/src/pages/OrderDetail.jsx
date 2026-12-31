import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  KeyRound,
  MapPin,
  Package,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { api, apiError, inr, pretty, when } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Empty, Loading, PageHeader, Shell } from "@/components/Shell";
import { StatusBadge } from "@/components/StatusBadge";
import { PriceBreakdown } from "@/components/PriceBreakdown";
import { Timeline } from "@/components/Timeline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const REASON_REQUIRED = new Set([
  "CANCELLED",
  "CANCELLATION_REQUESTED",
  "FAILED_ATTEMPT",
  "ADDRESS_EXCEPTION",
  "DAMAGED",
  "LOST",
  "RETURNED",
  "RESCHEDULED",
  "PENDING_ASSIGNMENT",
]);

const EXCEPTION = new Set([
  "DAMAGED",
  "LOST",
  "ADDRESS_EXCEPTION",
  "FAILED_ATTEMPT",
  "CANCELLATION_REQUESTED",
]);

const display = (value) => {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
};

const Field = ({ label, value, mono = false, wide = false }) => (
  <div className={wide ? "sm:col-span-2" : ""}>
    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
      {label}
    </p>
    <p
      className={`mt-1 break-words text-sm leading-5 text-foreground ${
        mono ? "font-mono" : ""
      }`}
    >
      {display(value)}
    </p>
  </div>
);

const InfoCard = ({ icon: Icon, label, children, className = "" }) => (
  <div
    className={`border border-border bg-card/95 p-4 shadow-[0_8px_30px_rgba(0,0,0,0.18)] ${className}`}
  >
    <div className="mb-3 flex items-center gap-2">
      {Icon ? <Icon className="h-4 w-4 text-[#b7ff00]" /> : null}
      <p className="font-heading text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </p>
    </div>
    {children}
  </div>
);

const NeonButton = ({ children, className = "", ...props }) => (
  <Button
    {...props}
    className={`w-full rounded-md border border-[#b7ff00] bg-[#b7ff00] font-bold text-black shadow-[0_0_14px_rgba(183,255,0,0.28)] transition-all hover:bg-[#c7ff33] hover:text-black hover:shadow-[0_0_22px_rgba(183,255,0,0.48)] disabled:border-[#667000] disabled:bg-[#667000] disabled:text-black disabled:shadow-none ${className}`}
  >
    {children}
  </Button>
);

export default function OrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const role = user?.role;

  const [order, setOrder] = useState(null);
  const [history, setHistory] = useState([]);
  const [areas, setAreas] = useState([]);
  const [agents, setAgents] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [dlg, setDlg] = useState(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [otp, setOtp] = useState("");
  const [schedDate, setSchedDate] = useState("");
  const [newArea, setNewArea] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [agentId, setAgentId] = useState("");

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setError("");
    try {
      const [o, h] = await Promise.all([
        api.get(`/orders/${id}`),
        api.get(`/orders/${id}/history`),
      ]);

      setOrder(o.data);
      setHistory(h.data);
      if (!quiet) {
        setNewArea(o.data.destination_area);
        setNewAddress(o.data.delivery_address);
      }
    } catch (e) {
      if (!quiet) { setError(apiError(e)); setOrder(false); }
    }
  }, [id]);

  useEffect(() => {
    load();

    api
      .get("/meta/config")
      .then((r) => setAreas(r.data.areas || []))
      .catch(() => {});

    if (role === "admin") {
      api
        .get("/admin/agents")
        .then((r) => setAgents(r.data || []))
        .catch(() => {});
    }
  }, [load, role]);

  useEffect(() => {
    if (busy || dlg) return;
    const timer = setInterval(() => {
      if (!document.hidden) load(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [busy, dlg, load]);

  const openDlg = (kind, to_status = null) => {
    setReason("");
    setNote("");
    setOtp("");
    setDlg({ kind, to_status });
  };

  const run = async (fn, successMsg) => {
    setBusy(true);
    try {
      await fn();
      toast.success(successMsg);
      setDlg(null);
      await load();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const submitDialog = () => {
    const k = dlg.kind;

    if (k === "transition") {
      if (
        REASON_REQUIRED.has(dlg.to_status) &&
        reason.trim().length < 3
      ) {
        return toast.error("A reason is required for this action");
      }

      if (
        dlg.to_status === "DELIVERED" &&
        otp.trim().length !== 6
      ) {
        return toast.error("Enter the 6-digit delivery OTP");
      }

      return run(
        () =>
          api.post(`/orders/${id}/transition`, {
            to_status: dlg.to_status,
            reason: reason || null,
            note: note || null,
            otp: otp || null,
          }),
        `Order moved to ${pretty(dlg.to_status)}`
      );
    }

    if (k === "cancel") {
      if (reason.trim().length < 3) {
        return toast.error("Please provide a cancellation reason");
      }

      return run(
        () => api.post(`/orders/${id}/cancel`, { reason }),
        "Cancellation processed"
      );
    }

    if (k === "reschedule") {
      if (!schedDate) {
        return toast.error("Pick a new delivery date");
      }

      if (reason.trim().length < 3) {
        return toast.error("Please provide a reason");
      }

      return run(
        () =>
          api.post(`/orders/${id}/reschedule`, {
            scheduled_date: schedDate,
            reason,
          }),
        "Delivery rescheduled"
      );
    }

    if (k === "address") {
      if (reason.trim().length < 3) {
        return toast.error("Please provide a reason");
      }

      return run(
        () =>
          api.post(`/orders/${id}/address`, {
            destination_area: newArea,
            delivery_address: newAddress,
            reason,
          }),
        "Delivery address updated"
      );
    }

    if (k === "assign") {
      if (!agentId) {
        return toast.error("Select an agent");
      }

      return run(
        () =>
          api.post(`/admin/orders/${id}/assign`, {
            agent_id: agentId,
            reason: reason || "Manual assignment",
          }),
        "Agent assigned"
      );
    }

    if (k === "override") {
      if (reason.trim().length < 5) {
        return toast.error(
          "Override requires a justification (min 5 chars)"
        );
      }

      if (!dlg.to_status) {
        return toast.error("Select a target status");
      }

      return run(
        () =>
          api.post(`/admin/orders/${id}/override`, {
            to_status: dlg.to_status,
            reason,
          }),
        "Override applied"
      );
    }
  };

  if (order === null) {
    return (
      <Shell>
        <Loading />
      </Shell>
    );
  }

  if (order === false) {
    return (
      <Shell>
        <Empty
          title="Order not available"
          hint={error}
          testid="order-not-found"
        />
      </Shell>
    );
  }

  const allowed = order.allowed_transitions || [];
  const canCancel =
    role !== "agent" && (allowed.includes("CANCELLED") || allowed.includes("CANCELLATION_REQUESTED"));

  const showOtp = role === "customer" && Boolean(order.otp);
  const isB2B = order.order_type === "B2B";

  return (
    <Shell>
      <div className="mx-auto w-full max-w-[1500px]">
        <PageHeader
          title={
            <span className="font-mono tracking-tight">
              {order.tracking_id}
            </span>
          }
          subtitle={
            <span className="flex flex-wrap items-center gap-1.5">
              <span>{display(order.origin_area)}</span>
              <ArrowRight className="h-3.5 w-3.5" />
              <span>{display(order.destination_area)}</span>
              <span className="text-muted-foreground">·</span>
              <span>{display(order.package_description)}</span>
            </span>
          }
          actions={
            <div className="flex items-center gap-2">
              <StatusBadge
                status={order.status}
                className="px-3 py-1 text-xs"
              />
              <Button
                variant="outline"
                size="sm"
                className="rounded-md"
                onClick={load}
                data-testid="refresh-order-button"
                title="Refresh order"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
          }
        />

        {EXCEPTION.has(order.status) ? (
          <div
            data-testid="exception-banner"
            className="mb-6 flex items-start gap-3 border border-destructive/30 border-l-4 border-l-destructive bg-destructive/10 px-4 py-3"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <div>
              <p className="text-sm font-bold text-destructive">
                Exception: {pretty(order.status)}
              </p>
              <p className="mt-1 text-sm text-destructive/90">
                {order.status === "DAMAGED" ||
                order.status === "LOST"
                  ? "Normal transitions are frozen until an admin resolves this case."
                  : order.status === "ADDRESS_EXCEPTION"
                  ? "The delivery address must be corrected before delivery can resume."
                  : order.status === "CANCELLATION_REQUESTED"
                  ? "Cancellation after pickup is awaiting admin approval."
                  : `Delivery attempt ${order.attempt_count} of 2 failed.`}
              </p>
            </div>
          </div>
        ) : null}

        {order.needs_admin_review && role === "admin" ? (
          <div
            data-testid="admin-review-banner"
            className="mb-6 border border-amber-500/30 border-l-4 border-l-amber-500 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-200"
          >
            This order is flagged for admin review.
          </div>
        ) : null}

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <main className="min-w-0 space-y-6">
            <section className="border border-border bg-card/95 p-5 shadow-[0_8px_30px_rgba(0,0,0,0.16)] md:p-6">
              <div className="mb-5 flex items-center justify-between gap-4 border-b border-border pb-4">
                <div>
                  <h2 className="font-heading text-lg font-bold">
                    Shipment details
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Complete delivery information for this shipment.
                  </p>
                </div>

                <div className="hidden items-center gap-2 sm:flex">
                  <span className="rounded-full border border-border px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {order.origin_zone || "—"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#b7ff00]" />
                  <span className="rounded-full border border-border px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {order.destination_zone || "—"}
                  </span>
                </div>
              </div>

              <div className="grid gap-x-6 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                <Field
                  label="Customer"
                  value={order.customer_name}
                />
                <Field
                  label="Agent"
                  value={order.agent_name}
                />
                <Field
                  label="Payment mode"
                  value={pretty(order.payment_mode)}
                  mono
                />

                <Field
                  label="Origin"
                  value={`${display(order.origin_area)} (${display(
                    order.origin_zone
                  )})`}
                />
                <Field
                  label="Destination"
                  value={`${display(
                    order.destination_area
                  )} (${display(order.destination_zone)})`}
                />
                <Field
                  label="Order amount"
                  value={inr(order.total_amount)}
                  mono
                />

                <Field
                  label="Pickup address"
                  value={order.pickup_address}
                  wide
                />
                <Field
                  label="Delivery address"
                  value={order.delivery_address}
                  wide
                />

                <Field
                  label="Receiver"
                  value={`${display(order.receiver_name)} · ${display(
                    order.receiver_phone
                  )}`}
                />
                <Field
                  label="Dimensions"
                  value={`${display(order.length_cm)} × ${display(
                    order.width_cm
                  )} × ${display(order.height_cm)} cm`}
                  mono
                />
                <Field
                  label="Actual weight"
                  value={`${display(order.actual_weight_kg)} kg`}
                  mono
                />

                <Field
                  label="Attempts"
                  value={`${display(order.attempt_count)} / 2`}
                  mono
                />
                <Field
                  label="Rescheduled"
                  value={`${display(
                    order.reschedule_count
                  )} time(s)`}
                  mono
                />
                <Field
                  label="Scheduled date"
                  value={order.scheduled_date}
                  mono
                />

                <Field
                  label="Created"
                  value={when(order.created_at)}
                  mono
                />
                <Field
                  label="Last update"
                  value={when(order.updated_at)}
                  mono
                />
                <Field
                  label="Delivered"
                  value={when(order.delivered_at)}
                  mono
                />
              </div>
            </section>

            <section className="border border-border bg-card/95 p-5 shadow-[0_8px_30px_rgba(0,0,0,0.16)] md:p-6">
              <div className="mb-5 flex items-start justify-between gap-4 border-b border-border pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Clock3 className="h-4 w-4 text-[#b7ff00]" />
                    <h2 className="font-heading text-lg font-bold">
                      Status & audit history
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Immutable record of actor, timestamp, transition,
                    reason and metadata.
                  </p>
                </div>

                <span className="shrink-0 rounded-full border border-border px-3 py-1 font-mono text-[10px] text-muted-foreground">
                  {history.length} event{history.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="rounded-md border border-border/70 bg-background/40 p-3 md:p-4">
                <Timeline events={history} />
              </div>

              {history.length > 0 ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <InfoCard icon={CheckCircle2} label="Current status">
                    <p className="text-sm font-bold">
                      {pretty(order.status)}
                    </p>
                  </InfoCard>

                  <InfoCard icon={UserRound} label="Customer">
                    <p className="truncate text-sm font-bold">
                      {display(order.customer_name)}
                    </p>
                  </InfoCard>

                  <InfoCard icon={CalendarDays} label="Last update">
                    <p className="text-sm font-bold">
                      {when(order.updated_at)}
                    </p>
                  </InfoCard>
                </div>
              ) : (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No audit events are available for this order.
                </div>
              )}
            </section>
          </main>

          <aside className="space-y-6 xl:sticky xl:top-24">
            {showOtp ? (
              <section
                data-testid="otp-card"
                className="border border-[#b7ff00]/30 bg-card/95 p-5 shadow-[0_8px_30px_rgba(0,0,0,0.2)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="rounded-md border border-[#b7ff00]/30 bg-[#b7ff00]/10 p-2">
                      <KeyRound className="h-4 w-4 text-[#b7ff00]" />
                    </div>
                    <div>
                      <p className="font-heading text-sm font-bold uppercase tracking-wider">
                        Delivery OTP
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Required at handover
                      </p>
                    </div>
                  </div>
                </div>

                <p
                  data-testid="order-otp"
                  className="mt-5 rounded-md border border-border bg-background px-4 py-3 text-center font-mono text-3xl font-black tracking-[0.32em] text-[#b7ff00] shadow-inner"
                >
                  {display(order.otp)}
                </p>

                <p className="mt-2 text-center text-xs text-muted-foreground">
                  Share with the agent only at handover.
                </p>
              </section>
            ) : null}

            <section className="border border-border bg-card/95 p-5 shadow-[0_8px_30px_rgba(0,0,0,0.16)]">
              <div className="mb-4 flex items-center justify-between border-b border-border pb-4">
                <div>
                  <h2 className="font-heading text-sm font-bold uppercase tracking-wider">
                    Actions
                  </h2>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Available actions for your role
                  </p>
                </div>
                <span className="rounded-full border border-border px-2.5 py-1 font-mono text-[10px] uppercase">
                  {display(role)}
                </span>
              </div>

              <div className="space-y-2.5">
                {role === "admin" && order.status === "CREATED" ? (
                  <NeonButton
                    data-testid="admin-confirm-button"
                    onClick={() =>
                      run(
                        () =>
                          api.post(`/admin/orders/${id}/confirm`),
                        "Order confirmed"
                      )
                    }
                    disabled={busy}
                  >
                    Confirm order
                  </NeonButton>
                ) : null}

                {role === "admin" &&
                ["CONFIRMED", "PENDING_ASSIGNMENT"].includes(
                  order.status
                ) ? (
                  <NeonButton
                    data-testid="admin-auto-assign-button"
                    onClick={() =>
                      run(
                        () =>
                          api.post(
                            `/admin/orders/${id}/auto-assign`
                          ),
                        "Assignment engine executed"
                      )
                    }
                    disabled={busy}
                  >
                    Run assignment engine
                  </NeonButton>
                ) : null}

                {role === "admin" &&
                ["CONFIRMED", "PENDING_ASSIGNMENT", "ASSIGNED"].includes(
                  order.status
                ) ? (
                  <Button
                    data-testid="admin-manual-assign-button"
                    variant="outline"
                    className="w-full rounded-md"
                    onClick={() => openDlg("assign")}
                  >
                    Assign manually
                  </Button>
                ) : null}

                {allowed
                  .filter(
                    (s) => !["ASSIGNED", "RESCHEDULED", "CONFIRMED"].includes(s) && !(s === "CANCELLED" && role !== "admin")
                  )
                  .map((s) => (
                    <Button
                      key={s}
                      data-testid={`transition-button-${s}`}
                      variant={
                        [
                          "DAMAGED",
                          "LOST",
                          "FAILED_ATTEMPT",
                          "ADDRESS_EXCEPTION",
                          "CANCELLED",
                        ].includes(s)
                          ? "destructive"
                          : "default"
                      }
                      className="w-full rounded-md"
                      disabled={busy}
                      onClick={() => openDlg("transition", s)}
                    >
                      {s === "DELIVERED"
                        ? "Complete delivery (OTP)"
                        : `Mark ${pretty(s)}`}
                    </Button>
                  ))}

                {role !== "agent" &&
                [
                  "CREATED",
                  "CONFIRMED",
                  "PENDING_ASSIGNMENT",
                  "ASSIGNED",
                  "ADDRESS_EXCEPTION",
                ].includes(order.status) ? (
                  <Button
                    data-testid="update-address-button"
                    variant="outline"
                    className="w-full rounded-md"
                    onClick={() => openDlg("address")}
                  >
                    Update delivery address
                  </Button>
                ) : null}

                {allowed.includes("RESCHEDULED") ? (
                  <Button
                    data-testid="reschedule-button"
                    variant="outline"
                    className="w-full rounded-md"
                    onClick={() => openDlg("reschedule")}
                  >
                    Reschedule delivery
                  </Button>
                ) : null}

                {canCancel ? (
                  <Button
                    data-testid="cancel-order-button"
                    variant="outline"
                    className="w-full rounded-md border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => openDlg("cancel")}
                  >
                    {role === "customer" &&
                    ![
                      "CREATED",
                      "CONFIRMED",
                      "PENDING_ASSIGNMENT",
                    ].includes(order.status)
                      ? "Request cancellation"
                      : "Cancel order"}
                  </Button>
                ) : null}

                {role === "admin" && !["DELIVERED", "CANCELLED", "RETURNED"].includes(order.status) ? (
                  <Button
                    data-testid="admin-override-button"
                    variant="secondary"
                    className="w-full rounded-md"
                    onClick={() => openDlg("override")}
                  >
                    Admin override
                  </Button>
                ) : null}

                {allowed.length === 0 && role !== "admin" ? (
                  <div
                    data-testid="no-actions-available"
                    className="rounded-md border border-border bg-background/40 p-3 text-sm text-muted-foreground"
                  >
                    No actions available for your role at this stage.
                  </div>
                ) : null}
              </div>
            </section>

            {order.order_type ? (
              <section
                className={`border p-4 ${
                  isB2B
                    ? "border-[#b7ff00]/30 bg-[#b7ff00]/5"
                    : "border-border bg-card/95"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                      Order type
                    </p>
                    <p className="mt-1 text-sm font-bold">
                      {isB2B
                        ? "B2B · Business to Business"
                        : "B2C · Business to Customer"}
                    </p>
                  </div>
                  {isB2B ? (
                    <span className="rounded-full border border-[#b7ff00]/40 bg-[#b7ff00]/10 px-3 py-1 font-mono text-[10px] font-bold text-[#b7ff00]">
                      20% DISCOUNT
                    </span>
                  ) : null}
                </div>
              </section>
            ) : null}

            <PriceBreakdown b={order.price_breakdown} compact />
          </aside>
        </div>
      </div>

      <Dialog
        open={!!dlg}
        onOpenChange={(o) => !o && setDlg(null)}
      >
        <DialogContent
          data-testid="action-dialog"
          className="rounded-md border-border bg-card"
        >
          <DialogHeader>
            <DialogTitle className="font-heading">
              {dlg?.kind === "transition"
                ? `Move to ${pretty(dlg.to_status)}`
                : dlg?.kind === "assign"
                ? "Assign agent manually"
                : dlg?.kind === "override"
                ? "Admin override"
                : dlg?.kind === "address"
                ? "Update delivery address"
                : dlg?.kind === "reschedule"
                ? "Reschedule delivery"
                : "Cancel order"}
            </DialogTitle>
            <DialogDescription>
              Every action is recorded in the immutable audit history.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {dlg?.kind === "transition" &&
            dlg.to_status === "DELIVERED" ? (
              <div>
                <Label htmlFor="otp">
                  Delivery OTP (6 digits)
                </Label>
                <Input
                  id="otp"
                  data-testid="otp-input"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, ""))
                  }
                  className="mt-1.5 rounded-md font-mono tracking-[0.3em]"
                />
              </div>
            ) : null}

            {dlg?.kind === "assign" ? (
              <div>
                <Label>Agent</Label>
                <Select
                  value={agentId}
                  onValueChange={setAgentId}
                >
                  <SelectTrigger
                    data-testid="assign-agent-select"
                    className="mt-1.5 rounded-md"
                  >
                    <SelectValue placeholder="Select an agent" />
                  </SelectTrigger>
                  <SelectContent>
                    {agents.map((a) => (
                      <SelectItem
                        key={a.id}
                        value={a.id}
                        data-testid={`assign-agent-option-${a.id}`}
                      >
                        {a.name} · {a.zone} · {a.availability} ·{" "}
                        {a.sim_distance_km} km
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            {dlg?.kind === "override" ? (
              <div>
                <Label>Target status</Label>
                <Select
                  value={dlg.to_status || ""}
                  onValueChange={(v) =>
                    setDlg({ ...dlg, to_status: v })
                  }
                >
                  <SelectTrigger
                    data-testid="override-status-select"
                    className="mt-1.5 rounded-md"
                  >
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {[
                      "CONFIRMED",
                      "PENDING_ASSIGNMENT",
                      "PICKED_UP",
                      "IN_TRANSIT",
                      "OUT_FOR_DELIVERY",
                      "DELIVERED",
                      "FAILED_ATTEMPT",
                      "ADDRESS_EXCEPTION",
                      "DAMAGED",
                      "LOST",
                      "CANCELLED",
                      "RETURNED",
                    ].map((s) => (
                      <SelectItem
                        key={s}
                        value={s}
                        data-testid={`override-status-${s}`}
                      >
                        {pretty(s)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            {dlg?.kind === "reschedule" ? (
              <div>
                <Label htmlFor="sd">
                  New delivery date
                </Label>
                <Input
                  id="sd"
                  data-testid="reschedule-date-input"
                  type="date"
                  value={schedDate}
                  onChange={(e) => setSchedDate(e.target.value)}
                  className="mt-1.5 rounded-md"
                />
              </div>
            ) : null}

            {dlg?.kind === "address" ? (
              <>
                <div>
                  <Label>Destination area</Label>
                  <Select
                    value={newArea}
                    onValueChange={setNewArea}
                  >
                    <SelectTrigger
                      data-testid="address-area-select"
                      className="mt-1.5 rounded-md"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {areas.map((a) => (
                        <SelectItem
                          key={a.area}
                          value={a.area}
                        >
                          {a.area} · {a.zone}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="na">
                    New delivery address
                  </Label>
                  <Textarea
                    id="na"
                    data-testid="address-input"
                    rows={2}
                    value={newAddress}
                    onChange={(e) =>
                      setNewAddress(e.target.value)
                    }
                    className="mt-1.5 rounded-md"
                  />
                </div>
              </>
            ) : null}

            <div>
              <Label htmlFor="reason">
                Reason{" "}
                {dlg?.kind === "transition" &&
                !REASON_REQUIRED.has(dlg.to_status)
                  ? "(optional)"
                  : ""}
              </Label>
              <Textarea
                id="reason"
                data-testid="reason-input"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1.5 rounded-md"
              />
            </div>

            {dlg?.kind === "transition" ? (
              <div>
                <Label htmlFor="note">
                  Note (optional)
                </Label>
                <Input
                  id="note"
                  data-testid="note-input"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="mt-1.5 rounded-md"
                />
              </div>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              className="rounded-md"
              onClick={() => setDlg(null)}
              data-testid="dialog-cancel-button"
            >
              Cancel
            </Button>
            <NeonButton
              className="w-auto min-w-[130px]"
              onClick={submitDialog}
              disabled={busy}
              data-testid="dialog-confirm-button"
            >
              {busy ? "Working…" : "Confirm"}
            </NeonButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}