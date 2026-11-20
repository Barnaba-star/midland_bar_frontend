import { Component, Inject, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef
} from '@angular/material/dialog';

import { MatIcon } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ServiceBarMethod } from '../../../pos/service-bar-method';
import { AlertService } from '../../services/alert';
import { ReceiptDialogComponent } from '../dialogs/receipt-dialog-component/receipt-dialog-component';
import { Authentication } from '../../services/authentication';
import { OfflineService } from '../../offline/offline.service';
import { CREDIT_METHOD, PAYMENT_METHODS } from '../dialogs/pay-bill-dialog-component/pay-bill-dialog-component';

@Component({
  selector: 'app-sale-details-dialog-component',

  imports: [
    MatIcon,
    FormsModule, DecimalPipe, TranslatePipe
  ],

  templateUrl: './sale-details-dialog-component.html',
  styleUrl: './sale-details-dialog-component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SaleDetailsDialogComponent {

  constructor(
    private dialogRef:
      MatDialogRef<SaleDetailsDialogComponent>,

    @Inject(MAT_DIALOG_DATA)
    public data: {
      sale: any;
      services: any[];
      showPayment: boolean;
      /** An open bill: offer Lipa here instead of on its card. */
      canPay?: boolean;
      /** Print shows the receipt first (as after paying on Sales), Print pressed there - Staff Sell. */
      previewReceipt?: boolean;
      /** Staff Sell: each line can be changed (Badilisho) - the page sends it to the station. */
      canExchange?: boolean;
      /** Sales history: a paid bill offers money back per item. */
      canRefund?: boolean;
    },
    private dialog: MatDialog,
    private barService: ServiceBarMethod,
    private alert: AlertService,
    private translate: TranslateService,
    private cdr: ChangeDetectorRef
  ) {}

  /*
   * Taking an item off an open bill (a Castle that should have been a
   * Serengeti). The backend undoes the sale and keeps a record with the
   * reason; the lines here change in place, so the page's bill card and
   * counts follow without a reload.
   */
  removingUid: string | null = null;
  removeQty = 1;
  removeReason = '';
  removing = false;

  get canEdit(): boolean {
    return !!this.data.canPay && this.data.sale?.paymentStatus !== 'PAID';
  }

  startRemove(service: any): void {
    this.removingUid = service.uid;
    this.removeQty = Number(service.quantity) || 1;
    this.removeReason = '';
  }

  cancelRemove(): void {
    this.removingUid = null;
  }

  confirmRemove(service: any): void {
    const max = Number(service.quantity) || 1;
    const qty = Math.min(Math.max(1, Math.floor(Number(this.removeQty) || 1)), max);
    const reason = this.removeReason.trim();
    if (!reason || this.removing) {
      return;
    }
    this.removing = true;
    this.barService.removeBillLine({ barSalesUID: service.uid, quantity: qty, reason }).subscribe({
      next: (res) => {
        this.removing = false;
        if (res?.data) {
          const services = this.data.services;
          const index = services.indexOf(service);
          if (qty >= max) {
            if (index !== -1) {
              services.splice(index, 1);
            }
          } else {
            const unit = Number(service.unitPrice) || (Number(service.lineTotal ?? service.price) || 0) / max;
            service.quantity = max - qty;
            service.lineTotal = (Number(service.lineTotal ?? service.price) || 0) - unit * qty;
          }
          if (this.data.sale) {
            this.data.sale.bill = res.data.bill;
          }
          this.removingUid = null;
          this.alert.show('success', this.translate.instant('BILL_EDIT.REMOVED', { qty, name: service.serviceName }));
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.removing = false;
        this.cdr.markForCheck();
      },
    });
  }

  /*
   * Money back on a paid bill: one item at a time, with how many, how it goes
   * back and why. A CEO or manager's goes through at once; a cashier's waits
   * for their approval (Sales > Refunds). Online only.
   */
  private auth = inject(Authentication);
  private offline = inject(OfflineService);
  readonly refundMethods = [...PAYMENT_METHODS, CREDIT_METHOD];
  refundingUid: string | null = null;
  refundQty = 1;
  refundMethod = 'cash';
  refundReason = '';
  refunding = false;

  /** Punguzo has its own tick in Settings > Role (owner, 2026-11-20). */
  get canDiscount(): boolean {
    return this.auth.canSee('BTN_BILL_DISCOUNT', true);
  }

  get canRefund(): boolean {
    return !!this.data.canRefund && this.data.sale?.paymentStatus === 'PAID'
      && this.auth.hasPermission('SAVE_SALES') && this.offline.online();
  }

  startRefund(service: any): void {
    this.refundingUid = service.uid;
    this.refundQty = Number(service.quantity) || 1;
    this.refundMethod = this.data.sale?.paymentMethod === CREDIT_METHOD ? CREDIT_METHOD : 'cash';
    this.refundReason = '';
  }

  confirmRefund(service: any): void {
    const max = Number(service.quantity) || 1;
    const qty = Math.min(Math.max(1, Math.floor(Number(this.refundQty) || 1)), max);
    const reason = this.refundReason.trim();
    if (reason.length < 3 || this.refunding) {
      return;
    }
    this.refunding = true;
    this.barService.requestRefund({
      salesOpenedUID: this.data.sale.uid,
      lines: [{ barSalesUID: service.uid, quantity: qty }],
      method: this.refundMethod,
      reason,
    }).subscribe({
      next: (res) => {
        this.refunding = false;
        const r = res?.data;
        if (r) {
          this.refundingUid = null;
          if (r.status === 'APPROVED') {
            const services = this.data.services;
            if (qty >= max) {
              services.splice(services.indexOf(service), 1);
            } else {
              const unit = Number(service.unitPrice) || (Number(service.lineTotal ?? service.price) || 0) / max;
              service.quantity = max - qty;
              service.lineTotal = (Number(service.lineTotal ?? service.price) || 0) - unit * qty;
            }
            this.alert.show('success', this.translate.instant('REFUND.DONE', { amount: r.amount }));
          } else {
            this.alert.show('success', this.translate.instant('REFUND.SENT'));
          }
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.refunding = false;
        this.cdr.markForCheck();
      },
    });
  }

  /* A discount on the open bill - the lines come back with their new totals. */
  discounting = false;
  discountPercent: number | null = null;
  discountAmount: number | null = null;
  discountReason = '';
  giving = false;

  giveDiscount(): void {
    if (this.giving || !this.data.sale?.uid) return;
    this.giving = true;
    this.barService.discountBill(this.data.sale.uid, {
      percent: this.discountPercent || undefined,
      amount: this.discountAmount || undefined,
      reason: this.discountReason.trim(),
    }).subscribe({
      next: (res) => {
        if (res?.data) {
          this.data.sale.bill = res.data.bill;
          this.barService.findBarSalesList(this.data.sale.uid).subscribe((lines: any) => {
            this.data.services.splice(0, this.data.services.length, ...(lines?.data ?? []));
            this.giving = false;
            this.discounting = false;
            this.alert.show('success', this.translate.instant('DISCOUNT.DONE'));
            this.cdr.markForCheck();
          });
        } else {
          this.giving = false;
          this.cdr.markForCheck();
        }
      },
      error: () => {
        this.giving = false;
        this.cdr.markForCheck();
      },
    });
  }

  get canSwap(): boolean {
    return !!this.data.canExchange && this.data.sale?.paymentStatus !== 'PAID';
  }

  readonly Math = Math;
  returningUid: string | null = null;
  returnQty = 1;

  /** Rudisha: how many go back (default all but one - "3 ordered, 1 drunk" leaves 2). */
  startReturn(service: any): void {
    const qty = Math.max(1, Number(service.quantity) || 1);
    this.returningUid = service.uid;
    this.returnQty = qty > 1 ? qty - 1 : 1;
    this.cdr.markForCheck();
  }

  /** The page sends the return to the station; the bill changes when they have it back. */
  confirmReturn(service: any): void {
    this.dialogRef.close({ action: 'RETURN', service, quantity: this.returnQty });
  }

  /** The customer wants something else instead: the page picks it and sends the change. */
  exchange(service: any): void {
    this.dialogRef.close({ action: 'EXCHANGE', service });
  }

  get payable(): boolean {
    return !!this.data.canPay
      && this.data.sale?.paymentStatus !== 'PAID'
      && this.data.services.length > 0
      && this.getTotal() > 0;
  }

  /**
   * Print the bill as it stands (a pro-forma until it is paid) straight away:
   * customer's and bar's copies in one job, no preview to click through. The
   * receipt dialog fetches it, prints and closes without being shown.
   */
  print() {
    if (!this.data.sale?.uid) {
      return;
    }
    if (this.data.previewReceipt) {
      this.dialog.open(ReceiptDialogComponent, {
        width: '400px',
        maxWidth: '95vw',
        autoFocus: false,
        data: { billUid: this.data.sale.uid },
      });
      return;
    }
    this.dialog.open(ReceiptDialogComponent, {
      width: '400px',
      maxWidth: '95vw',
      autoFocus: false,
      hasBackdrop: false,
      panelClass: 'receipt-auto-print',
      data: { billUid: this.data.sale.uid, autoPrint: true },
    });
  }

  /** The page runs the payment, so a paid bill leaves its list. */
  pay() {
    this.dialogRef.close({ action: 'PAY' });
  }


  selectedPaymentMethod = '';


  close() {
    this.dialogRef.close();
  }


  getTotal(): number {

    return this.data.services.reduce(
      (total, service) =>
        total + Number(service.lineTotal ?? service.price ?? 0),
      0
    );

  }


  selectPaymentMethod(method: string) {

    this.selectedPaymentMethod = method;

  }


  confirmPayment() {

    if (!this.selectedPaymentMethod) {
      return;
    }

    this.dialogRef.close({
      action: 'PAYMENT',
      paymentMethod: this.selectedPaymentMethod
    });

  }

}
