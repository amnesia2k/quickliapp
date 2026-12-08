export enum SmsTemplates {
  verification = "verification",
  login = "login",
  passwordReset = "passwordReset",
}

export const SmsMessages = {
  verification: (code: string, expiry = 5) =>
    `Your QuickliApp verification code is ${code}. It expires in ${expiry} minutes`,
  login: (code: string, expiry = 5) =>
    `Your QuickliApp login code is ${code}. It expires in ${expiry} minutes`,
  passwordReset: (code: string, expiry = 5) =>
    `Your QuickliApp recovery code is ${code}. It expires in ${expiry} minutes`,
};
