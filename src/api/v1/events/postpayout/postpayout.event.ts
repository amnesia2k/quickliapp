import EventEmitter from "node:events";
import { IVendorTransaction } from "../../models/VendorTransaction.model";
import OutletWalletService from "../../services/outlets/outlets.wallet.service";

class PostPayoutEmitter extends EventEmitter {}

const postPayoutEmitter = new PostPayoutEmitter();

export enum PostPayoutEvents {
  POST_VENDOR_PAYOUT = "POST_VENDOR_PAYOUT",
}

postPayoutEmitter.on(
  PostPayoutEvents.POST_VENDOR_PAYOUT,
  async (transaction: IVendorTransaction) => {
    await OutletWalletService.postVendorPayout(transaction);
  },
);

export default postPayoutEmitter;
