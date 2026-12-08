import { AxiosError } from "axios";
import { CustomError } from "@/api/v1/utils";
import ENV from "@/api/v1/constants/env.constant";
import { NODE_ENV } from "@/api/v1/constants";
import { Paystack as PaystackSdk } from "@/api/v1/services/paystack/paystack-sdk";

export const PAYSTACK_KEY = (
  ENV.NODE_ENV === NODE_ENV.prod
    ? ENV.PAYSTACK_LIVE_SECRET_KEY
    : ENV.PAYSTACK_TEST_SECRET_KEY
)!;

export const PAYSTACK_CUSTOMER_ON_BEHALF_EMAIL = "devops@quickliapp.com";

class PaystackServiceImpl extends PaystackSdk {
  private percentage = 1.5 / 100;

  redirectUrl = "https://standard.paystack.co/close";

  constructor() {
    super(PAYSTACK_KEY);

    this.http.interceptors.response.use(
      (response) => response,
      (error: AxiosError<any>) => {
        console.error(error.response?.data);
        const message = error.response?.data?.message;
        throw new CustomError(message, error.status!, error.response?.data);
      },
    );
  }

  /**
   * Calculate The Amount after substracting the fees
   * @param amount Amount in Kobo (a percentage more than the original amount!)
   * @param percentage percentage defaults to 1.5%
   * @returns {number} The Original amount
   */
  getAmount(amount: number, percentage: number = this.percentage): number {
    const additionalFees = amount > 250000 ? 10000 : 0;

    const fee = amount * percentage + additionalFees;
    const newAmount = amount - fee;

    return newAmount;
  }
}

// ERRORS
// {
//   status: false,
//   message: 'Could not resolve account name. Check parameters or try again.',
//   meta: {
//     nextStep: "Ensure that you're passing the correct bank code. Use the List Banks Endpoint to get the list of all available banks and their corresponding bank codes"
//   },
//   type: 'validation_error',
//   code: 'invalid_bank_code'
// }

const PaystackService = new PaystackServiceImpl();
export default PaystackService;
