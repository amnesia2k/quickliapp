# Promotions & Referrals System Analysis

This document provides a technical overview of the promotions and loyalty system implemented in `src/api/v1/services/promotions/userpromotions`.

## 1. Architectural Overview

The system follows a polymorphic design pattern using an **Abstract Base Class (ABC)** to share core logic while allowing entity-specific specializations.

### Core Engine: `BasePromotionsService`

Located in `base.ts`, this class provides the shared infrastructure for:

- **Rule Resolution**: Orchestrates how configurations are fetched and applied.
- **Referral Lifecycle**: Manages linking referrers to referees and awarding one-time or recurring rewards.
- **Loyalty Points & Gamification**: Handles point accumulation, tier upgrades (Starter → Legend), and point-to-wallet redemption.
- **Ledger Consistency**: Every reward payout automatically triggers a recording in `PlatformTransactions` to maintain a balanced platform-wide ledger.

## 2. Specialized Services

| Service                       | Target    | Key Behavior                                                                                          |
| :---------------------------- | :-------- | :---------------------------------------------------------------------------------------------------- |
| **UserPromotionsService**     | Customers | Rewards referrers typically after the referee's **first completed order**.                            |
| **BusinessPromotionsService** | Vendors   | Implements a **Pending Reward** system; rewards are only released once the vendor completes an order. |
| **DriverPromotionsService**   | Riders    | Specialized for delivery-based events and rider-to-rider referrals.                                   |

## 3. Key Features

- **Standard Referrals**: One-time rewards applied on specific events.
- **Passive Rewards**: Recurring rewards with configurable durations and minimum volume thresholds.
- **Dynamic Tiering**: Users automatically move up levels as they accumulate points.
- **Ledger Auditing**: All rewards have a corresponding platform debit record for transparency and financial auditing.

## 4. Logical Flow (Referral Setup)

1.  **Detection**: Identity the owner of the referral code (User vs. Business vs. Driver).
2.  **Linking**: Persist the relationship in the `Referral` model.
3.  **Reward Initiation**:
    - **Referee**: Immediately receive coupons/discounts (if enabled).
    - **Referrer**: Referral status set to `pending` or `active` based on config.
