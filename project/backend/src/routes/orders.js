import express from "express";
import crypto from "crypto";
import mongoose from "mongoose";
import Order from "../models/Order.js";
import User from "../models/User.js";
import { getCurrentUser } from "../middleware/auth.js";
import { zoneForArea } from "../lib/zones.js";
import { calculatePrice } from "../lib/pricing.js";
import {
  genOtp,
  genTrackingId,
  logEvent,
  applyTransition,
  pushNotification,
} from "../lib/services.js";
import * as W from "../lib/workflow.js";

const router = express.Router();

const nowIso = () => new Date().toISOString();

function serialize(order) {
  const o = order.toObject
    ? order.toObject()
    : { ...order };

  o.id = String(o._id);

  delete o._id;
  delete o.__v;

  return o;
}

async function getOrderOr404(orderId, res) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    res.status(404).json({
      detail: "Order not found",
    });
    return null;
  }

  const order = await Order.findById(orderId);

  if (!order) {
    res.status(404).json({
      detail: "Order not found",
    });
    return null;
  }

  return order;
}

function assertVisible(order, user, res) {
  const role = user.role;

  if (role === "admin") return true;

  if (
    role === "customer" &&
    order.customer_id === user.id
  ) {
    return true;
  }

  if (
    role === "agent" &&
    order.agent_id === user.id
  ) {
    return true;
  }

  res.status(403).json({
    detail: "You do not have access to this order",
  });

  return false;
}

function fingerprint(customerId, p) {
  const raw = [
    customerId,
    p.origin_area,
    p.destination_area,
    (p.delivery_address || "")
      .trim()
      .toLowerCase(),
    (p.receiver_phone || "").trim(),
    String(p.actual_weight_kg),
    String(p.length_cm),
    String(p.width_cm),
    String(p.height_cm),
    p.payment_mode,

    // IMPORTANT:
    // B2B and B2C should not be considered identical orders.
    p.order_type === "B2B"
      ? "B2B"
      : "B2C",
  ].join("|");

  return crypto
    .createHash("sha256")
    .update(raw)
    .digest("hex");
}

// =========================================================
// POST /api/orders
// =========================================================

router.post(
  "/",
  getCurrentUser,
  async (req, res, next) => {
    try {
      const user = req.user;

      if (
        !["customer", "admin"].includes(
          user.role
        )
      ) {
        return res.status(403).json({
          detail:
            "Only customers and admins can create orders",
        });
      }

      const p = req.body || {};

      const required = [
        "origin_area",
        "destination_area",
        "actual_weight_kg",
        "length_cm",
        "width_cm",
        "height_cm",
        "pickup_address",
        "delivery_address",
        "receiver_name",
        "receiver_phone",
        "package_description",
      ];

      for (const f of required) {
        if (
          p[f] === undefined ||
          p[f] === null ||
          p[f] === ""
        ) {
          return res.status(422).json({
            detail: `${f} is required`,
          });
        }
      }

      // ---------------------------------------------------
      // CUSTOMER
      // ---------------------------------------------------

      let customerId = user.id;
      let customerName = user.name;

      if (user.role === "admin") {
        if (!p.customer_id) {
          return res.status(400).json({
            detail:
              "customer_id is required when an admin creates an order",
          });
        }

        const cust = await User.findOne({
          _id: p.customer_id,
          role: "customer",
        });

        if (!cust) {
          return res.status(404).json({
            detail: "Customer not found",
          });
        }

        customerId = String(cust._id);
        customerName = cust.name;
      }

      // ---------------------------------------------------
      // ZONES
      // ---------------------------------------------------

      let oz;
      let dz;

      try {
        oz = zoneForArea(p.origin_area);
        dz = zoneForArea(
          p.destination_area
        );
      } catch (e) {
        return res.status(400).json({
          detail: e.message,
        });
      }

      // ---------------------------------------------------
      // PAYMENT MODE
      // ---------------------------------------------------

      const paymentMode =
        p.payment_mode === "COD"
          ? "COD"
          : "PREPAID";

      // ---------------------------------------------------
      // ORDER TYPE
      //
      // Only B2B is treated as B2B.
      // Everything else safely defaults to B2C.
      // ---------------------------------------------------

      const orderType =
        p.order_type === "B2B"
          ? "B2B"
          : "B2C";

      // ---------------------------------------------------
      // IDEMPOTENCY / DUPLICATE CHECK
      // ---------------------------------------------------

      const fp =
        p.idempotency_key ||
        fingerprint(customerId, {
          ...p,
          payment_mode: paymentMode,
          order_type: orderType,
        });

      const existing =
        await Order.findOne({
          dedupe_key: fp,
          status: {
            $nin: [
              ...W.TERMINAL_STATUSES,
            ],
          },
        });

      if (existing) {
        return res.status(409).json({
          detail: `A near-identical active order already exists (${existing.tracking_id}). Duplicate submission blocked.`,
        });
      }

      // ---------------------------------------------------
      // CALCULATE PRICE
      // ---------------------------------------------------

      const breakdown =
        calculatePrice({
          actualWeightKg: Number(
            p.actual_weight_kg
          ),

          lengthCm: Number(
            p.length_cm
          ),

          widthCm: Number(
            p.width_cm
          ),

          heightCm: Number(
            p.height_cm
          ),

          originZone: oz,

          destinationZone: dz,

          paymentMode,

          // IMPORTANT:
          // This activates the B2B discount.
          orderType,
        });

      // ---------------------------------------------------
      // CREATE ORDER
      // ---------------------------------------------------

      const order =
        await Order.create({
          tracking_id:
            genTrackingId(),

          customer_id:
            customerId,

          customer_name:
            customerName,

          origin_area:
            p.origin_area,

          origin_zone:
            oz,

          destination_area:
            p.destination_area,

          destination_zone:
            dz,

          pickup_address:
            p.pickup_address,

          delivery_address:
            p.delivery_address,

          receiver_name:
            p.receiver_name,

          receiver_phone:
            p.receiver_phone,

          package_description:
            p.package_description,

          actual_weight_kg:
            Number(
              p.actual_weight_kg
            ),

          length_cm:
            Number(p.length_cm),

          width_cm:
            Number(p.width_cm),

          height_cm:
            Number(p.height_cm),

          payment_mode:
            paymentMode,

          // IMPORTANT:
          // Save B2B/B2C on the order.
          order_type:
            orderType,

          price_breakdown:
            breakdown,

          total_amount:
            breakdown.total_amount,

          status:
            W.CREATED,

          agent_id:
            null,

          agent_name:
            null,

          attempt_count:
            0,

          reschedule_count:
            0,

          needs_admin_review:
            false,

          address_corrected:
            false,

          scheduled_date:
            null,

          otp:
            genOtp(),

          dedupe_key:
            fp,
        });

      const oid =
        String(order._id);

      await logEvent(
        oid,
        user,
        null,
        W.CREATED,
        "Order created",
        {
          total_amount:
            breakdown.total_amount,

          order_type:
            orderType,
        }
      );

      await pushNotification(
        customerId,
        "Order created",
        `Order ${order.tracking_id} created. Awaiting confirmation.`,
        oid,
        "success"
      );

      const admins =
        await User.find({
          role: "admin",
        }).limit(20);

      for (const a of admins) {
        await pushNotification(
          String(a._id),
          "New order awaiting confirmation",
          `${order.tracking_id} from ${customerName}.`,
          oid
        );
      }

      res.status(201).json(
        serialize(order)
      );
    } catch (err) {
      next(err);
    }
  }
);

// =========================================================
// GET /api/orders
// =========================================================

router.get(
  "/",
  getCurrentUser,
  async (req, res, next) => {
    try {
      const user = req.user;

      const {
        status,
        zone,
        agent_id,
        search,
      } = req.query;

      const limit = Math.min(
        Number(req.query.limit) || 200,
        500
      );

      const q = {};

      if (user.role === "customer") {
        q.customer_id = user.id;
      } else if (
        user.role === "agent"
      ) {
        q.agent_id = user.id;
      }

      if (status) {
        q.status = status;
      }

      if (zone) {
        q.destination_zone = zone;
      }

      if (
        agent_id &&
        user.role === "admin"
      ) {
        q.agent_id =
          agent_id === "unassigned"
            ? null
            : agent_id;
      }

      if (search) {
        q.$or = [
          {
            tracking_id: {
              $regex: search,
              $options: "i",
            },
          },
          {
            receiver_name: {
              $regex: search,
              $options: "i",
            },
          },
          {
            customer_name: {
              $regex: search,
              $options: "i",
            },
          },
        ];
      }

      const docs =
        await Order.find(q)
          .sort({
            created_at: -1,
          })
          .limit(limit);

      res.json(
        docs.map(serialize)
      );
    } catch (err) {
      next(err);
    }
  }
);

// =========================================================
// GET /api/orders/:id
// =========================================================

router.get(
  "/:id",
  getCurrentUser,
  async (req, res, next) => {
    try {
      const order =
        await getOrderOr404(
          req.params.id,
          res
        );

      if (!order) return;

      if (
        !assertVisible(
          order,
          req.user,
          res
        )
      ) {
        return;
      }

      const out =
        serialize(order);

      out.allowed_transitions =
        W.allowedNext(
          order.status,
          req.user.role
        );

      res.json(out);
    } catch (err) {
      next(err);
    }
  }
);

// =========================================================
// GET /api/orders/:id/history
// =========================================================

router.get(
  "/:id/history",
  getCurrentUser,
  async (req, res, next) => {
    try {
      const order =
        await getOrderOr404(
          req.params.id,
          res
        );

      if (!order) return;

      if (
        !assertVisible(
          order,
          req.user,
          res
        )
      ) {
        return;
      }

      const StatusHistory =
        (
          await import(
            "../models/StatusHistory.js"
          )
        ).default;

      const docs =
        await StatusHistory.find({
          order_id:
            req.params.id,
        })
          .sort({
            created_at: 1,
          })
          .limit(500)
          .lean();

      res.json(
        docs.map((d) => ({
          ...d,
          id: String(d._id),
          _id: undefined,
        }))
      );
    } catch (err) {
      next(err);
    }
  }
);

// =========================================================
// POST /api/orders/:id/transition
// =========================================================

router.post(
  "/:id/transition",
  getCurrentUser,
  async (req, res, next) => {
    try {
      const order =
        await getOrderOr404(
          req.params.id,
          res
        );

      if (!order) return;

      if (
        !assertVisible(
          order,
          req.user,
          res
        )
      ) {
        return;
      }

      const role =
        req.user.role;

      const {
        to_status: toStatus,
        reason,
        note,
        otp,
      } = req.body || {};

      if (!toStatus) {
        return res.status(422).json({
          detail:
            "to_status is required",
        });
      }

      if (
        W.FROZEN_STATUSES.has(
          order.status
        ) &&
        role !== "admin"
      ) {
        return res.status(409).json({
          detail: `Order is ${order.status} and frozen pending admin review`,
        });
      }

      if (
        W.TERMINAL_STATUSES.has(
          order.status
        )
      ) {
        return res.status(409).json({
          detail: `Order is ${order.status} and final`,
        });
      }

      const err =
        W.validateTransition(
          order,
          toStatus,
          role
        );

      if (err) {
        return res.status(409).json({
          detail: err,
        });
      }

      if (
        W.REASON_REQUIRED.has(
          toStatus
        ) &&
        !(reason || "").trim()
      ) {
        return res.status(400).json({
          detail: `A reason is required to set status ${toStatus}`,
        });
      }

      const metadata = {};

      if (
        toStatus ===
        W.DELIVERED
      ) {
        if (!otp) {
          return res.status(400).json({
            detail:
              "Delivery OTP is required to complete delivery",
          });
        }

        if (
          String(otp).trim() !==
          order.otp
        ) {
          return res.status(400).json({
            detail:
              "Incorrect OTP. Delivery not confirmed.",
          });
        }

        metadata.otp_verified =
          true;
      }

      if (
        toStatus ===
          W.CANCELLED &&
        role === "customer" &&
        !W.PRE_PICKUP.has(
          order.status
        )
      ) {
        return res.status(409).json({
          detail:
            "Cancellation after pickup requires admin approval. Please request cancellation.",
        });
      }

      await applyTransition(
        order,
        toStatus,
        req.user,
        reason,
        note,
        metadata
      );

      const updated =
        await getOrderOr404(
          req.params.id,
          res
        );

      if (!updated) return;

      const out =
        serialize(updated);

      out.allowed_transitions =
        W.allowedNext(
          updated.status,
          role
        );

      res.json(out);
    } catch (err) {
      next(err);
    }
  }
);

// =========================================================
// POST /api/orders/:id/cancel
// =========================================================

router.post(
  "/:id/cancel",
  getCurrentUser,
  async (req, res, next) => {
    try {
      const order =
        await getOrderOr404(
          req.params.id,
          res
        );

      if (!order) return;

      if (
        !assertVisible(
          order,
          req.user,
          res
        )
      ) {
        return;
      }

      const { reason } =
        req.body || {};

      if (
        !reason ||
        reason.trim().length < 3
      ) {
        return res.status(422).json({
          detail:
            "A reason (min 3 characters) is required",
        });
      }

      const target =
        req.user.role ===
          "customer" &&
        !W.PRE_PICKUP.has(
          order.status
        )
          ? W.CANCELLATION_REQUESTED
          : W.CANCELLED;

      const err =
        W.validateTransition(
          order,
          target,
          req.user.role
        );

      if (err) {
        return res.status(409).json({
          detail: err,
        });
      }

      await applyTransition(
        order,
        target,
        req.user,
        reason
      );

      const updated =
        await getOrderOr404(
          req.params.id,
          res
        );

      res.json(
        serialize(updated)
      );
    } catch (err) {
      next(err);
    }
  }
);

// =========================================================
// POST /api/orders/:id/reschedule
// =========================================================

router.post(
  "/:id/reschedule",
  getCurrentUser,
  async (req, res, next) => {
    try {
      const order =
        await getOrderOr404(
          req.params.id,
          res
        );

      if (!order) return;

      if (
        !assertVisible(
          order,
          req.user,
          res
        )
      ) {
        return;
      }

      const {
        scheduled_date:
          scheduledDate,
        reason,
      } = req.body || {};

      if (!scheduledDate) {
        return res.status(422).json({
          detail:
            "scheduled_date is required",
        });
      }

      if (
        !reason ||
        reason.trim().length < 3
      ) {
        return res.status(422).json({
          detail:
            "A reason (min 3 characters) is required",
        });
      }

      const err =
        W.validateTransition(
          order,
          W.RESCHEDULED,
          req.user.role
        );

      if (err) {
        return res.status(409).json({
          detail: err,
        });
      }

      await Order.updateOne(
        { _id: order._id },
        {
          $set: {
            scheduled_date:
              scheduledDate,

            reschedule_count:
              (order.reschedule_count ||
                0) + 1,
          },
        }
      );

      await applyTransition(
        order,
        W.RESCHEDULED,
        req.user,
        reason,
        null,
        {
          scheduled_date:
            scheduledDate,
        }
      );

      const updated =
        await getOrderOr404(
          req.params.id,
          res
        );

      res.json(
        serialize(updated)
      );
    } catch (err) {
      next(err);
    }
  }
);

// =========================================================
// POST /api/orders/:id/address
// =========================================================

router.post(
  "/:id/address",
  getCurrentUser,
  async (req, res, next) => {
    try {
      const order =
        await getOrderOr404(
          req.params.id,
          res
        );

      if (!order) return;

      if (
        !assertVisible(
          order,
          req.user,
          res
        )
      ) {
        return;
      }

      if (
        req.user.role === "agent"
      ) {
        return res.status(403).json({
          detail:
            "Agents cannot edit delivery addresses",
        });
      }

      const {
        destination_area:
          destinationArea,
        delivery_address:
          deliveryAddress,
        reason,
      } = req.body || {};

      if (!destinationArea) {
        return res.status(422).json({
          detail:
            "destination_area is required",
        });
      }

      if (
        !deliveryAddress ||
        deliveryAddress.length < 5
      ) {
        return res.status(422).json({
          detail:
            "delivery_address must be at least 5 characters",
        });
      }

      if (
        !reason ||
        reason.trim().length < 3
      ) {
        return res.status(422).json({
          detail:
            "A reason (min 3 characters) is required",
        });
      }

      const allowedStatuses =
        new Set([
          ...W.PRE_PICKUP,
          W.ADDRESS_EXCEPTION,
        ]);

      if (
        !allowedStatuses.has(
          order.status
        )
      ) {
        return res.status(409).json({
          detail: `Address cannot be changed while the order is ${order.status}`,
        });
      }

      let dz;

      try {
        dz = zoneForArea(
          destinationArea
        );
      } catch (e) {
        return res.status(400).json({
          detail: e.message,
        });
      }

      // ---------------------------------------------------
      // RECALCULATE PRICE
      // ---------------------------------------------------

      const orderType =
        order.order_type === "B2B"
          ? "B2B"
          : "B2C";

      const breakdown =
        calculatePrice({
          actualWeightKg:
            order.actual_weight_kg,

          lengthCm:
            order.length_cm,

          widthCm:
            order.width_cm,

          heightCm:
            order.height_cm,

          originZone:
            order.origin_zone,

          destinationZone:
            dz,

          paymentMode:
            order.payment_mode,

          // IMPORTANT:
          // Preserve B2B discount after
          // destination address changes.
          orderType,
        });

      await Order.updateOne(
        { _id: order._id },
        {
          $set: {
            destination_area:
              destinationArea,

            destination_zone:
              dz,

            delivery_address:
              deliveryAddress,

            price_breakdown:
              breakdown,

            total_amount:
              breakdown.total_amount,

            address_corrected:
              true,

            updated_at:
              nowIso(),
          },
        }
      );

      await logEvent(
        req.params.id,
        req.user,
        order.status,
        order.status,
        reason,
        {
          event:
            "ADDRESS_UPDATED",

          previous_area:
            order.destination_area,

          previous_address:
            order.delivery_address,

          new_area:
            destinationArea,

          new_total_amount:
            breakdown.total_amount,
        }
      );

      await pushNotification(
        order.customer_id,
        "Delivery address updated",
        `Order ${order.tracking_id} address changed to ${destinationArea}.`,
        req.params.id,
        "warning"
      );

      const updated =
        await getOrderOr404(
          req.params.id,
          res
        );

      res.json(
        serialize(updated)
      );
    } catch (err) {
      next(err);
    }
  }
);

export default router;