import React from "react";

const GREEN = "#b7ff00";
const RED = "#ff2020";

const prettyStatus = (value) =>
  String(value || "")
    .replace(/_/g, " ")
    .toUpperCase();

const getStatus = (event) =>
  String(
    event?.to_status ||
      event?.status ||
      event?.transition_to ||
      event?.action ||
      ""
  ).toUpperCase();

const getActor = (event) =>
  event?.actor_name ||
  event?.actor?.name ||
  event?.user_name ||
  event?.created_by ||
  "System";

const getReason = (event) =>
  event?.reason ||
  event?.metadata?.reason ||
  "";

const getTimestamp = (event) =>
  event?.timestamp ||
  event?.created_at ||
  event?.updated_at ||
  event?.time ||
  null;

const getTransition = (event) => {
  const from =
    event?.from_status ||
    event?.previous_status ||
    event?.from ||
    null;

  const to =
    event?.to_status ||
    event?.status ||
    event?.transition_to ||
    null;

  if (from && to) {
    return `${prettyStatus(from)} → ${prettyStatus(to)}`;
  }

  return event?.transition || "";
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export function Timeline({ events = [] }) {
  if (!events.length) {
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">
        No audit history available.
      </div>
    );
  }

  return (
    <div className="relative">

      {/* =========================================================
          TIMELINE LINE
          CREATED → CANCELLED = solid neon green
          ========================================================= */}
      <div
        aria-hidden="true"
        className="absolute left-[16px] top-[20px] bottom-[24px] w-[2px]"
        style={{
          backgroundColor: GREEN,
          boxShadow: `0 0 5px ${GREEN}55`,
        }}
      />

      <div className="relative space-y-8">
        {events.map((event, index) => {
          const status = getStatus(event);

          const isCancelled =
            status === "CANCELLED" ||
            status === "CANCELLATION_REQUESTED";

          const color = isCancelled ? RED : GREEN;

          const transition = getTransition(event);
          const reason = getReason(event);

          return (
            <div
              key={
                event?.id ||
                event?._id ||
                `${status}-${index}-${getTimestamp(event)}`
              }
              className="relative pl-12"
            >

              {/* =====================================================
                  SIMPLE CIRCLE
                  CREATED = neon green
                  CANCELLED = red
                  NO EXTRA CONCENTRIC CIRCLE
                  ===================================================== */}
              <div
                aria-hidden="true"
                className="absolute left-[7px] top-[5px] h-[20px] w-[20px] rounded-full border-2"
                style={{
                  borderColor: color,
                  backgroundColor: "#050505",
                  boxShadow: `0 0 7px ${color}66`,
                }}
              >
                <div
                  className="absolute left-1/2 top-1/2 h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{
                    backgroundColor: color,
                  }}
                />
              </div>

              {/* =====================================================
                  EVENT CONTENT
                  ===================================================== */}
              <div className="min-w-0">

                {/* STATUS + TIME */}
                <div className="flex flex-wrap items-center gap-3">

                  {/* CREATED = GREEN
                      CANCELLED = RED */}
                  <span
                    className="inline-flex h-8 items-center rounded-sm px-3 font-mono text-xs font-bold"
                    style={{
                      backgroundColor: color,
                      color: "#000000",
                      boxShadow: `0 0 8px ${color}44`,
                    }}
                  >
                    {prettyStatus(status || "EVENT")}
                  </span>

                  {/* TIME = NORMAL WHITE */}
                  <span className="font-mono text-sm text-white">
                    {formatDate(getTimestamp(event))}
                  </span>
                </div>

                {/* ACTOR = NORMAL WHITE */}
                <p className="mt-3 text-sm font-bold text-white">
                  {getActor(event)}

                  {event?.actor_role ? (
                    <span className="font-normal text-white">
                      {" "}
                      ({event.actor_role})
                    </span>
                  ) : null}
                </p>

                {/* TRANSITION = NORMAL WHITE */}
                {transition ? (
                  <p className="mt-1 text-sm text-white">
                    <span className="mr-2 text-white">•</span>
                    <span className="text-white">
                      {transition}
                    </span>
                  </p>
                ) : null}

                {/* =================================================
                    REASON
                    IMPORTANT:
                    Reason stays WHITE.
                    No green/red here.
                    ================================================= */}
                {reason ? (
                  <p className="mt-2 text-sm text-white">
                    <span className="text-white">
                      Reason:
                    </span>{" "}
                    <span className="text-white">
                      {reason}
                    </span>
                  </p>
                ) : null}

              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default Timeline;