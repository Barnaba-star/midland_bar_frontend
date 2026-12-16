import { LoyaltyProgressComponent } from '../../loyalty-progress/loyalty-progress';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { Authentication } from '../../../services/authentication';
import { OfflineService } from '../../../offline/offline.service';
import { ServiceBarMethod } from '../../../../pos/service-bar-method';
import { LoyaltyProgress, DebtCustomer, LoyaltyCard, LoyaltyRule } from '../../../../pos/BarModel';
import { CustomerPin } from '../../customer-pin/customer-pin';

/** The ways a bill can be paid - the same set the backend accepts. */
export const PAYMENT_METHODS = ['cash', 'mpesa', 'tigopesa', 'airtelmoney', 'halopesa', 'bank'];

/** Not money in: the bar gives this part free out of the customer's monthly offer (ofa). Online only. */
export const OFFER_METHOD = 'ofa';

interface PaymentRow {
  method: string;
  amount: number | null;
  /** Cash only: what the customer handed over. */
  tendered: number | null;
  /** Ofa only: the customer it is for. */
  customerUid?: string;
}

export interface PayBillResult {
  payments: { method: string; amount: number; tendered?: number; customerUid?: string }[];
  /** Asante (owner, 2026-12-15): paid more than the bill - the extra is a thank-you for the waiter. */
  tip?: { amount: number; method: string };
}

/**
 * Paying a bill. One row by default - the whole bill, cash - and more rows
 * to split it (10,000 cash + 5,000 M-Pesa). Cash rows take what was handed
 * over and show the change. It closes only once the rows add up exactly.
 */
@Component({
  selector: 'app-pay-bill-dialog-component',
  imports: [LoyaltyProgressComponent, FormsModule, MatIconModule, DecimalPipe, TranslatePipe, CustomerPin],
  templateUrl: './pay-bill-dialog-component.html',
  styleUrl: './pay-bill-dialog-component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PayBillDialogComponent {
  private auth = inject(Authentication);
  private offline = inject(OfflineService);
  private barService = inject(ServiceBarMethod);
  private cdr = inject(ChangeDetectorRef);

  /** Ofa only with internet (debts / deni were taken out 2026-12-03). */
  readonly methods = this.auth.hasPermission('VIEW_DEBT') && this.offline.online()
    ? [...PAYMENT_METHODS, OFFER_METHOD]
    : PAYMENT_METHODS;
  readonly offer = OFFER_METHOD;
  rows: PaymentRow[];
  error = '';

  rule: LoyaltyRule | null = null;
  /** The server's answer: the bill reached the rule's amount and has no customer yet. */
  serverAsks = false;
  /** The customer who typed their PIN on this bill here - ofa is only for them. */
  card: LoyaltyCard | null = null;
  askPin = false;
  noCode = false;
  /** Answered "no code": the form opens on signing up. */
  signUp = false;

  get onBill(): string | null {
    return this.card?.name ?? this.data.loyaltyCustomerName ?? null;
  }

  get onBillUid(): string | null {
    return this.card?.uid ?? this.data.loyaltyCustomerUid ?? null;
  }

  /** Big enough to count for a customer, and no one is on the bill yet. */
  get asksForCode(): boolean {
    return this.serverAsks && !!this.data.billUid && !this.onBill;
  }

  /** The customer's month so far: bills paid of the rule's count, and unpaid ones. */
  progress: LoyaltyProgress | null = null;

  found(card: LoyaltyCard): void {
    this.card = card;
    this.askPin = false;
    this.progress = card.loyalty ?? null;
    if ((card.offerNow ?? 0) > 0 && !this.rows.some((r) => r.method === OFFER_METHOD)) {
      this.autoOffer(card.uid, card.offerLeft, card.offerNow ?? 0);
      this.cdr.markForCheck();
      return;
    }
    for (const r of this.rows) {
      if (r.method === OFFER_METHOD) {
        r.customerUid = card.uid;
      }
    }
    this.cdr.markForCheck();
  }

  /** Customers with offers, fetched the first time a row turns to Ofa. */
  customers: DebtCustomer[] | null = null;

  constructor(
    /** method: start on this one (a bill noted "paid by phone"); note: that note, shown to check against. */
    @Inject(MAT_DIALOG_DATA) public data: {
      code: string; total: number; lines: any[]; method?: string; note?: string; customerUid?: string;
      /** The bill, so a customer can type their PIN on it; who already did. */
      billUid?: string; loyaltyCustomerUid?: string | null; loyaltyCustomerName?: string | null;
      /** The bill's waiter - the extra paid can be their asante. */
      staffName?: string | null;
    },
    private dialogRef: MatDialogRef<PayBillDialogComponent, PayBillResult>,
  ) {
    // The server adds the bill up and says whether to ask for the customer's code.
    const askUid = data.billUid;
    if (askUid) {
      this.barService.loyaltyAsk(askUid).subscribe({
        next: (res) => {
          const a = res?.data;
          this.rule = a ? { enabled: a.enabled, minBill: a.minBill, billsNeeded: 0, periodDays: 0, rewardAmount: 0 } : null;
          this.serverAsks = !!a?.ask;
          this.progress = a?.loyalty ?? null;
          if (a?.customerUid && (a.offerNow ?? 0) > 0) {
            this.autoOffer(a.customerUid, a.offerLeft ?? a.offerNow ?? 0, a.offerNow ?? 0);
          }
          this.cdr.markForCheck();
        },
        error: () => {},
      });
    }
    const start = data.method && this.methods.includes(data.method) ? data.method : 'cash';
    this.rows = [{ method: start, amount: data.total, tendered: null }];
    // Noted ofa at Staff Sell: that customer is already chosen.
    if (start === OFFER_METHOD) {
      this.rows[0].customerUid = data.customerUid;
      this.loadCustomers();
    }
  }

  // ---- Asante (owner, 2026-12-15): 34,000 bill, 39,000 paid - 5,000 for the waiter.
  tipOpen = false;
  tipAmount: number | null = null;
  tipMethod = 'cash';

  /** Only with a waiter on the bill and internet (it is recorded after the bill is paid). */
  get tipAllowed(): boolean {
    return !!this.data.staffName && !!this.data.billUid && this.offline.online();
  }

  get tip(): number {
    return this.tipOpen ? Math.max(0, Math.round(Number(this.tipAmount) || 0)) : 0;
  }

  /** The first cash row: a cash asante comes out of what was handed over there. */
  private get cashRow(): PaymentRow | undefined {
    return this.rows.find((r) => r.method === 'cash');
  }

  /** Cash handed over beyond the bill, before any of it is asante. */
  get spareCash(): number {
    const r = this.cashRow;
    if (!r || r.tendered === null || r.tendered === undefined || `${r.tendered}` === '') return 0;
    return Math.max(0, (Number(r.tendered) || 0) - (Number(r.amount) || 0));
  }

  openTip(): void {
    this.tipOpen = true;
    this.tipMethod = this.rows[0]?.method && this.rows[0].method !== OFFER_METHOD ? this.rows[0].method : 'cash';
  }

  /** "Chenji ni asante": the change left in the drawer goes to the waiter. */
  changeIsTip(): void {
    this.tipOpen = true;
    this.tipMethod = 'cash';
    this.tipAmount = this.spareCash;
  }

  closeTip(): void {
    this.tipOpen = false;
    this.tipAmount = null;
  }

  get tipMethods(): string[] {
    return PAYMENT_METHODS;
  }

  get paid(): number {
    return this.rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  }

  get remaining(): number {
    return this.data.total - this.paid;
  }

  change(row: PaymentRow): number | null {
    if (row.method !== 'cash' || row.tendered === null || row.tendered === undefined || `${row.tendered}` === '') {
      return null;
    }
    const tipHere = this.tipMethod === 'cash' && row === this.cashRow ? this.tip : 0;
    return (Number(row.tendered) || 0) - (Number(row.amount) || 0) - tipHere;
  }

  /** A new row starts with whatever is still owed. */
  addRow(): void {
    const used = new Set(this.rows.map((r) => r.method));
    const method = this.methods.find((m) => !used.has(m)) ?? 'cash';
    this.rows = [...this.rows, { method, amount: this.remaining > 0 ? this.remaining : null, tendered: null }];
  }

  removeRow(index: number): void {
    if (this.rows.length <= 1) {
      return;
    }
    this.rows = this.rows.filter((_, i) => i !== index);
  }

  /** Put what is still owed onto this row. */
  fillRemaining(row: PaymentRow): void {
    row.amount = (Number(row.amount) || 0) + this.remaining;
  }

  get canPay(): boolean {
    return this.remaining === 0 && this.rows.every((r) => Number(r.amount) > 0 && (this.change(r) ?? 0) >= 0)
      && this.rows.every((r) => r.method !== OFFER_METHOD || this.offerOk(r))
      && (!this.tipOpen || this.tip === 0 || this.tip >= 100);
  }

  /** A row turned to Ofa: bring the customers in. */
  methodChanged(row: PaymentRow): void {
    if (row.method !== OFFER_METHOD) {
      row.customerUid = undefined;
      return;
    }
    // Ofa: only the customer who typed their PIN on this bill.
    if (row.method === OFFER_METHOD) {
      row.customerUid = this.onBillUid ?? undefined;
    }
    if (this.customers === null) {
      this.loadCustomers();
    }
  }

  private loadCustomers(): void {
    this.barService.findDebtCustomers().subscribe({
      next: (res) => {
        this.customers = res?.data ?? [];
        this.cdr.markForCheck();
      },
      error: () => {
        this.customers = [];
        this.cdr.markForCheck();
      },
    });
  }

  customerOf(row: PaymentRow): DebtCustomer | undefined {
    return this.customers?.find((c) => c.uid === row.customerUid);
  }

  /** The customer is chosen and the part fits in what is left of their offer this month. */
  offerOk(row: PaymentRow): boolean {
    const left = this.offerLeftOf(row);
    return !!row.customerUid && row.customerUid === this.onBillUid && left > 0 && (Number(row.amount) || 0) <= left;
  }

  /** What the customer on the bill has left of their offer this month, told by the server. */
  private autoLeft: { uid: string; left: number } | null = null;

  /**
   * The customer on the bill has an offer: it comes off by itself - an ofa
   * row for it, and the first row keeps only what is left to pay.
   */
  private autoOffer(uid: string, left: number, off: number): void {
    if (!this.offers || off <= 0) {
      return;
    }
    this.autoLeft = { uid, left };
    const rest = this.data.total - off;
    const first = this.rows[0];
    if (rest > 0) {
      first.amount = rest;
      this.rows = [first, { method: OFFER_METHOD, amount: off, tendered: null, customerUid: uid }];
    } else {
      this.rows = [{ method: OFFER_METHOD, amount: off, tendered: null, customerUid: uid }];
    }
    this.offerNote = { off, rest: Math.max(0, rest) };
  }

  /** Shown above the rows: "NAME has OFF offer - they pay REST". */
  offerNote: { off: number; rest: number } | null = null;

  /** Ofa needs the ofa method to be offered here (with internet, VIEW_DEBT). */
  private get offers(): boolean {
    return this.methods.includes(OFFER_METHOD);
  }

  /** What the customer on the bill has left of their offer (the card when known here, else Madeni's list). */
  offerLeftOf(row: PaymentRow): number {
    if (this.card && this.card.uid === row.customerUid) {
      return this.card.offerLeft;
    }
    if (this.autoLeft && this.autoLeft.uid === row.customerUid) {
      return this.autoLeft.left;
    }
    return this.customerOf(row)?.offerLeft ?? 0;
  }

  pay(): void {
    this.error = '';
    if (this.rows.some((r) => !(Number(r.amount) > 0) || !Number.isInteger(Number(r.amount)))) {
      this.error = 'PAY_BILL.ERR_AMOUNT';
      return;
    }
    if (this.remaining !== 0) {
      this.error = 'PAY_BILL.ERR_TOTAL';
      return;
    }
    if (this.rows.some((r) => (this.change(r) ?? 0) < 0)) {
      this.error = 'PAY_BILL.ERR_TENDERED';
      return;
    }
    if (this.rows.some((r) => r.method === OFFER_METHOD) && !this.offline.online()) {
      this.error = 'PAY_BILL.ERR_CREDIT_OFFLINE';
      return;
    }
    if (this.rows.some((r) => r.method === OFFER_METHOD && !this.offerOk(r))) {
      this.error = 'PAY_BILL.ERR_OFFER';
      return;
    }
    this.dialogRef.close({
      payments: this.rows.map((r) => ({
        method: r.method,
        amount: Number(r.amount),
        // A cash asante came out of the change: the slip shows the change actually handed back.
        tendered: this.change(r) !== null ? Number(r.tendered) - (this.tipMethod === 'cash' && r === this.cashRow ? this.tip : 0) : undefined,
        customerUid: r.method === OFFER_METHOD ? r.customerUid : undefined,
      })),
      tip: this.tipAllowed && this.tip >= 100 ? { amount: this.tip, method: this.tipMethod } : undefined,
    });
  }

  cancel(): void {
    this.dialogRef.close();
  }
}
