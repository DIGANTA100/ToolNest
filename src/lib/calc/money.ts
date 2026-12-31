export interface LoanRow {
  month: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
}

export interface Loan {
  /** Equal monthly payment, before rounding. */
  payment: number;
  total: number;
  interest: number;
  rows: LoanRow[];
}

/** Equal monthly payments on a falling balance. `yearlyRate` is in percent. */
export function loan(amount: number, yearlyRate: number, months: number): Loan {
  const rate = yearlyRate / 1200;
  const payment = rate === 0 ? amount / months : (amount * rate) / (1 - (1 + rate) ** -months);
  const rows: LoanRow[] = [];
  let balance = amount;
  for (let month = 1; month <= months; month += 1) {
    const interest = balance * rate;
    const principal = month === months ? balance : payment - interest;
    balance = Math.max(0, balance - principal);
    rows.push({ month, payment: principal + interest, interest, principal, balance });
  }
  const total = payment * months;
  return { payment, total, interest: total - amount, rows };
}

export interface Price {
  discount: number;
  afterDiscount: number;
  vat: number;
  /** What the customer pays. */
  total: number;
  beforeVat: number;
}

/** `included` means the price already contains the VAT. */
export function price(amount: number, discountRate: number, vatRate: number, included: boolean): Price {
  const discount = (amount * discountRate) / 100;
  const afterDiscount = amount - discount;
  const vat = included ? afterDiscount - afterDiscount / (1 + vatRate / 100) : (afterDiscount * vatRate) / 100;
  const total = included ? afterDiscount : afterDiscount + vat;
  return { discount, afterDiscount, vat, total, beforeVat: total - vat };
}

export interface Tip {
  tip: number;
  total: number;
  each: number;
  /** Tip as a percentage of the bill, after rounding. */
  rate: number;
}

/** `roundUp` lifts each person's share to a whole number and adds the rest to the tip. */
export function tip(bill: number, rate: number, people: number, roundUp: boolean): Tip {
  const plain = (bill * (1 + rate / 100)) / people;
  // The small margin keeps 25.000000001 from becoming 26.
  const each = roundUp ? Math.ceil(plain - 1e-9) : plain;
  const total = each * people;
  return { tip: total - bill, total, each, rate: bill === 0 ? 0 : ((total - bill) / bill) * 100 };
}

export const money = (value: number) =>
  value.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
