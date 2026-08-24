import { pretty } from "@/lib/api";

const MAP = {
  CREATED: "bg-amber-100 text-amber-900 border-amber-300",
  CONFIRMED: "bg-sky-100 text-sky-900 border-sky-300",
  PENDING_ASSIGNMENT: "bg-orange-100 text-orange-900 border-orange-300",
  ASSIGNED: "bg-blue-100 text-blue-900 border-blue-300",
  PICKED_UP: "bg-indigo-100 text-indigo-900 border-indigo-300",
  IN_TRANSIT: "bg-violet-100 text-violet-900 border-violet-300",
  OUT_FOR_DELIVERY: "bg-fuchsia-100 text-fuchsia-900 border-fuchsia-300",
  DELIVERED: "bg-emerald-100 text-emerald-900 border-emerald-300",
  FAILED_ATTEMPT: "bg-rose-100 text-rose-900 border-rose-300",
  RESCHEDULED: "bg-yellow-100 text-yellow-900 border-yellow-300",
  ADDRESS_EXCEPTION: "bg-red-100 text-red-900 border-red-300",
  DAMAGED: "bg-red-200 text-red-950 border-red-400",
  LOST: "bg-neutral-900 text-white border-neutral-900",
  CANCELLATION_REQUESTED: "bg-orange-200 text-orange-950 border-orange-400",
  CANCELLED: "bg-neutral-200 text-neutral-800 border-neutral-400",
  RETURNED: "bg-stone-200 text-stone-900 border-stone-400",
};

export const StatusBadge = ({ status, className = "" }) => (
  <span
    data-testid={`status-badge-${status}`}
    className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide font-mono ${
      MAP[status] || "bg-neutral-100 text-neutral-800 border-neutral-300"
    } ${className}`}
  >
    {pretty(status)}
  </span>
);

export const AvailabilityBadge = ({ value }) => {
  const cls =
    value === "AVAILABLE"
      ? "bg-emerald-100 text-emerald-900 border-emerald-300"
      : value === "BUSY"
      ? "bg-amber-100 text-amber-900 border-amber-300"
      : "bg-neutral-200 text-neutral-700 border-neutral-400";
  return (
    <span className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-semibold uppercase font-mono ${cls}`}>
      {value || "OFFLINE"}
    </span>
  );
};
