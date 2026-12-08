import ENV from "./env.constant";

export const DiditWorkflows = {
  dev: "0329e1d9-1a80-4c83-a295-1352374cae05",
  prod: "fe38e8c9-930d-4333-bcd0-c7acc2574ddb",
};

export const DIGIT_WORKFLOW_ID =
  ENV.NODE_ENV === "production" ? DiditWorkflows.prod : DiditWorkflows.dev;

export const DIGIT_API_KEY =
  ENV.NODE_ENV === "production"
    ? ENV.DIGIT_PROD_API_KEY
    : ENV.DIGIT_SANDBOX_API_KEY;
