import { ResolveAccount } from "@/api/v1/services/paystack/paystack-sdk/verification/interface";
import PaystackService from "../paystack/paystack.service";

class VerificationServiceImpl {
  async listBanks() {
    const res = await PaystackService.misc.banks({
      country: "Nigeria",
    });

    return (
      res?.data?.map((bank: any) => ({
        id: bank.id,
        code: bank.code,
        name: bank.name,
        active: bank.active,
        type: bank.type,
        country: bank.country,
        currency: bank.currency,
      })) || []
    );
  }

  async resolveAccountDetails(data: ResolveAccount) {
    if (
      process.env.NODE_ENV === "development" &&
      Number(data.account_number) === 9025649213 &&
      Number(data.bank_code) === 999992
    ) {
      return {
        account_number: "9025649213",
        account_name: "John Daniels Adeyemi",
        bank_id: 171,
      };
    }

    const res = await PaystackService.verification.resolveAccount(data);
    return res.data;
  }
}

const VerificationService = new VerificationServiceImpl();
export default VerificationService;
