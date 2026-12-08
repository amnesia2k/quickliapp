# Order, Ride Request, and Delivery: Event & API Lifecycle Documentation

This documentation explains in **full technical detail** the lifecycle of an order from creation (user-initiated) to delivery completion, using **Socket.IO events**, **HTTP endpoints**, and the **relevant enums* and types* in the codebase. All steps reference **only real code logic\*\*—no assumptions.

---

## Prerequisites

Before integrating with or using this system, ensure the following:

- **Firebase Cloud Messaging (FCM) must be set up** for push notifications. All FCM tokens must be retrieved from the client and **saved to the respective user, driver, vendor, or staff profile** using the dedicated update endpoint.
  - The key for saving the token is `fcmToken`.
  - Example: PATCH `/users/me` `{ "fcmToken": "<USER_FCM_TOKEN>" }` (same for driver, vendor, staff endpoints)
- **WebSocket (Socket.IO) must be set up and working** for your platform or client. You must connect using a valid JWT and correct `account_type` in headers (see Authentication section below).
- **The `fcmToken` must be kept up-to-date** for the respective entity (user, driver, vendor, staff) in order for notifications and real-time events to function.

---

## Table of Contents

- [Authentication (Socket.IO)](#authentication)
- [Order Lifecycle: From Creation to Delivery Completion](#order-lifecycle-overview)
  - [Event/HTTP Sequences](#eventhttp-sequences)
  - [Lifecycle State Enums](#lifecycle-state-enums-and-types)
- [Real-Time Events Reference](#realtime-events-reference)
  - [Order Events](#order-events)
  - [Ride Request Events](#ride-request-events)
  - [Delivery Events](#delivery-events)
  - [Location Events](#location-events)
- [HTTP Endpoints Reference](#http-endpoints-reference)
- [User, Driver, Vendor/Staff: Roles in the Lifecycle](#role-perspectives)
  - [User Flow](#user-flow)
  - [Driver Flow](#driver-flow)
  - [Vendor/Staff Flow](#vendorstaff-flow)
- [TypeScript Socket.IO Client Integration](#typescript-socketio-client-example)
- [Notes](#notes)

---

---

## Prerequisites

Before integrating with or using this system, ensure the following:

- **Firebase Cloud Messaging (FCM) must be set up** for push notifications. All FCM tokens must be retrieved from the client and **saved to the respective user, driver, vendor, or staff profile** using the dedicated update endpoint.
  - The key for saving the token is `fcmToken`.
  - Example: PATCH `/users/update or /vendors/update or /staff/update or /drivers/update` `{ "fcmToken": "<USER_FCM_TOKEN>" }` (same for driver, vendor, staff endpoints)
- **WebSocket (Socket.IO) must be set up and working** for your platform or client. You must connect using a valid JWT and correct `account_type` in headers (see Authentication section below).
- **The `fcmToken` must be kept up-to-date** for the respective entity (user, driver, vendor, staff) in order for notifications and real-time events to function.

---

## Authentication

All real-time (Socket.IO) calls require:

```typescript
import { io, Socket } from "socket.io-client";
const socket: Socket = io("http://your-server-url", {
  extraHeaders: {
    Authorization: "Bearer <YOUR_JWT_TOKEN>",
    account_type: "user", // or "driver", "vendor", "staff"
  },
});
```

> Replace `<YOUR_JWT_TOKEN>` and set `account_type` per role.

---

## Order Lifecycle Overview

### 1. **Order Placement by User**

- User places an order (POST HTTP endpoint; not detailed here, see business logic).
- Order is created in state `"awaiting"`.
- **When a user places an order, vendor receives a notification from FCM and an `order/update` event via Socket.IO (`{"event":"order/update","data":"{...order}"}"`).**

### 2. **Vendor/Staff Accepts the Order**

- Vendor/staff then **accepts** the order (via endpoint).
- _Crucially_, **rider search begins ONLY after vendor acceptance**.

### 3. **Rider Search (`SEARCH_RIDERS` Event)**

- System emits `SEARCH_RIDERS` event (Internal Event - no need to listen)
- Calls search, finds nearby drivers.
- For each, creates a **ride request**.
- Sends a notification and emits `ride/request` **to the driver** via Socket.IO.<br>
  **Payload for ride request event:** `{"event":"ride/request","data":"{_id: \"...\", ...rideRequest}"}`

### 4. **Driver Receives Ride Request**

- **Socket event:** `ride/request` sent to each potential driver.
- **Payload:** serialized ride request, includes unique `_id` (ride request ID).

### 5. **Driver Accepts/Rejects Ride Request**

- **HTTP Endpoint:**
  - Accept: `POST /drivers/deliveries/requests/:requestId/accept`
  - Reject: `POST /drivers/deliveries/requests/:requestId/reject`
- Driver uses the `requestId` (from `ride/request` payload).
- The first driver to **accept**:
  - The request is converted to a **Delivery**.
  - Other ride requests for that order are invalidated.

### 6. **Delivery Flow Begins**

- New **Delivery** is created (with its own `_id`).
- Delivery enters status flow: **start-ride → pickup → dropoff → cancel**  
  (see [Delivery Lifecycle Enums](#lifecycle-state-enums-and-types)).

### 7. **Delivery Updates**

- **HTTP Endpoints** (driver only; all protected by auth):
  - Start ride: `PATCH /drivers/deliveries/:id/start-ride`
  - Pick up parcel: `PATCH /drivers/deliveries/:id/pickup`
  - Drop off parcel: `PATCH /drivers/deliveries/:id/dropoff` (`code` required for orders)
  - Cancel: `PATCH /drivers/deliveries/:id/cancel`

### 8. **Order/Delivery Updates Events**

- Whenever an **order or delivery** is updated, an event
  - **`order/update`** is emitted to _both business (vendor/staff) and User_.
  - Event is sent via Socket.IO; **payload:** `{"event":"order/update","data":"{...orderOrDeliveryUpdate}"}`

---

## Lifecycle State Enums and Types

> These values (from your TypeScript code) represent _delivery_ and _ride request_ states.

### Delivery States (`IDelivery`)

Relevant fields during lifecycle:

- `rideStarted: boolean`
- `parcelPickedUp: boolean`
- `parcelDelivered: boolean`
- `cancelled: boolean`
- `cancelledBy: "user" | "driver" | undefined`
- `rideStartedTimestamp?: string`
- `parcelPickedUpTimestamp?: string`
- `parcelDeliveredTimestamp?: string`
- `completed: boolean`

### Ride Request Fields (`RideRequest`)

Contains:

- `_id` (ride request ID, for accept/reject)
- `driverId`, `userId`, `orderId`, `pickup`, `dropoff`, etc.

---

## Realtime Events Reference

### Order Events

| Event Name     | Audience                     | When/Evidence                     | Example Payload                                      |
| -------------- | ---------------------------- | --------------------------------- | ---------------------------------------------------- |
| `order/update` | **User**<br>**Vendor/Staff** | When order or delivery is updated | `{"event":"order/update","data":"{...orderUpdate}"}` |

- Emitted after _any significant order/delivery update_, including delivery state changes.
- **On order placement:** Vendor receives both FCM notification and an `order/update` event.

---

### Ride Request Events

| Event Name     | Audience   | When Triggered                                                  | Example Payload                                                                        |
| -------------- | ---------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `ride/request` | **Driver** | When system is finding a rider after vendor/staff accepts order | `{"event":"ride/request","data":"{_id: \"121e21281j201jd02hw\", ...rideRequestData}"}` |

- Contains full ride request, including its `_id`. This is the identifier to accept/reject via endpoint.

---

### Delivery Events

All delivery state changes (start, pickup, dropoff, cancel) update the delivery (DB) and then emit `order/update` events (for user and vendor).

No dedicated socket event _per delivery state_; use `order/update`.

- **Example:** `{"event":"order/update","data":"{...orderOrDeliveryUpdate}"}`

---

### Location Events

See below for live driver tracking:

| Event Name                | Audience               | Description             |
| ------------------------- | ---------------------- | ----------------------- |
| `drivers/location`        | Users in driver's room | Real-time location data |
| `drivers/update/location` | Driver to server       | Driver pushes location  |

> **Note:** Driver location payloads are sent as JSON objects, not stringified, e.g. `{ lat, lng, ... }`.

#### ILocation Type

```typescript
export interface ILocation {
  lat: number;
  lng: number;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  placeId?: string;
}
```

---

## HTTP Endpoints Reference (Driver Delivery Flow)

_All under `/drivers/deliveries` — See driver deliveries routes_

| Endpoint                      | Purpose                                                    | Method | Body/Param         |
| ----------------------------- | ---------------------------------------------------------- | ------ | ------------------ |
| `/requests`                   | List ride requests (for driver)                            | GET    |                    |
| `/requests/:requestId`        | Get single ride request                                    | GET    |                    |
| `/requests/:requestId/accept` | Accept a ride request                                      | POST   |                    |
| `/requests/:requestId/reject` | Reject a ride request                                      | POST   |                    |
| `/`                           | List deliveries (assigned to driver)                       | GET    |                    |
| `/:id/start-ride`             | Mark delivery as started                                   | PATCH  |                    |
| `/:id/pickup`                 | Mark parcel picked up                                      | PATCH  |                    |
| `/:id/dropoff`                | Mark parcel delivered (requires `code` if linked to order) | PATCH  | `{ code: string }` |
| `/:id/cancel`                 | Cancel delivery (driver)                                   | PATCH  |                    |

---

## Role Perspectives

### User Flow

1. **Place Order:** Via HTTP API.
2. **Wait for Vendor Acceptance:** Nothing happens until vendor/staff accepts.
3. **Get Real-Time Updates via Events:**
   - On socket: listen to `order/update` for changes (rider assigned, delivery tracking, completed, etc).
     - **Payload:** `{"event":"order/update","data":"{...orderOrDeliveryUpdate}"}`
   - Also, can subscribe to driver's live location (see Location Events).
4. **Parcel/Order Fulfillment:** Track delivery progress via updates.

### Driver Flow

1. **Logged in Drivers:** May periodically get `ride/request` events (after an order is accepted by vendor/staff).
   - **Payload:** `{"event":"ride/request","data":"{_id: \"...\", ...rideRequest}"}`
2. **Accept/Reject Ride Request:** Use provided ride request `_id` in API endpoints.
3. **If Accepted:** Driver is assigned the delivery.
4. **Use Endpoints to Progress Delivery:**
   - PATCH `/drivers/deliveries/:id/start-ride`
   - PATCH `/drivers/deliveries/:id/pickup`
   - PATCH `/drivers/deliveries/:id/dropoff` (with code if required)
   - PATCH `/drivers/deliveries/:id/cancel`
5. **Updates:** All significant updates are emitted by `order/update` (to user and vendor/staff).

### Vendor/Staff Flow

1. **Get Orders:** Monitors new incoming orders via HTTP (typically).
2. **Accept Order:** Initiates rider search.
3. **Order Progress:** Receives all updates as `order/update` socket events (payload structure above).

---

## Real-Time Example Workflows

### A. **Order-to-Delivery Full Sequence**

```plaintext
User places order ---> Vendor accepts order
        |                    |
        |                System emits SEARCH_RIDERS
        |                    |
        |        For each nearby driver:
        |            - RideRequest.created
        |            - Socket emit "ride/request" ({"event":"ride/request","data":"{...}"})
        |                    |
        |<------- Any driver can accept using request _id via endpoint
        |                    |
        |         System creates Delivery (assigned to accepting driver)
        |                    |
        |         Delivery state updated using PATCH endpoints
        |                    |
        |    Each update triggers "order/update" socket event ({"event":"order/update","data":"{...}"})
        |                    |
User and Vendor/Staff see live updates; all track driver's progress via "drivers/location"
```

---

## TypeScript Socket.IO Client Example

```typescript
import { io, Socket } from "socket.io-client";

const socket: Socket = io("http://your-server-url", {
  extraHeaders: {
    Authorization: "Bearer <YOUR_JWT_TOKEN>",
    account_type: "user", // or "driver", "vendor"
  },
});

// ---- Listen to order/delivery updates ----
socket.on("order/update", (orderOrDelivery) => {
  console.log("Order/Delivery update:", orderOrDelivery);
});

// ---- USER: Track driver's live location ----
socket.on("drivers/location", (location) => {
  console.log("Live driver location:", location);
});

// ---- DRIVER: Receive ride request ----
socket.on("ride/request", (rideRequest) => {
  // rideRequest._id is needed for accept/reject endpoint
  console.log("New ride request:", rideRequest);
});

// ---- DRIVER: Accept ride request example ----
// fetch('POST /drivers/deliveries/requests/:requestId/accept')

// ---- GENERAL ----
socket.on("connect", () => {
  console.log("Connected as", socket.id);
});
socket.on("disconnect", () => {
  console.log("Disconnected");
});
```

---

## Notes

- **All socket events use default namespace (`/`).**
- **Authentication:** Requires JWT and `account_type` in headers.
- **No ride requests are created or sent to drivers until vendor/staff accepts the order.**
- **All progressive states and event names are reflected directly from codebase.**
- **For any change in order or delivery, `order/update` is sent to both user and vendor/staff.**
- **Drivers get individual ride requests with unique `_id` for accepting/rejecting via HTTP API.**

---
