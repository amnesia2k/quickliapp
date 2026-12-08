# Quickli Rewards, Referrals & Gamification Capabilities

_This document outlines all currently implemented features and system behaviors concerning rewards, payments, points, and referrals to serve as a single source of truth for UX/UI design decisions._

---

## 1. Core Financial Accounting & Ledger Systems

The platform uses an explicit, double-entry style unified ledger to record all financial capabilities and guarantees full auditability.

### 1.1 User Wallets & Earnings

All user models (Customers, Riders, Vendors) possess two primary monetary trackers explicitly logged under their profiles:

- **Wallet (`wallet` object):** Holds balance and currency (Defaults: NGN). Customers use this to fund orders, Riders to hold daily operations, etc.

### 1.2 System Ledger (`Transactions` Model)

Every monetary movement regardless of nature is recorded in the overarching `Transactions` collection.

- **Movement Direction:** Flagged explicitly as `credit` (inflows) or `debit` (outflows).
- **Transaction Types Supported:**
  - `deposit`: Direct funding via payment gateway or card.
  - `order_payment`: Customer paying for ordered food/goods.
  - `refund`: Processed refunds flowing backward into the wallet.
  - `referral`: Passive or active earnings aggregated from bringing new users.
  - `loyaltypoint`: Redeemed gamified points converting directly into wallet credits.
- **Data Dependencies Recorded For Designers:** Invoices and Tx History rows should display states like `pending`, `successful`, `failed`, `reversed`, etc. They also include `reference` identifiers, `couponDiscount`, and `itemDiscount` info if applied.

### 1.3 Platform Debit Transactions Flow

To ensure the platform's overarching financial ledger strictly reflects every reward payout and promotion, a dual-entry debit model is executed behind the scenes.

- **Immediate Debiting Mechanism:** The moment a user's wallet is credited (whether it be a referral reward or a loyalty point redemption), the system immediately records a corresponding `PlatformTransaction` with a `debit` state (`transactionType: "debit"`).
- **Handling Pending vs. Successful Payouts:** If a payout is deferred, the platform debit record is initially saved with a `pending` status. Once the underlying event clears and the user's wallet is actively credited, the same record's status is promoted to `successful` using a secure upsert, ensuring no duplicate platform charges are created.
- **Categorization:** These platform debits are aliased cleanly under types like `referral_reward` or `promotion_reward` for easy analytics and tracking of platform funds.

---

## 3. The Referral System Architecture

Our infrastructure supports a robust Referral dynamic uniquely tailored for all 3 entities of the platform (Customers, Riders, Vendors). The system logs who referred who indefinitely and rewards behaviors both **actively** (immediate one-time reward) and **passively** (continuous recurring residuals).

### A. Customer-To-Customer Referrals

- **Referrer (The User who provided the code):**
  - **Active Reward:** Earns flat **₦500 Wallet Credit** immediately once the invited friend fully signs up and completes their _very first order_.
  - **Passive Reward:** Earns **₦100 Wallet Credit** passively on _every order_ the friend makes above ₦3,000 for the first 30 days of their lifecycle.
- **Referee (The invited Friend):**
  - **Active Reward:** Earns an automatic **₦1000 Order Discount** that triggers instantly on account creation.

### B. Rider-To-Rider Referrals

- **Referrer (Inviting Rider):**
  - **Active Reward:** None.
  - **Passive Reward:** Earns **₦50 Wallet Credit** recursively for _every delivery_ completed by the driver they recommended in their first 90 days.
- **Referee (New Rider):** No default starting credits currently.

### C. Vendor-To-Vendor Referrals

- **Referrer (Inviting Vendor Store):**
  - **Active Reward:** Earns **₦5000 Wallet Credit** purely triggered by the new vendor actively registering an approved account.
  - **Passive Reward:** None.
- **Referee (New Vendor):** No default starting credits currently.

_(Note to Designer: Vendors can also refer local customers. The system applies the exact Customer-To-Customer rules giving the Vendor ₦500 on first checkout and the Customer a ₦1000 Discount)._

### D. How Referrals are Saved & Evaluated (The Mechanics)

When a new user signs up using a referral code, the underlying core processes the linkage methodically:

- **Registration Phase:** The system validates the code across all allowed entities and creates a dedicated tracking record in the `Referral` collection linking the Referrer and Referee.
- **Status Assignment:**
  - If the Referrer is owed a one-time reward that hasn't triggered yet (waiting for a referee's first order), the referral is mapped as `pending`.
  - If the Referrer is eligible for a passive reward (recurring flat amount over time), the referral is marked as `active` and assigned a rigorous expiration date (e.g., 30 or 90 days from signup).
- **Trigger Phase:** Every time an eligible action happens (e.g., a delivery by a rider or an order over ₦3,000 by a customer), the system actively queries for an `active` referral document and credits the referrer's wallet.
- **Expiration and Limits:** The recurring payouts strictly monitor timeframes. If an event attempts to trigger a passive reward but the `expiresAt` timeframe has elapsed, the referral's status is automatically locked to `expired`, terminating further commissions.

---

## 4. Gamification: Points & Badges

To maximize retention, the codebase fully implements a Points & Milestones configuration where distinct activities award virtual currency ("points"). Accumulated points categorize users into exclusive VIP rank tiers.

### 4.1 Points-To-Wallet Conversions

- **Minimum Threshold:** Users cannot "cash out" points unless they surpass **100 Pts**.
- When redeemed, the system fires a `loyaltypoint` transaction and actively credits monetary value into the user's `wallet`.

### 4.2 Prestige Level Badges

Applies consistently across Customers, Vendors, and Riders driven solely by lifetime points.

- **Starter:** 0 – 999 pts
- **Influencer:** 1,000 – 3,999 pts
- **Ambassador:** 4,000 – 7,999 pts
- **Champion:** 8,000 – 12,999 pts
- **Legend:** 13,000+ pts

### 4.3 Earning Actions By Profile Type

**Customers Earning Events:**

- Completed Order = **+5** pts per order.
- High-Value Cart (Over ₦10,000) = **+10** pts.
- Active Week (5 consecutive orders in 1 week) = **+25** pts.
- 7-Day Streaks (Usage across 7 straight days) = **+20** pts.
- 30-Day Streaks (Usage across full month) = **+90** pts.

**Riders Earning Events:**

- Completed Delivery = **+3** pts.
- Hustler Daily (10 deliveries in single day) = **+20** pts.
- Centurion Level (Hitting milestone 100 total deliveries) = **+50** pts.
- 5 Star Rating (Per perfectly rated trip) = **+10** pts.
- 4 Star Rating = **+5** pts.
- 7-Day Login/Usage Streak = **+20** pts.
- 30-Day Login/Usage Streak = **+90** pts.

**Vendors Earning Events:**

- Successfully Fulfilled Order = **+5** pts.
- 50 Lifetime Orders Milestone = **+30** pts.
- 100 Lifetime Orders Milestone = **+50** pts.
- 5 Star Rating From Customer = **+15** pts.
- 4 Star Rating From Customer = **+8** pts. (Anything below 4 stars earns 0 pts).
- 30-Day Vendor Consistency Streak = **+100** pts.
