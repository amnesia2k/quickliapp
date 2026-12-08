import { Router } from "express";
import {
  deactivateAccount,
  reactivateAccount,
} from "../controllers/admin.accounts.controller";
import { validateAccount } from "../../utils/validators/admin.accounts.validator";
import { PERMISSIONS } from "../../utils/permissions";
import authorizeAdmin from "../middlewares/authorize.admin";

const router = Router({ mergeParams: true });

router.use(authorizeAdmin([PERMISSIONS.manage.customers]));

router.patch("/:accountId/deactivate", validateAccount, deactivateAccount);
router.patch("/:accountId/reactivate", validateAccount, reactivateAccount);

export default router;
