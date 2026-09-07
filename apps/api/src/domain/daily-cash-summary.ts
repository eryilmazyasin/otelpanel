import type { PaymentMethod } from "@otelpanel/contracts";

import type { DailyCashMovement, DailyCashTotals } from "./daily-cash-summary.types.js";

const paymentMethods: PaymentMethod[] = ["cash", "credit_card", "bank_transfer", "other"];

export const normalizeCashierPaymentMethod = (method: string | null): PaymentMethod => paymentMethods.includes(method as PaymentMethod)
  ? method as PaymentMethod
  : "other";

export const getDailyCashTotals = (movements: DailyCashMovement[]): DailyCashTotals => {
  const methods = paymentMethods.map((method) => ({ method, paymentsMinor: 0n, refundsMinor: 0n, netMinor: 0n }));

  movements.forEach((movement) => {
    const method = methods.find((item) => item.method === normalizeCashierPaymentMethod(movement.paymentMethod));
    if (!method) return;
    if (movement.type === "payment") method.paymentsMinor += movement.amountMinor;
    else method.refundsMinor += movement.amountMinor;
    method.netMinor = method.paymentsMinor - method.refundsMinor;
  });

  const totalPaymentsMinor = methods.reduce((total, method) => total + method.paymentsMinor, 0n);
  const totalRefundsMinor = methods.reduce((total, method) => total + method.refundsMinor, 0n);
  return {
    totalPaymentsMinor,
    totalRefundsMinor,
    netCollectedMinor: totalPaymentsMinor - totalRefundsMinor,
    methods,
  };
};
