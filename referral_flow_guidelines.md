# Quickli Referral & Reward System: Frontend Integration Guide

This guide explains how to integrate the backend referral system into the frontend apps (Customer, Rider, and Vendor).

---

## 1. How to Refer Someone

To refer a new user, they must pass your **Referral Code** as `referredByCode` during their signup/onboarding process.

### A. Customers (User-to-User)

- **Primary Endpoint**: `POST /v1/users/auth/login`
- **Secondary Endpoint (Profile Setup)**: `POST /v1/users/setup-account`
- **Payload**:

  ```json
  {
    "fullname": "...",
    "referredByCode": "REF12345"
  }
  ```

### B. Riders (Driver-to-Driver)

- **Endpoint**: `POST /v1/drivers/auth/signup`
- **Payload**:

  ```json
  {
    "fullname": "...",
    "email": "...",
    "phone": "...",
    "password": "...",
    "referredByCode": "REF67890"
  }
  ```

### C. Vendors (Vendor-to-Vendor)

- **Automatic Flow**: When a Vendor (User) signs up with a `referredByCode`, that code is stored on their `Vendor` model.
- When they later create a business via `POST /v1/business/onboarding/setup-business-info`, the system automatically transfers the `referredByCode` from the Vendor to the Business and triggers the referral logic. _No extra work is needed from the frontend during business setup._

---

## 2. How to Get Your Referral Code

To display a user's own referral code in their profile or "Refer and Earn" screen:

### Customers & Riders

- **Endpoint**: `GET /v1/users/my-profile` or `GET /v1/drivers/my-profile`
- **Response Property**: `referralCode` (string)

### Vendors

- **Endpoint**: `GET /v1/business/`
- **Response Property**: `referralCode` (string)

---

## 3. How to View Your Referrals

To show a list of people you have referred and their status:

### Customer Referrals

- **Endpoint**: `GET /v1/users/promotions/referrals`

### Rider Referrals

- **Endpoint**: `GET /v1/drivers/promotions/referrals`

### Vendor Referrals

- **Endpoint**: `GET /v1/business/promotions/referrals`

**Response Example**:

```json
{
  "status": "success",
  "message": "success",
  "data": {
    "docs": [
      {
        "_id": "69c150b983a2...",
        "userId": "68a5c7e86e...",
        "userType": "vendor",
        "referreeId": "69c150b8...",
        "code": "qkirw3",
        "referreeType": "user",
        "earnings": 5000,
        "status": "completed",
        "expiresAt": "2026-03-23T14:39:53.445Z",
        "createdAt": "2026-03-23T14:39:53.445Z",
        "referree": {
          "fullname": "John Doe",
          "email": "johndoe@email.com",
          "phone": null,
          "profilePicture": null
        }
      }
    ],
    "totalDocs": 1,
    "limit": 10,
    "page": 1,
    "totalPages": 1,
    "pagingCounter": 1,
    "hasPrevPage": false,
    "hasNextPage": false,
    "prevPage": null,
    "nextPage": null
  }
}
```

---

## 4. Account Type Restrictions

The system ensures only valid referral flows are allowed:

- **Users** can be referred by other **Users** or **Vendors**.
- **Businesses (Vendors)** can only be referred by other **Vendors**.
  -\*Drivers (Riders)**can only be referred by other**Drivers\*\*.

If an invalid code is used (e.g., a driver code used by a customer), the API returns:
`400 Bad Request: "This referral code is not supported!"`

---

## 5. Gamified Level System

Every user, driver, and vendor has a `level` based on their total earned points:

- **Starter**: 0 - 999 points
- **Influencer**: 1,000 - 1,999 points
- **Ambassador**: 2,000 - 2,999 points
- **Champion**: 3,000 - 3,999 points
- **Legend**: 4,000+ points

This property is available on the user profile (`level`) and is automatically updated each time points are earned.

---

## 6. Earning & Redeeming Points

**Earning Points**:
Depending on the user type, points are automatically tracked via an `ActivityLog` or entity-specific actions (e.g., successful deliveries, 5-star ratings, consecutive logins). Points add up on the `points` field stored directly on the user/driver/business document.

**Redeeming Points**:
Users can convert their points directly into Wallet Credit using the points redemption endpoint (`POST /v1/{entity}/promotions/points/redeem`).

- Points are converted at a predefined rate (default `1 point = 1 NGN`).
- There is a minimum threshold required to redeem (default `1000 points`).
- The wallet top-up will appear in their transaction history as `loyaltypoint`.

---

## 7. Gamification & Dashboard Endpoints

To power the "Refer & Earn" schemas or point dashboard UIs, a set of unified promotion endpoints are available across all user types. The base paths differ slightly by account type:

- **Customers**: `/v1/users/promotions`
- **Riders**: `/v1/drivers/promotions`
- **Vendors**: `/v1/business/:businessId/promotions`

_(In the endpoint definitions below, `{baseUrl}` represents the appropriate prefix above)._

### A. Promotions Info (`GET {baseUrl}/info`)

Provides a high-level overview of the user’s point balances, referral counts, and current tier level.

```json
{
  "status": "success",
  "message": "success",
  "data": {
    "referrals": {
      "total": 3,
      "active": 0,
      "completed": 3,
      "earnings": 5000,
      "earningsToday": 0
    },
    "points": {
      "total": 100,
      "pointsMadeThisMonth": 100
    }
  }
}
```

### B. Promotions Config (`GET {baseUrl}/config`)

Returns the dynamic configuration dictating how users can earn points, what the multipliers are, and the XP thresholds required for each Tier/Level. Use this to render the rules dynamically.

### C. Points Ledger (`GET {baseUrl}/points`)

Fetches a paginated timeline of every point transaction the user has been credited with or redeemed.

- **Support Query Params**: `?page=1&limit=10`

```json
{
  "status": "success",
  "message": "success",
  "data": {
    "docs": [
      {
        "_id": "69c5101d0...",
        "title": "(MOCK) 30 Days Consistency Streak",
        "category": "BONUS",
        "point": 100,
        "pointBalance": 100,
        "userId": "68a5c7e...",
        "userType": "vendor",
        "redeemmed": false,
        "status": "credited",
        "createdAt": "2026-03-26T10:53:17.456Z"
      }
    ],
    "totalDocs": 1,
    "limit": 10,
    "page": 1,
    "totalPages": 1,
    "pagingCounter": 1,
    "hasPrevPage": false,
    "hasNextPage": false,
    "prevPage": null,
    "nextPage": null
  }
}
```

### D. redeem Points (`POST {baseUrl}/points/redeem`)

Triggers the conversion of liquid points into raw NGN wallet credit.

**Requires**: Nothing in payload, just an authorized token. Will fail if the user's points balance is below the configured `minPoints` threshold.

### E. Business Dashboard Stats (`GET /v1/business/:businessId/promotions/stats`)

Currently unique to businesses, this aggregates advanced charts like "Points Growth Trend" and "Consistency Rating":

```json
{
  "status": "success",
  "message": "success",
  "data": {
    "totalPoints": {
      "value": 100,
      "subtitle": "+100 this month"
    },
    "milestoneBonuses": {
      "value": 0,
      "subtitle": "Active"
    },
    "consistencyRating": {
      "value": "0%",
      "subtitle": "Getting started"
    },
    "pointsGrowthTrend": [
      { "day": "Mon", "points": 0 },
      { "day": "Tue", "points": 0 },
      { "day": "Wed", "points": 0 },
      { "day": "Thu", "points": 100 },
      { "day": "Fri", "points": 0 },
      { "day": "Sat", "points": 0 },
      { "day": "Sun", "points": 0 }
    ],
    "pointsDistribution": [
      { "name": "Orders", "value": 0 },
      { "name": "Ratings", "value": 0 },
      { "name": "Milestones", "value": 0 },
      { "name": "Referrals", "value": 0 }
    ]
  }
}
```
