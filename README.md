# Last-Mile Delivery Tracker

A full-stack delivery management platform for managing customers, delivery agents, orders, pricing, agent assignment, order tracking, and delivery status updates.

---

## Live Application

### Frontend

https://lastmile-delivery-tracker-frontend.onrender.com

### Backend API

https://lastmile-delivery-tracker-wcgq.onrender.com

### Source Code

https://github.com/sumaiya0786/LastMile-Delivery-Tracker

---

# 1. Project Overview

Last-Mile Delivery Tracker is a full-stack delivery management platform designed to manage the complete lifecycle of a delivery order.

The system supports three primary roles:

- Customer
- Delivery Agent
- Admin

Customers can register, log in, create delivery orders, view calculated charges, track orders, and view their order history.

Delivery agents can access assigned orders and update delivery statuses throughout the delivery lifecycle.

Administrators can manage delivery zones, areas, pricing configuration, orders, delivery agents, assignments, and order statuses.

The system is designed around configurable delivery pricing, role-based access, order tracking, and delivery management.

---

# 2. Main Features

## Customer

- Customer registration
- Customer login
- Create delivery orders
- Enter pickup and drop addresses
- Enter package dimensions
- Enter actual package weight
- Select B2B or B2C order type
- Select Prepaid or COD payment type
- View calculated delivery charge before confirmation
- View order history
- View order details
- View order tracking timeline
- View order status
- Cancel orders where permitted
- Handle failed-delivery rescheduling flow

---

## Delivery Agent

- Agent authentication
- View assigned orders
- View order details
- Update delivery status
- Follow the delivery lifecycle
- Mark delivery as failed
- Continue delivery workflow after assignment or reassignment

Supported delivery statuses include:

- Picked Up
- In Transit
- Out for Delivery
- Delivered
- Failed

---

## Admin

- Admin authentication
- View and manage orders
- Manage delivery zones
- Assign areas to zones
- Configure delivery rates
- Configure B2B rates
- Configure B2C rates
- Configure intra-zone rates
- Configure inter-zone rates
- Configure COD surcharge
- View orders
- Filter orders
- Assign delivery agents
- Trigger automatic agent assignment
- Override order status
- Manage delivery operations

---

# 3. Order Creation

Customers or administrators can create delivery orders using:

- Pickup address
- Drop address
- Package length
- Package breadth
- Package height
- Actual weight
- Order type
- Payment type

Supported order types:

```text
B2B
B2C
```

Supported payment types:

```text
Prepaid
COD
```

Before order confirmation, the system calculates and displays the applicable delivery charge.

---

# 4. Rate Calculation

The delivery pricing system uses package dimensions, actual weight, delivery zones, order type, and payment type.

## 4.1 Volumetric Weight

Volumetric weight is calculated using:

```text
Volumetric Weight =
(Length × Breadth × Height) / 5000
```

## 4.2 Billable Weight

The billable weight is the higher of actual weight and volumetric weight:

```text
Billable Weight =
max(Actual Weight, Volumetric Weight)
```

## 4.3 Zone-Based Pricing

The applicable rate is determined based on the relationship between the pickup and drop zones.

The system supports:

- Intra-zone delivery
- Inter-zone delivery

Separate rate configurations are maintained for:

- B2B intra-zone
- B2B inter-zone
- B2C intra-zone
- B2C inter-zone

## 4.4 B2B and B2C Pricing

The selected order type determines the applicable rate configuration.

```text
B2B → B2B Rate Card
B2C → B2C Rate Card
```

The applicable rate is calculated using the billable weight.

## 4.5 COD Surcharge

For COD orders, the configured COD surcharge is added to the applicable delivery charge.

```text
Final Charge =
Base Delivery Charge + COD Surcharge
```

For prepaid orders, the COD surcharge is not applied.

## 4.6 Price Confirmation

The calculated delivery charge is displayed before the customer confirms the order.

---

# 5. Zone Management

Administrators can manage delivery zones and assign delivery areas to zones.

The zone information is used to determine the applicable delivery rate during order creation.

The pricing flow can be represented as:

```text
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
Applicable Rate Card
```

---

# 6. Agent Assignment

The system supports delivery-agent assignment for orders.

## Manual Assignment

An administrator can manually assign a delivery agent to an order.

## Automatic Assignment

The system also provides an automatic agent-assignment workflow for assigning an available delivery agent according to the application's assignment logic.

---

# 7. Order Status Lifecycle

The normal delivery lifecycle is:

```text
Created
   ↓
Picked Up
   ↓
In Transit
   ↓
Out for Delivery
   ↓
Delivered
```

A delivery can also be marked as:

```text
Failed
```

Each status change is reflected in the order tracking information.

---

# 8. Order Tracking

The application provides a tracking timeline for orders.

The tracking history records the progression of an order through its delivery lifecycle.

The timeline allows customers and administrators to view the current and previous delivery statuses.

---

# 9. Failed Delivery and Rescheduling

The application supports a failed-delivery workflow.

When a delivery attempt fails, the order can enter the rescheduling flow.

The workflow is:

```text
Delivery Attempt
      ↓
Failed
      ↓
Reschedule Delivery
      ↓
New Delivery Attempt
      ↓
Agent Assignment / Reassignment
```

The previous delivery status remains part of the order history.

---

# 10. Role-Based Access

The application supports three primary roles.

## Customer

Customers can:

- Register and log in
- Create orders
- View their orders
- View order details
- Track deliveries
- Manage applicable order actions

## Delivery Agent

Delivery agents can:

- Log in
- View assigned orders
- View order details
- Update delivery statuses
- Handle delivery attempts

## Admin

Administrators can:

- Manage orders
- Manage zones and areas
- Configure rates
- Manage delivery agents
- Assign agents
- Update or override order statuses
- Manage delivery operations

---

# 11. Technology Stack

## Frontend

- React
- JavaScript
- Axios
- Tailwind CSS
- React Router
- CRACO

## Backend

- Node.js
- Express.js
- JWT
- bcryptjs
- CORS
- Cookie Parser

## Database

- MongoDB
- Mongoose

## Deployment

- Render

---

# 12. Project Structure

```text
LastMile-Delivery-Tracker/
│
├── project/
│   │
│   ├── backend/
│   │   ├── server.js
│   │   ├── package.json
│   │   └── ...
│   │
│   └── frontend/
│       ├── src/
│       │   ├── components/
│       │   ├── context/
│       │   ├── hooks/
│       │   ├── lib/
│       │   └── pages/
│       │
│       ├── package.json
│       ├── tailwind.config.js
│       └── ...
│
├── .gitignore
└── README.md
```

---

# 13. Local Development Setup

## Prerequisites

Install the following:

- Node.js
- npm
- Git
- MongoDB or MongoDB Atlas

## Clone the Repository

```bash
git clone https://github.com/sumaiya0786/LastMile-Delivery-Tracker.git
cd LastMile-Delivery-Tracker
```

---

# 14. Backend Setup

Navigate to the backend:

```bash
cd project/backend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file inside:

```text
project/backend/.env
```

Example:

```env
MONGO_URL=your_mongodb_connection_string
DB_NAME=lastmile
JWT_SECRET=your_jwt_secret
CORS_ORIGINS=http://localhost:3000
PORT=8000
NODE_ENV=development
ADMIN_EMAIL=your_admin_email
ADMIN_PASSWORD=your_admin_password
DEMO_PASSWORD=your_demo_password
```

Start the backend:

```bash
npm start
```

For development with automatic restart:

```bash
npm run dev
```

---

# 15. Frontend Setup

Open another terminal and navigate to:

```bash
cd project/frontend
```

Install dependencies:

```bash
npm install --legacy-peer-deps
```

Configure the backend URL:

```env
REACT_APP_BACKEND_URL=http://localhost:8000
```

Start the frontend:

```bash
npm start
```

The frontend will be available at:

```text
http://localhost:3000
```

---

# 16. Frontend API Configuration

The frontend uses the following environment variable to communicate with the backend:

```text
REACT_APP_BACKEND_URL
```

The API base URL is constructed as:

```text
REACT_APP_BACKEND_URL/api
```

For local development:

```text
http://localhost:8000/api
```

For the deployed application:

```text
https://lastmile-delivery-tracker-wcgq.onrender.com/api
```

---

# 17. Production Build

From the frontend directory:

```bash
npm run build
```

The production build is generated in:

```text
project/frontend/build
```

---

# 18. Environment Variables

## Backend

| Variable | Description |
|---|---|
| `MONGO_URL` | MongoDB connection string |
| `DB_NAME` | MongoDB database name |
| `JWT_SECRET` | JWT signing secret |
| `CORS_ORIGINS` | Allowed frontend origin |
| `PORT` | Backend server port |
| `NODE_ENV` | Application environment |
| `ADMIN_EMAIL` | Admin account email |
| `ADMIN_PASSWORD` | Admin account password |
| `DEMO_PASSWORD` | Demo password |

## Frontend

| Variable | Description |
|---|---|
| `REACT_APP_BACKEND_URL` | Backend base URL |

Do not commit real credentials or `.env` files to the repository.

---

# 19. Authentication

The application uses JWT-based authentication and role-based access control.

Supported roles:

```text
Customer
Delivery Agent
Admin
```

Passwords are handled using `bcryptjs`.

Authenticated frontend API requests include the user's authorization token.

---

# 20. API Overview

The backend provides API functionality for the main application workflows.

### Authentication

- Customer registration
- Login
- Role-based authentication
- Authenticated user operations

### Orders

- Create orders
- Retrieve orders
- Retrieve order details
- Update order status
- Cancel orders
- Track order information
- Handle delivery workflows

### Agents

- Retrieve delivery agents
- Assign agents
- Manage assigned-order operations

### Zones

- Manage delivery zones
- Manage delivery areas
- Associate areas with zones

### Pricing

- Configure rate cards
- Configure B2B rates
- Configure B2C rates
- Configure intra-zone rates
- Configure inter-zone rates
- Configure COD surcharge

### Administration

- View orders
- Filter orders
- Assign agents
- Override order statuses
- Manage operational configuration

---

# 21. Database Overview

MongoDB is used as the primary database and Mongoose is used for database interaction.

The application stores information related to:

- Users
- Customers
- Delivery agents
- Orders
- Zones
- Areas
- Rate cards
- COD configuration
- Order tracking information
- Delivery and rescheduling information

Simplified relationship:

```text
User
 ├── Customer
 │     └── Orders
 │
 ├── Delivery Agent
 │     └── Assigned Orders
 │
 └── Admin

Order
 ├── Customer
 ├── Pickup Zone
 ├── Drop Zone
 ├── Assigned Agent
 ├── Pricing Information
 └── Tracking Information
```

---

# 22. Deployment

The application is deployed using Render as separate frontend and backend services.

## Frontend

https://lastmile-delivery-tracker-frontend.onrender.com

## Backend

https://lastmile-delivery-tracker-wcgq.onrender.com

The frontend communicates with the backend through:

```text
REACT_APP_BACKEND_URL
```

---

# 23. Frontend Deployment Configuration

The frontend is deployed as a Render Static Site.

```text
Root Directory:
project/frontend
```

Build command:

```text
npm install --legacy-peer-deps && DISABLE_ESLINT_PLUGIN=true npm run build
```

Publish directory:

```text
build
```

Frontend environment variable:

```text
REACT_APP_BACKEND_URL=https://lastmile-delivery-tracker-wcgq.onrender.com
```

---

# 24. Backend Deployment Configuration

The backend is deployed as a Render Web Service.

```text
Root Directory:
project/backend
```

Build command:

```text
npm install
```

Start command:

```text
npm start
```

Production environment variables are configured through the Render dashboard.

---

# 25. Testing Checklist

## Customer

- [ ] Register
- [ ] Login
- [ ] Create order
- [ ] Enter pickup and drop addresses
- [ ] Enter package dimensions
- [ ] Enter actual weight
- [ ] Select B2B
- [ ] Select B2C
- [ ] Select Prepaid
- [ ] Select COD
- [ ] Verify calculated delivery charge
- [ ] Confirm order
- [ ] View order history
- [ ] View order details
- [ ] View tracking timeline
- [ ] Test cancellation
- [ ] Test failed-delivery rescheduling

## Delivery Agent

- [ ] Login
- [ ] View assigned orders
- [ ] View order details
- [ ] Mark order as Picked Up
- [ ] Mark order as In Transit
- [ ] Mark order as Out for Delivery
- [ ] Mark order as Delivered
- [ ] Mark delivery as Failed

## Admin

- [ ] Login
- [ ] Manage zones
- [ ] Manage areas
- [ ] Configure rate cards
- [ ] Configure COD surcharge
- [ ] View orders
- [ ] Filter orders
- [ ] Manually assign delivery agent
- [ ] Trigger agent assignment
- [ ] Override order status

## Pricing

- [ ] Verify volumetric weight
- [ ] Verify billable weight
- [ ] Verify intra-zone pricing
- [ ] Verify inter-zone pricing
- [ ] Verify B2B pricing
- [ ] Verify B2C pricing
- [ ] Verify COD surcharge
- [ ] Verify final charge

## Tracking

- [ ] Verify status changes
- [ ] Verify tracking timeline
- [ ] Verify failed delivery
- [ ] Verify rescheduling
- [ ] Verify agent reassignment

---

# 26. System Design Summary

The application follows a client-server architecture consisting of a React frontend, Node.js/Express backend, and MongoDB database.

The frontend provides role-specific interfaces for customers, delivery agents, and administrators. It communicates with the backend through API requests.

The backend handles authentication, order management, pricing, agent assignment, delivery status updates, and database operations.

MongoDB provides persistent storage for users, orders, agents, zones, pricing configurations, and tracking information.

The pricing process uses package dimensions and actual weight to determine the billable weight. Pickup and drop zones determine whether the applicable pricing is intra-zone or inter-zone. The selected B2B/B2C order type determines the applicable rate configuration. For COD orders, the configured COD surcharge is added to the delivery charge.

Orders progress through the delivery lifecycle from creation to pickup, transit, out-for-delivery, and final delivery. Failed deliveries can enter the rescheduling workflow so that another delivery attempt can be arranged.

The separation of frontend, backend, and database layers allows the application to be independently deployed and maintained.

---

# 27. Security

Sensitive credentials should be stored using environment variables.

Do not commit:

```text
.env
.env.*
```

Production database credentials, JWT secrets, and passwords should never be stored directly in the source code or README.

Use placeholder values in `.env.example` when sharing the project.

---

# 28. Project Links

### Live Application

https://lastmile-delivery-tracker-frontend.onrender.com

### Backend API

https://lastmile-delivery-tracker-wcgq.onrender.com

### GitHub Repository

https://github.com/sumaiya0786/LastMile-Delivery-Tracker
