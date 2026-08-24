Last-Mile Delivery Tracker — System Design

1. Rate Calculation Engine

The delivery pricing engine calculates the final delivery charge using package dimensions, actual weight, pickup and drop zones, order type, and payment type.

When an order is created, the system identifies the pickup and drop zones and calculates the volumetric weight from the package dimensions.

Volumetric Weight

Volumetric Weight =
(Length × Breadth × Height) / 5000

Billable Weight

The billable weight is the higher of actual weight and volumetric weight.

Billable Weight =
max(Actual Weight, Volumetric Weight)

The system then determines whether the shipment is intra-zone or inter-zone.

The selected order type determines the applicable rate card:

B2B → B2B Rate Card
B2C → B2C Rate Card

Separate rate configurations are maintained for:

B2B intra-zone

B2B inter-zone

B2C intra-zone

B2C inter-zone

For COD orders, the configured COD surcharge is added to the applicable delivery charge.

Final Charge =
Base Delivery Charge + COD Surcharge

For prepaid orders, the COD surcharge is not applied.

The calculated charge is displayed before the customer confirms the order. Rate configurations are managed by the administrator rather than being hardcoded into the order creation flow.

2. Zone Detection Approach

Administrators can manage delivery zones and assign delivery areas to those zones.

During order creation, the pickup and drop addresses are mapped to their corresponding zones. The two zones are then compared to determine the pricing category.

Condition

Pricing Category

Pickup Zone = Drop Zone

Intra-Zone Delivery

Pickup Zone ≠ Drop Zone

Inter-Zone Delivery

The resulting zone relationship is combined with the order type to select the appropriate B2B or B2C rate configuration.

The overall pricing flow is:

Pickup Address
      ↓
Pickup Zone

Drop Address
      ↓
Drop Zone

Pickup Zone + Drop Zone
      ↓
Intra-Zone / Inter-Zone
      ↓
B2B / B2C Rate Card
      ↓
Billable Weight
      ↓
Delivery Charge
      ↓
COD Surcharge (if applicable)
      ↓
Final Charge

3. Auto-Assignment Logic

The platform supports both manual and automatic delivery-agent assignment.

Manual Assignment

For manual assignment, an administrator selects a delivery agent and assigns the agent to an order.

Automatic Assignment

For automatic assignment, the system considers available delivery agents and assigns an eligible agent according to the application's assignment workflow.

Agent availability is considered so that an unavailable agent is not selected for a new delivery.

The assignment information is associated with the order, allowing the assigned delivery agent to view the order and update its delivery status.

The project requirement specifies automatic assignment to the nearest available agent based on current location or zone. This logic should be implemented and verified in the backend before being claimed as a completed feature.

4. Failed Delivery Handling

The delivery workflow supports failed delivery attempts.

When a delivery cannot be completed, the delivery agent can mark the order as Failed.

The failed status becomes part of the order tracking information.

The customer can then enter the rescheduling flow and select a new delivery date.

The order proceeds through a new delivery attempt, with an agent assigned or reassigned for the rescheduled delivery.

The workflow is:

Delivery Attempt
      ↓
Failed
      ↓
Customer Notification
      ↓
Reschedule Delivery
      ↓
Agent Assignment / Reassignment
      ↓
New Delivery Attempt

The previous delivery status remains part of the order history.

5. Order Status and Tracking

The normal delivery lifecycle is:

Created
   ↓
Picked Up
   ↓
In Transit
   ↓
Out for Delivery
   ↓
Delivered

A delivery can also enter the Failed state.

Each status transition should be recorded with:

Status

Timestamp

Actor responsible for the change

This provides an auditable tracking timeline for customers, delivery agents, and administrators.

The tracking timeline allows users to view both the current status and previous delivery events.

6. Role-Based Architecture

The application supports three primary roles:

Customer

Customers can:

Register and log in

Create delivery orders

View order history

View order details

Track deliveries

Handle applicable order actions

Reschedule failed deliveries

Delivery Agent

Delivery agents can:

Log in

View assigned orders

View order details

Update delivery statuses

Handle delivery attempts

Mark deliveries as failed

Admin

Administrators can:

Manage orders

Manage zones and areas

Configure rate cards

Configure COD surcharge

Manage delivery agents

Assign agents

Trigger automatic assignment

Override order statuses

Manage delivery operations

7. Overall Architecture

The application follows a client-server architecture consisting of a React frontend, Node.js/Express backend, and MongoDB database.

                React Frontend
                      │
                      │ API Requests
                      ↓
             Node.js / Express
                      │
          ┌───────────┼───────────┐
          ↓           ↓           ↓
      Pricing      Orders     Assignment
          │           │           │
          └───────────┼───────────┘
                      ↓
                   MongoDB
                      │
                      ↓
             Tracking / History

The frontend provides role-specific interfaces for customers, delivery agents, and administrators.

The backend handles:

Authentication

Order management

Pricing

Zone-based logic

Agent assignment

Delivery status updates

Tracking information

Database operations

MongoDB provides persistent storage for users, orders, agents, zones, pricing configurations, and tracking information.

8. End-to-End Order Flow

The complete order workflow can be represented as:

Customer Creates Order
          ↓
Pickup / Drop Zone Detection
          ↓
Volumetric Weight Calculation
          ↓
Billable Weight Calculation
          ↓
B2B / B2C Rate Selection
          ↓
Intra-Zone / Inter-Zone Rate
          ↓
COD Surcharge (if applicable)
          ↓
Final Charge Confirmation
          ↓
Agent Assignment
          ↓
Picked Up
          ↓
In Transit
          ↓
Out for Delivery
          ↓
Delivered

For a failed delivery:

Delivery Attempt
       ↓
Failed
       ↓
Customer Notification
       ↓
Rescheduling
       ↓
Agent Assignment / Reassignment
       ↓
New Delivery Attempt
       ↓
Delivered / Failed

9. Database and Data Flow

MongoDB is used as the persistent data store.

The main application data consists of:

Users

Customers

Delivery Agents

Orders

Zones

Areas

Rate Configurations

COD Configuration

Tracking Information

Delivery Assignment Information

The simplified relationship is:

User
 ├── Customer
 │      └── Orders
 │
 ├── Delivery Agent
 │      └── Assigned Orders
 │
 └── Admin

Order
 ├── Customer
 ├── Pickup Zone
 ├── Drop Zone
 ├── Assigned Agent
 ├── Pricing Information
 └── Tracking Information

Order information connects customer details, delivery locations, pricing information, agent assignment, and tracking history in a single delivery workflow.

10. Authentication and Authorization

The application uses role-based authentication to control access to different parts of the platform.

The three supported roles are:

Customer
Delivery Agent
Admin

Authentication is handled by the backend, while the frontend uses the authenticated session/token when communicating with protected API endpoints.

Role-based authorization ensures that users can access functionality appropriate to their role.

For example:

Customers manage their own orders and tracking.

Delivery agents access assigned delivery operations.

Administrators manage zones, pricing, agents, orders, and operational settings.

11. Design Summary

The system separates pricing, zone management, agent assignment, order tracking, authentication, and failed-delivery handling into structured workflows.

The pricing engine uses package dimensions and actual weight to determine billable weight. Pickup and drop zones determine whether intra-zone or inter-zone pricing applies, while B2B/B2C selection determines the applicable rate configuration. COD orders receive the configured COD surcharge.

The order then moves through the delivery lifecycle using agent assignment and status updates. Tracking information provides visibility into the delivery progression, while failed deliveries can enter the rescheduling and reassignment workflow.
The overall architecture provides separate frontend, backend, and database layers, allowing the application to be deployed and maintained as a full-stack delivery management platform.