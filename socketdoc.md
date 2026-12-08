# Socket.IO API Documentation

This documentation provides separate Socket.IO event references for **Users** and **Drivers**. Payload types and sample data are Typescript-compliant (see [`ILocation`](#ilocation-type-definition)). A TypeScript socket client example is provided at the end.

---

## Authentication

```typescript
import { io, Socket } from "socket.io-client";

const socket: Socket = io("http://your-server-url", {
  // Provide correct token and account type for authentication!
  extraHeaders: {
    Authorization: "Bearer <YOUR_JWT_TOKEN>",
    account_type: "user", // or 'driver', 'vendor', 'staff'
  },
});
```

## Location Payload Structure

The location payload (for driver location updates) conforms to this interface:

### ILocation Type Definition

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

> **Note:**
>
> - `lat` and `lng` are **required**.
> - All other fields are **optional**.

---

## USERS (`account_type: "user"`)

### 1. Get Own Profile

- **Client emits:**  
  `users/profile`

  **Payload:** none

- **Server responds:**  
  `users/profile`

  **Sample Response:**

  ```json
  {
    "id": "user_123",
    "fullname": "Jane Doe",
    "email": "jane@example.com"
  }
  ```

---

### 2. Join a Driver's Room

- **Client emits:**  
  `join/driver`

  **Payload:**

  ```typescript
  // driverId as string
  "driver_id_456";
  ```

- **Server responds:**  
  `join/driver`

  **Sample Response:**

  ```typescript
  "drivers/driver_id_456";
  ```

---

### 3. Leave a Driver's Room

- **Client emits:**  
  `leave/driver`

  **Payload:**

  ```typescript
  "driver_id_456";
  ```

- **No direct event response**; but client will leave the specified driver's room.

---

### 4. Listen for Real-Time Driver Location Updates

- **Event to listen for:**  
  `drivers/location`

- **Sample Payload:**

  ```typescript
  {
    driverId: "driver_id_456",
    lat: 6.5244,
    lng: 3.3792,
    address: "13 Marina Rd",
    city: "Lagos",
    state: "Lagos",
    country: "Nigeria",
    placeId: "abc-def",
    updatedAt: "2024-06-01T09:10:12.000Z"
  }
  ```

---

## DRIVERS (`account_type: "driver"`)

### 1. Get Own Profile

- **Client emits:**  
  `drivers/profile`

  **Payload:** none

- **Server responds:**  
  `drivers/profile`

  **Sample Response:**

  ```json
  {
    "id": "driver_456",
    "fullname": "John Driver",
    "email": "driver@example.com"
  }
  ```

---

### 2. Update Own Location

- **Client emits:**  
  `drivers/update/location`

  **Payload:**

  ```typescript
  // ILocation (see above), possibly with extra fields e.g. bearing, accuracy (if supported)
  {
    lat: 6.5244,
    lng: 3.3792,
    address: "13 Marina Rd",
    city: "Lagos",
    country: "Nigeria",
    state: "Lagos",
    placeId: "abc-def"
  }
  ```

- **Server emits (to all room subscribers, i.e., listening users):**  
  `drivers/location`

  **Sample Payload:**

  ```typescript
  {
    driverId: "driver_456",
    lat: 6.5244,
    lng: 3.3792,
    address: "13 Marina Rd",
    city: "Lagos",
    state: "Lagos",
    country: "Nigeria",
    placeId: "abc-def",
    updatedAt: "2024-06-01T09:10:12.000Z"
  }
  ```

---

## TypeScript Socket.IO Client Example

```typescript
import { io, Socket } from "socket.io-client";

const socket: Socket = io("http://your-server-url", {
  // Provide correct token and account type for authentication!
  extraHeaders: {
    Authorization: "Bearer <YOUR_JWT_TOKEN>",
    account_type: "user", // or 'driver'
  },
});

// ---- USER EXAMPLES ----

// Listen to own profile
socket.emit("users/profile");
socket.on("users/profile", (profile) => {
  console.log("User Profile:", profile);
});

// Join a driver's room to get real-time updates
socket.emit("join/driver", "driver_id_456");

// Listen to live driver location
socket.on("drivers/location", (location) => {
  console.log("Live driver location:", location);
});

// Leave the room when no longer tracking
socket.emit("leave/driver", "driver_id_456");

// ---- DRIVER EXAMPLES ----

// Listen to own profile
socket.emit("drivers/profile");
socket.on("drivers/profile", (profile) => {
  console.log("Driver Profile:", profile);
});

// Send a location update (as a driver)
socket.emit("drivers/update/location", {
  lat: 6.5244,
  lng: 3.3792,
  address: "13 Marina Rd",
  city: "Lagos",
  country: "Nigeria",
  state: "Lagos",
  placeId: "abc-def",
});
// All users in the driver's room will receive a "drivers/location" event.

// ---- GENERAL ----
socket.on("connect", () => {
  console.log("Connected as", socket.id);
});
socket.on("disconnect", () => {
  console.log("Disconnected");
});
```

> ⚠️ **Replace `<YOUR_JWT_TOKEN>` and server URL appropriately.**

---

## Notes

- All events operate on the default namespace (`/`).
- The server enforces authentication using JWT tokens and account_type headers.
- Make sure to handle authentication and error events on the client.

---
