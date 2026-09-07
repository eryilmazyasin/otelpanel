import type { PaymentMethod } from "@otelpanel/contracts";

export type DailyCashMovement = {
  type: "payment" | "refund";
  amountMinor: bigint;
  paymentMethod: string | null;
};

export type DailyCashMethodTotals = {
  method: PaymentMethod;
  paymentsMinor: bigint;
  refundsMinor: bigint;
  netMinor: bigint;
};

export type DailyCashTotals = {
  totalPaymentsMinor: bigint;
  totalRefundsMinor: bigint;
  netCollectedMinor: bigint;
  methods: DailyCashMethodTotals[];
};
