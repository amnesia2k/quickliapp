### Backend Coding Style Guide (Express + TypeScript)

This document defines how to implement **routes**, **controllers**, **services**, and **global error handling** in this codebase. It is written so it can be copied directly and given to another AI agent as implementation instructions.

---

## Overall Architecture

- **Stack**: Express + TypeScript + Mongoose.
- **Layers**:
  - **Routes**: Define HTTP endpoints and attach middleware.
  - **Controllers**: Translate HTTP requests into service calls and format HTTP responses.
  - **Services**: Contain business logic and data-access orchestration.
  - **Error handling**: Centralized using `CustomError`, `globalErrorhandler`, and `errorResponder`.
- **Responses**:
  - Always use the shared `respond` helper (`src/api/v1/utils/respond.ts`) to send JSON responses from controllers and error handlers.
- **Async**:
  - Use `async/await` everywhere.
  - Do **not** manually `try/catch` in controllers just to send error responses; let errors bubble to the global error handler unless you have a strong reason to catch them locally.

---

## Routes

**Location & naming**

- Place route files under `src/api/v1/app/routes/`.
- Use the `.route.ts` / `.routes.ts` suffix, mirroring the main controller name.
  - Example: `user.controller.ts` ↔ `users.route.ts`.
- Group related endpoints into a single router file (e.g. user auth/profile, wallet, products, admin, etc.).

**Imports & setup**

- Import `Router` from `express`.
- Import controllers from `../controllers/...`.
- Import validators from `../../utils/validators/...`.
- Import auth/other middlewares from `../middlewares/...`.
- Import and mount sub-routers for nested resources.

**Pattern**

- Always create a router instance and export it as default.

```typescript
import { Router } from "express";
import { loginUser, getProfile } from "../controllers/user.controller";
import {
  validateLogin,
  validateUpdateUser,
} from "../../utils/validators/user.validator";
import {
  verifyAuthToken,
  verifyRefreshAuthStateByTokenQuery,
} from "../middlewares/auth.middleware";
import UserService from "../../services/users/user.service";

const router = Router();

// Public routes
router.post("/auth/login", validateLogin, loginUser);

router.post(
  "/auth/refresh-token",
  validateRefreshUserAuthToken,
  verifyRefreshAuthStateByTokenQuery(UserService),
  /* controller */
);

// Authenticated routes
router.use(verifyAuthToken);
router.get("/my-profile", getProfile);
router.post("/update", validateUpdateUser /* controller */);

// Sub-routers
import ordersRouter from "./user.order.route";
import walletRouter from "./user.wallet.routes";

router.use("/orders", ordersRouter);
router.use("/wallet", walletRouter);

export default router;
```

**Conventions**

- **Path naming**:
  - Auth paths under `/auth/...` (e.g. `/auth/login`, `/auth/refresh-token`).
  - Resource groups as base paths (e.g. `/orders`, `/wallet`, `/cards`, `/notifications`).
- **Middleware order**:
  - Apply middleware in the order: validation → auth → business middleware → controller.
  - Use `router.use(verifyAuthToken)` when all following routes should be protected.
- **No inline business logic** in route files:
  - Route files only wire middleware and controllers. Business logic must live in services.

---

## Controllers

**Location & naming**

- Place controller files under `src/api/v1/app/controllers/`.
- Use the `.controller.ts` suffix.
- Group related controller functions per domain (e.g. `user.controller.ts`, `product.controller.ts`, `drivers.controller.ts`).

**Responsibilities**

- Accept `Request` and `Response` (and optionally `NextFunction` if really needed).
- Extract parameters from `req`:
  - `req.body`, `req.params`, `req.query`, headers, `req.user`, etc.
- Call the appropriate **service** function or method.
- Use the shared `respond` helper to send responses.
- Do **not**:
  - Access Mongoose models directly.
  - Contain complex business rules or calculations.

**Typical controller pattern**

```typescript
import { Request, Response } from "express";
import UserService from "../../services/users/user.service";
import respond from "../../utils/respond";

export const requestOtpForLogin = async (req: Request, res: Response) => {
  const data = req.body;
  const { message } = await UserService.requestOtpForLogin(data);
  respond(res, 200, message);
};

export const loginUser = async (req: Request, res: Response) => {
  const { message, user } = await UserService.login(req.body);
  respond(res, 200, message, user);
};

export const getProfile = async (req: Request, res: Response) => {
  const user = await UserService.getProfile(req.user._id);
  respond(res, 200, "User profile retrieved successfully", user);
};

export const updateUser = async (req: Request, res: Response) => {
  const user = await UserService.updateUser(req.user._id, req.body);
  respond(res, 200, "SUCCESS", user);
};
```

**Controller conventions**

- **Exports**:
  - Export each controller as a named `const` (e.g. `export const loginUser = ...`).
  - Do not use default exports for controllers.
- **Signatures**:
  - Use `async (req: Request, res: Response)`; explicitly type `Request`/`Response` when needed for clarity.
- **Responsibility boundary**:
  - Controllers only orchestrate request → service → response.
  - Error responses are not built manually; they are delegated to the global error handler via thrown errors.
- **Auth data**:
  - Assume `auth.middleware` attaches a typed `user` object to `req`.
  - Access current user via `req.user._id` and never parse JWT manually in controllers.

---

## Services

**Location & naming**

- Place services under `src/api/v1/services/<domain>/<name>.service.ts`.
  - Examples:
    - `src/api/v1/services/users/user.service.ts`
    - `src/api/v1/services/estimate/estimate.service.ts`
- Use `.service.ts` suffix.

**Responsibilities**

- Own **all business logic** and domain rules:
  - Aggregations and calculations (VAT, fees, payout logic, etc.).
  - Orchestration of multiple models or external APIs.
  - Domain-level validations and invariants.
- Do **not**:
  - Know about Express (`Request`, `Response`).
  - Use `res` or `next` directly.

**Class + instance pattern**

- Implement services as classes and export a single instance.

```typescript
import User from "../../models/User.model";
import { CustomError } from "../../utils";
import logger from "../../utils/logger/logger.util";

class UserServiceImpl {
  public async login(payload: { phone: string; code: string }) {
    // Domain rules, lookups, and mutations here
    const user = await User.findOne({ phone: payload.phone });
    if (!user) {
      throw new CustomError("User not found", 404);
    }

    // ... verify code, generate tokens, etc.

    return {
      message: "Login successful",
      user,
    };
  }

  public async getProfile(userId: string) {
    const user = await User.findById(userId);
    if (!user) {
      throw new CustomError("User not found", 404);
    }
    return user;
  }

  // Additional domain operations...
}

const UserService = new UserServiceImpl();
export default UserService;
```

**Service conventions**

- **Types & DTOs**:
  - For complex services, define `type`/`interface` DTOs at the top of the file (see `EstimateService` for a rich example).
  - Make public methods return well-shaped objects (e.g. `{ message, data }`) that controllers can pass straight to `respond`.
- **Methods**:
  - Public methods are what controllers call.
  - Private methods encapsulate reusable low-level logic (e.g. fee calculations, distance calculations, repository helpers).
- **Error handling**:
  - Throw `CustomError` for expected, domain-level errors (e.g. resource not found, invalid state).
  - Let unexpected errors propagate; they will be mapped by the global error handler.
- **Logging**:
  - Use `logger` (from `src/api/v1/utils/logger/logger.util`) for important events and debug info.
  - Avoid raw `console.log` in services except for very temporary debugging.
- **Performance**:
  - Use `Promise.all` and batched queries when fetching independent data (see `fetchEstimateContext` in `EstimateService`).

---

## Global Error Handling

**Files**

- Global error middleware:
  - `src/api/v1/app/middlewares/globalErrorHandler.ts`
- Error responder utility:
  - `src/api/v1/utils/errors/error.responder.ts`
- `CustomError`:
  - Defined in utilities and imported into `error.responder.ts`.

### Global error middleware

- Must conform to Express error middleware signature:
  - `(error, req, res, next)`.
- Delegates to `errorResponder`.

```typescript
import { NextFunction, Request, Response } from "express";
import { errorResponder } from "@/api/v1/utils/errors/error.responder";

export const globalErrorhandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  console.log("global error");
  errorResponder({ error, req, res, next });
};
```

**Usage in app bootstrap**

- Always register this after all routes:

```typescript
import { globalErrorhandler } from "./api/v1/app/middlewares/globalErrorHandler";

// ... all routes here
app.use(globalErrorhandler);
```

### Error responder

- Centralized mapping from error types to HTTP responses.
- Uses `respond` to keep a consistent JSON shape.
- Performs safe logging depending on environment.

```typescript
import { NextFunction, Request, Response } from "express";
import { JsonWebTokenError, TokenExpiredError } from "jsonwebtoken";
import { Error as MongooseError } from "mongoose";
import { MulterError } from "multer";
import { CustomError } from "..";
import ENV from "@/api/v1/constants/env.constant";
import { logger } from "../logger/logger.util";
import respond from "../respond";

type ErrorResponderArgs = {
  error: Error | any;
  req: Request;
  res: Response;
  next?: NextFunction;
};

export const errorResponder = ({
  error,
  req,
  res,
  next,
}: ErrorResponderArgs) => {
  if (ENV.NODE_ENV !== "production") console.error({ error });

  const e = error as CustomError;
  if (e?.message) logger.error(e.message);

  if (error instanceof CustomError) {
    return respond(res, error.statusCode, error.message, error.error);
  } else if (error instanceof Error) {
    return respond(res, 500, error.message);
  }

  if (error instanceof MongooseError.CastError)
    return respond(res, 400, error.message);

  if (error instanceof MongooseError) return respond(res, 500, error.message);

  if (error instanceof TypeError) return respond(res, 400, error.message);

  if (error instanceof TokenExpiredError)
    return respond(res, 401, error.message);

  if (error instanceof JsonWebTokenError)
    return respond(res, 401, error.message);

  if (error instanceof MulterError) return respond(res, 500, error.message);

  logger.error(error);
  return respond(res, 500, "unexpected error");
};
```

**Error conventions**

- **Creation**:
  - For expected business errors, throw `CustomError` from services with the correct `statusCode` and optional `error` payload.
- **No response logic in services**:
  - Services must never call `res` or `respond` directly.
  - All HTTP-level concerns stay in controllers and error handlers.
- **Environment-aware logging**:
  - Only print raw error objects to the console in non-production envs.
  - Use the shared `logger` for structured error messages.

---

## Quick Checklist for New Features

When implementing a new backend feature:

- **Service**
  - Add/extend a class in `src/api/v1/services/.../*.service.ts`.
  - Implement all business logic here.
  - Throw `CustomError` for domain errors.
- **Controller**
  - Add `async` controller functions in `src/api/v1/app/controllers/*.controller.ts`.
  - Extract data from `req`, call the service, and send the result with `respond`.
- **Routes**
  - Wire endpoints in `src/api/v1/app/routes/*.route.ts`:
    - `Router` → validators → auth middleware → controller.
- **Errors**
  - Rely on `globalErrorhandler` + `errorResponder` for error translation into HTTP responses.

This file is safe to copy to other projects or pass to other AI agents as the canonical description of how backend code should be structured in this repository.
