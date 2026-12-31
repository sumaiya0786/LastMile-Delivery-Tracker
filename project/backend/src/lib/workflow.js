// Strict order state machine + audit rules.

export const CREATED = "CREATED";
export const CONFIRMED = "CONFIRMED";
export const PENDING_ASSIGNMENT = "PENDING_ASSIGNMENT";
export const ASSIGNED = "ASSIGNED";
export const PICKED_UP = "PICKED_UP";
export const IN_TRANSIT = "IN_TRANSIT";
export const OUT_FOR_DELIVERY = "OUT_FOR_DELIVERY";
export const DELIVERED = "DELIVERED";
export const FAILED_ATTEMPT = "FAILED_ATTEMPT";
export const RESCHEDULED = "RESCHEDULED";
export const ADDRESS_EXCEPTION = "ADDRESS_EXCEPTION";
export const DAMAGED = "DAMAGED";
export const LOST = "LOST";
export const CANCELLATION_REQUESTED = "CANCELLATION_REQUESTED";
export const CANCELLED = "CANCELLED";
export const RETURNED = "RETURNED";

export const ALL_STATUSES = [
  CREATED, CONFIRMED, PENDING_ASSIGNMENT, ASSIGNED, PICKED_UP, IN_TRANSIT,
  OUT_FOR_DELIVERY, DELIVERED, FAILED_ATTEMPT, RESCHEDULED, ADDRESS_EXCEPTION,
  DAMAGED, LOST, CANCELLATION_REQUESTED, CANCELLED, RETURNED,
];

export const TERMINAL_STATUSES = new Set([DELIVERED, CANCELLED, RETURNED]);
export const FROZEN_STATUSES = new Set([DAMAGED, LOST]);
export const PRE_PICKUP = new Set([CREATED, CONFIRMED, PENDING_ASSIGNMENT, ASSIGNED]);

export const MAX_ATTEMPTS = 2;
export const ACTIVE_ASSIGNMENT_STATUSES = [
  ASSIGNED, PICKED_UP, IN_TRANSIT, OUT_FOR_DELIVERY, RESCHEDULED,
  FAILED_ATTEMPT, ADDRESS_EXCEPTION, CANCELLATION_REQUESTED, DAMAGED, LOST,
];

// status -> { nextStatus: [roles allowed] }
export const TRANSITIONS = {
  [CREATED]: { [CONFIRMED]: ["admin"], [CANCELLED]: ["customer", "admin"] },
  [CONFIRMED]: { [ASSIGNED]: ["admin"], [PENDING_ASSIGNMENT]: ["admin"], [CANCELLED]: ["customer", "admin"] },
  [PENDING_ASSIGNMENT]: { [ASSIGNED]: ["admin"], [CANCELLED]: ["customer", "admin"] },
  [ASSIGNED]: { [PICKED_UP]: ["agent"], [PENDING_ASSIGNMENT]: ["admin"], [CANCELLED]: ["customer", "admin"] },
  [PICKED_UP]: {
    [IN_TRANSIT]: ["agent"],
    [DAMAGED]: ["agent", "admin"],
    [LOST]: ["agent", "admin"],
    [CANCELLATION_REQUESTED]: ["customer"],
  },
  [IN_TRANSIT]: {
    [OUT_FOR_DELIVERY]: ["agent"],
    [DAMAGED]: ["agent", "admin"],
    [LOST]: ["agent", "admin"],
    [CANCELLATION_REQUESTED]: ["customer"],
  },
  [OUT_FOR_DELIVERY]: {
    [DELIVERED]: ["agent"],
    [FAILED_ATTEMPT]: ["agent"],
    [ADDRESS_EXCEPTION]: ["agent"],
    [DAMAGED]: ["agent", "admin"],
    [LOST]: ["agent", "admin"],
  },
  [FAILED_ATTEMPT]: { [RESCHEDULED]: ["customer", "agent", "admin"], [RETURNED]: ["admin"], [CANCELLED]: ["admin"] },
  [RESCHEDULED]: { [OUT_FOR_DELIVERY]: ["agent"], [FAILED_ATTEMPT]: ["agent"], [CANCELLED]: ["admin"] },
  [ADDRESS_EXCEPTION]: { [OUT_FOR_DELIVERY]: ["agent", "admin"], [RETURNED]: ["admin"], [CANCELLED]: ["admin"] },
  [DAMAGED]: { [RETURNED]: ["admin"], [CANCELLED]: ["admin"], [LOST]: ["admin"] },
  [LOST]: { [RETURNED]: ["admin"], [CANCELLED]: ["admin"] },
  [CANCELLATION_REQUESTED]: { [CANCELLED]: ["admin"], [IN_TRANSIT]: ["admin"], [OUT_FOR_DELIVERY]: ["admin"] },
  [DELIVERED]: {},
  [CANCELLED]: {},
  [RETURNED]: {},
};

export const REASON_REQUIRED = new Set([
  CANCELLED, CANCELLATION_REQUESTED, FAILED_ATTEMPT, ADDRESS_EXCEPTION,
  DAMAGED, LOST, RETURNED, RESCHEDULED, PENDING_ASSIGNMENT,
]);

export function allowedNext(status, role) {
  const edges = TRANSITIONS[status] || {};
  return Object.entries(edges)
    .filter(([, roles]) => roles.includes(role))
    .map(([s]) => s);
}

// Returns an error string, or null if the transition is valid.
export function validateTransition(order, toStatus, role) {
  const current = order.status;
  if (toStatus === current) return `Order is already ${current}`;
  const edges = TRANSITIONS[current] || {};
  if (!Object.hasOwn(edges, toStatus)) return `Illegal transition: ${current} -> ${toStatus}`;
  if (!edges[toStatus].includes(role)) {
    return `Role '${role}' is not permitted to move an order from ${current} to ${toStatus}`;
  }
  if (toStatus === RESCHEDULED && (order.attempt_count || 0) >= MAX_ATTEMPTS && role !== "admin") {
    return `Maximum ${MAX_ATTEMPTS} delivery attempts reached. Admin intervention is required.`;
  }
  if (toStatus === OUT_FOR_DELIVERY && current === ADDRESS_EXCEPTION && !order.address_corrected) {
    return "Address must be corrected before resuming delivery";
  }
  return null;
}

export function availableTransitions(order, role) {
  return allowedNext(order.status, role).filter((status) => !validateTransition(order, status, role));
}
