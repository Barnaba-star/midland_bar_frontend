import { Refunds } from '../refunds/refunds';
import { PaymentNotes } from '../payment-notes/payment-notes';
import { PaymentNoteDialog } from '../../Utils/component/dialogs/payment-note-dialog/payment-note-dialog';
import { TransferBillDialog } from '../../Utils/component/dialogs/transfer-bill-dialog/transfer-bill-dialog';
import { SellableItems } from '../../Utils/services/sellable-items';
import { OfflineService } from '../../Utils/offline/offline.service';
import { StaffLossDialog } from '../../Utils/component/dialogs/staff-loss-dialog/staff-loss-dialog';
import { StaffActionsDialog, StaffAction } from '../../Utils/component/dialogs/staff-actions-dialog/staff-actions-dialog';
import { StaffHandoverDialog } from '../bar-staff-sell/handover-dialog/handover-dialog';
import { LiveChanges } from '../../Utils/services/live-changes';
import { BillNicknames } from '../../Utils/services/bill-nicknames';
import { ShiftBar, ShiftState } from '../shift-bar/shift-bar';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../Utils/enviroments/environment';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TitleAction, Title2 } from '../../Utils/component/title2/title2';
import { Authentication } from '../../Utils/services/authentication';
import { MatIconModule } from '@angular/material/icon';
import { FormField } from '../../Utils/models/form-field';
import { ServiceBarMethod } from '../service-bar-method';
import { SaleOpenedDTO, SalesOpened, BarSalesDTO } from '../BarModel';
import { AlertService } from '../../Utils/services/alert';
import { MatDialog } from '@angular/material/dialog';
import { AreaStore, KAWAIDA } from '../areas/area-store';
import { SaleItemDialogComponent, SaleItemResult } from '../../Utils/component/dialogs/sale-item-dialog-component/sale-item-dialog-component';
import { PayBillDialogComponent, PayBillResult } from '../../Utils/component/dialogs/pay-bill-dialog-component/pay-bill-dialog-component';
import { ReceiptDialogComponent } from '../../Utils/component/dialogs/receipt-dialog-component/receipt-dialog-component';
import { ConfirmDeleteDialogComponent } from '../../Utils/component/dialogs/confirm-delete-dialog-component/confirm-delete-dialog-component';
import { DialogComponent } from '../../Utils/component/dialog/dialog';
import { FormsModule } from '@angular/forms';
import { CommonModule, DecimalPipe } from '@angular/common';
import { MatDatepicker, MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormField, MatLabel, MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatNativeDateModule } from '@angular/material/core';
import { SaleDetailsDialogComponent } from '../../Utils/component/sale-details-dialog-component/sale-details-dialog-component';
import { ViewChild } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { EmptyStateComponent } from '../../Utils/component/empty-state/empty-state';


interface PaymentSummary {
  count: number;
  total: number;
}

interface PaymentSummaryDisplay {
  method: string;
  count: number;
  total: number;
}
@Component({
  selector: 'app-bar-sales',
  imports: [
    Refunds,
    ShiftBar,
    EmptyStateComponent,
    MatIconModule,
    Title2,
    FormsModule,
    DecimalPipe,
    CommonModule,
    CommonModule,
    FormsModule,
    DecimalPipe,
    MatIconModule,
    MatDatepickerModule,
    MatSelectModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatInputModule,
    TranslatePipe,
    PaymentNotes
],
  templateUrl: './bar-sales.html',
  styleUrl: './bar-sales.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarSales implements OnInit{
  constructor(
    private visibility: Authentication,
    private barServce: ServiceBarMethod,
    private alertService: AlertService,
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef,
    private translate: TranslateService,
  ) {}
  ngOnInit(): void {
    // Have what selling needs on the device before the internet drops.
    this.offline.warmUp();
    // The add-item list, loaded before the first tap.
    this.sellable.prefetch();
    // Areas with their own prices (VIP...): the bill asks where, and shows that price.
    this.areaStore.load();
    // Sales made offline have reached the server: show its list again.
    this.offline.synced.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.selectedSales === 'SALES.ADD') {
        this.salesOpenedListToday();
      }
    });
    // A bill opened, sold on, received from the supervisor or paid anywhere in the branch: show it at once.
    this.liveChanges.on('bills').pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.selectedSales === 'SALES.ADD') {
        this.salesOpenedListToday(true);
      }
    });
    // Selling is what this page is opened for: start on New Sale, not History.
    this.onAction('SALES.ADD');
    // "Thibitisha" on a customer's Nimelipa (Lipa kwa simu, 2026-11-11): open that bill's Pay dialog.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((q) => {
      const billUid = q.get('payBill');
      if (!billUid) {
        return;
      }
      // Only a customer's "Nimelipa" carries a claim - a plain payBill link opens the dialog without that note.
      const claim = q.get('claim') ? { uid: q.get('claim')!, method: q.get('method'), ref: q.get('ref'), amount: q.get('amount') } : undefined;
      this.router.navigate([], { queryParams: {}, replaceUrl: true });
      this.barServce.salesOpenedList(true).subscribe({
        next: (res) => {
          const sale = (res?.data ?? []).find((b) => b.uid === billUid);
          if (sale) {
            this.onPay(sale, claim);
          } else {
            this.alertService.show('error', 'Bill hii haipo tena kwenye zilizo wazi (huenda imeshalipwa).');
          }
        },
      });
    });
  }

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private http = inject(HttpClient);

  /** The customer's network name (as on the table page) -> the Pay dialog's method. */
  private static claimMethod(m: string | null): string | undefined {
    const k = (m ?? '').toLowerCase().replace(/[^a-z]/g, '');
    if (k.includes('mpesa')) return 'mpesa';
    if (k.includes('tigo')) return 'tigopesa';
    if (k.includes('airtel')) return 'airtelmoney';
    if (k.includes('halo')) return 'halopesa';
    if (k.includes('benki') || k.includes('bank')) return 'bank';
    return undefined;
  }
  /** Own ticks in Settings > Role (owner, 2026-11-20). */
  get canDeleteBill(): boolean { return this.visibility.canSee('BTN_BILL_DELETE', true); }
  get canTransferBill(): boolean { return this.visibility.canSee('BTN_BILL_TRANSFER', true); }
  selectedSales = '';
  saleOpenedUID: string = '';
  titleActions: TitleAction[] = [
    {
      icon: 'add',
      title: 'SALES.ADD', ui: 'TAB_SALES_NEW',
      roles: ['ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER', 'CASHIER'],
    },
    {
      icon: 'history',
      title: 'SALES.MANAGE', ui: 'TAB_SALES_HISTORY',
      roles: ['ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER', 'CASHIER'],
    },
    {
      // The names bills were noted as paid from (M-Pesa, Tigo Pesa...) - for the manager to check.
      icon: 'payment2',
      title: 'SALES.PHONE_PAYMENTS', ui: 'TAB_SALES_PHONE',
      roles: ['ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER', 'CASHIER'],
    },
    {
      // Money back on paid bills: asked for on the bill, approved here by a CEO or manager.
      icon: 'history',
      title: 'SALES.REFUNDS', ui: 'TAB_SALES_REFUNDS',
      roles: ['ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER', 'CASHIER'],
    },
  ];

  getTitled(title: TitleAction[]): TitleAction[] {
    return this.visibility.filteredTitleActions(title);
  }

  onAction(action: string) {
    this.selectedSales = action;
    switch (action) {
      case 'SALES.ADD':
        this.loadBarServices();
        this.loadBarStaff();
        this.salesOpenedListToday();
        this.saleDetails = null;
        this.selectedSaleServices = [];

        break;
      case 'SALES.MANAGE':
        this.salesOpenedListByStatus();
        this.saleDetails = null;
        this.selectedSaleServices = [];
        this.selectedFilter = 'DAY';

        break;
    }
  }

  salesFields: FormField[] = [
    {
      name: 'staffName',
      type: 'select',
      placeholder: 'Enter staff name',
      required: true,
      options: [],
    },
    {
      name: 'barService',
      type: 'checkbox-group',
      placeholder: 'Enter bar service',
      required: true,
      options: [],
    },
  ];

  // No code to choose (owner, 2026-12-04): the server names the bill from the
  // opener's initials - BC-1, BC-2.
  openSales: FormField[] = [
    {
      // Optional; kept on this device only, like the box on the bill card.
      name: 'nickname',
      type: 'text',
      label: 'BILL_NICKNAME.LABEL',
      placeholder: 'BILL_NICKNAME.PH',
      required: false,
      maxLength: 40,
    },
  ];
  /** The open bills shown: empty ones are left out (owner's choice), except those opened here, so items can go on them. */
  salesOpenedList: SalesOpened[] = [];
  /** Bills this page opened - shown while still empty. */
  private openedHere = new Set<string>();

  /*
   * Filter the open bills by whose they are: 'ALL', a staff code from Staff
   * Sell (K1), 'U:<login>' for bills a manager/CEO/root opened here on the
   * Sales page, or 'NONE' for old bills nobody is recorded against.
   */
  // Nobody chosen yet: the page opens on the staff names, and a name's
  // dialog ("Bili zake") is what shows bills (owner, 2026-10-16).
  staffFilter = '';
  /** Open bill is off until the login's shift is open. */
  shiftState: ShiftState | null = null;
  /** This device's nicknames for open bills - never saved to the backend. */
  readonly nicknames = inject(BillNicknames);
  private offline = inject(OfflineService);
  private sellable = inject(SellableItems);
  private destroyRef = inject(DestroyRef);
  private liveChanges = inject(LiveChanges);

  /** The staff with open bills, for the filter chips - code, name and how many bills. */
  get staffOptions(): { code: string; name: string; count: number; sent: boolean }[] {
    const byCode = new Map<string, { code: string; name: string; count: number; sent: boolean }>();
    for (const bill of this.salesOpenedList) {
      if (!bill.staffCode) continue;
      const entry = byCode.get(bill.staffCode) ?? { code: bill.staffCode, name: bill.staffName ?? '', count: 0, sent: false };
      entry.count++;
      // Sent from Staff Sell: they are ready to hand over.
      entry.sent ||= !!bill.handoverSentAt;
      byCode.set(bill.staffCode, entry);
    }
    return [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  }

  /** Whoever opened bills here at the till (no staff member on them), for their own chips. */
  get openerOptions(): { key: string; name: string; count: number }[] {
    const byLogin = new Map<string, { key: string; name: string; count: number }>();
    for (const bill of this.salesOpenedList) {
      if (bill.staffCode || !bill.openedBy) continue;
      const key = 'U:' + bill.openedBy;
      const entry = byLogin.get(key) ?? { key, name: bill.openedByName || bill.openedBy, count: 0 };
      entry.count++;
      byLogin.set(key, entry);
    }
    return [...byLogin.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  get unassignedCount(): number {
    return this.salesOpenedList.filter((b) => !b.staffCode && !b.openedBy).length;
  }

  /** The name a bill goes by: its staff member, else whoever opened it at the till. */
  billOwner(bill: SalesOpened): string {
    if (bill.staffCode) {
      // The staff code is the staff member's secret: the name only.
      return bill.staffName ?? '';
    }
    return bill.openedByName || bill.openedBy || '';
  }

  /** A staff member's chip is chosen (not ALL / NONE / someone who opened bills at the till). */
  get staffChipChosen(): boolean {
    return this.staffFilter !== 'ALL' && this.staffFilter !== 'NONE' && !this.staffFilter.startsWith('U:');
  }

  get visibleBills(): SalesOpened[] {
    return this.billsFor(this.staffFilter);
  }

  /** The open bills under one chip: ALL, NONE, a till login (U:...) or a staff code. */
  private billsFor(filter: string): SalesOpened[] {
    if (filter === 'ALL') return this.salesOpenedList;
    if (filter === 'NONE') return this.salesOpenedList.filter((b) => !b.staffCode && !b.openedBy);
    if (filter.startsWith('U:')) {
      const login = filter.slice(2);
      return this.salesOpenedList.filter((b) => !b.staffCode && b.openedBy === login);
    }
    return this.salesOpenedList.filter((b) => b.staffCode === filter);
  }

  setStaffFilter(filter: string): void {
    this.staffFilter = filter;
    this.cdr.markForCheck();
  }

  /**
   * Tapping a staff member's name asks what to do: the handover summary, a
   * shortage, print all - or "Bili zake", which is what shows their bills.
   */
  onStaffChip(filter: string): void {
    const opt = this.staffOptions.find((o) => o.code === filter);
    const opener = this.openerOptions.find((o) => o.key === filter);
    if (!opt && !opener && filter !== 'NONE') {
      return;
    }
    const bills = this.billsFor(filter).filter((b) => (b.bill || 0) > 0);
    this.dialog.open(StaffActionsDialog, {
      width: '400px',
      maxWidth: '95vw',
      autoFocus: false,
      data: {
        staffName: opt ? opt.name : opener ? opener.name : this.translate.instant('SALES_PAGE.FILTER_NONE'),
        bills: bills.length,
        total: bills.reduce((sum, b) => sum + (Number(b.bill) || 0), 0),
        open: this.billsFor(filter).length,
        shiftOpen: this.shiftState === 'OPEN',
        // Handover and shortage are a staff member's; a till login's bills can only be printed.
        canHandover: !!opt,
      },
    }).afterClosed().subscribe((action?: StaffAction) => {
      if (action === 'BILLS') {
        this.setStaffFilter(filter);
        return;
      }
      if (!action) {
        return;
      }
      // The actions read the chosen chip; the list on screen stays as it was.
      const shown = this.staffFilter;
      this.staffFilter = filter;
      if (action === 'HANDOVER') this.openStaffHandover();
      else if (action === 'LOSS') this.recordStaffLoss();
      else if (action === 'PRINT') this.printStaffBills();
      this.staffFilter = shown;
    });
  }

  openNewSales() {
    this.openBillDialog();
  }

  /** Areas with their own prices (owner, 2026-12-03): asked only when the branch has some. */
  readonly areaStore = inject(AreaStore);

  private openBillDialog() {
    const areas = this.areaStore.areas();
    const fields: FormField[] = areas.length
      ? [...this.openSales, {
          name: 'areaUid', type: 'radio', label: 'AREAS.WHERE', required: false,
          options: [{ label: KAWAIDA, value: '' }, ...areas.map((a) => ({ label: a.name, value: a.uid }))],
        }]
      : this.openSales;
    const dialogRef = this.dialog.open(DialogComponent, {
      width: '520px',
      maxWidth: '95vw',
      data: {
        formTitle: 'SALES_FLOW.OPEN_TITLE',
        fields,
      },
    });
    dialogRef.afterClosed().subscribe((result) => {
      if (!result) return;
      const openSaleDTO: SaleOpenedDTO = {
        ...(result.areaUid ? { areaUid: result.areaUid } : {}),
      };
      this.barServce.saveOpenSale(openSaleDTO).subscribe({
        next: (res) => {
          if (res.data) {
            const nickname = (result.nickname ?? '').trim();
            if (nickname && res.data.uid) {
              this.nicknames.set(res.data.uid, nickname);
            }
            if (res.data.uid) {
              this.openedHere.add(res.data.uid);
            }
            this.salesOpenedList = [...this.salesOpenedList, res.data];
            // Show the bill just opened: it sits under the login that opened it.
            this.staffFilter = res.data.staffCode || (res.data.openedBy ? 'U:' + res.data.openedBy : 'NONE');
            this.cdr.detectChanges();
          }
        },
        error: (error) => {
          console.error('Error Occurred When Opening New Sale', error);
        },
      });
    });
  }

  selectedSale: SalesOpened | null = null;
  selectedSaleMore: SalesOpened | null = null;
  selectedSaleServices: any[] = [];
  barSalesUID: string = '';


findBarSalesList(sale: SalesOpened) {
  console.log('SALE SELECTED', sale);

  if (!sale?.uid) {
    console.error('No sale selected');
    return;
  }

  this.selectedSale = sale;
  this.saleOpenedUID = sale.uid;

  this.barServce.findBarSalesList(this.saleOpenedUID).subscribe({
    next: (res) => {
      this.selectedSaleServices = res.data ?? [];

      console.log(
        'Services for sale List:',
        this.selectedSaleServices
      );

      this.openSaleDetailsDialog();
      this.cdr.markForCheck();
    },

    error: (error) => {
      console.error(
        'Error fetching bar sales:',
        error
      );

      this.selectedSaleServices = [];

      // bado unaweza kufungua dialog kuonyesha hakuna services
      this.openSaleDetailsDialog();
      this.cdr.markForCheck();
    },
  });
}

openSaleDetailsDialog() {
  const dialogRef = this.dialog.open(
    SaleDetailsDialogComponent,
    {
      width: '650px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      panelClass: 'sale-details-dialog',
      data: {
        sale: this.selectedSale,
        services: this.selectedSaleServices,
        showPayment: false,
        // Lipa and Print live in here, not on the bill's card.
        canPay: true
      },

      autoFocus: false
    }
  );

  dialogRef.afterClosed().subscribe(result => {

    // An item may have been taken off: the card's total changed in place.
    this.cdr.markForCheck();

    if (!result) {
      return;
    }

    if (result.action === 'PAY' && this.selectedSale) {
      this.onPay(this.selectedSale);
    }

    this.cdr.markForCheck();
  });
}


openSaleDetailsDialogForMore(sale: SalesOpened) {

  console.log('SELECTED SALE:', sale);

  this.barServce.findBarSalesList(sale.uid!).subscribe({
    next: (response: any) => {

      console.log('FULL SERVICE RESPONSE:', response);
      console.log('SERVICE DATA:', response.data);

      const services = response.data ?? [];

      console.log('SERVICES TO DIALOG:', services);

      const dialogRef = this.dialog.open(
        SaleDetailsDialogComponent,
        {
          width: '650px',
          maxWidth: '95vw',
          maxHeight: '90vh',
          panelClass: 'sale-details-dialog',

          data: {
            sale: sale,
            services: services,
            showPayment: false,
            // History: a paid bill can give money back from here.
            canRefund: true
          },

          autoFocus: false
        }
      );

      dialogRef.afterClosed().subscribe(result => {

        if (!result) {
          return;
        }

        this.findBarSalesList(sale);

        if (result.action === 'PAYMENT') {

          console.log(
            'Payment method:',
            result.paymentMethod
          );

          this.selectedPaymentMethod =
            result.paymentMethod;
        }

        this.cdr.markForCheck();
      });
    },

    error: (error) => {
      console.error('FAILED TO LOAD SERVICES:', error);
    }
  });
}




  totalPrice: number = 0;
  getSelectedSaleTotal(): number {
    return this.selectedSaleServices.reduce((total, service) => {
      this.totalPrice = total + (Number(service.lineTotal ?? service.price) || 0);
      return total + (Number(service.lineTotal ?? service.price) || 0);
    }, 0);
  }

  selectedPaymentMethod: string = '';
  proceedToPayment(): void {
    if (!this.selectedPaymentMethod) {
      alert('Tafadhali chagua njia ya malipo.');
      return;
    }
    const barSalesDTO: SaleOpenedDTO = {
      paymentMethod: this.selectedPaymentMethod,
      paidAmount: this.getSelectedSaleTotal(),
      uid: this.saleOpenedUID,
      paymentStatus: 'PAID',
    };
    console.log('DTO SENDING TO BACKEND:', barSalesDTO);
    this.barServce.saveOpenSale(barSalesDTO).subscribe({
      next: (res) => {
        console.log('BACKEND RESPONSE:', res);
        if (res.data) {
          console.log('Sale Updated Successfully', res.data);
          this.alertService.show('success', 'Sale updated successfully');
          const index = this.salesOpenedList.findIndex((idx) => idx.uid === res.data.uid);
          if (index !== -1) {
            this.salesOpenedList = this.salesOpenedList.map((item) =>
              item.uid === res.data.uid ? { ...item, ...res.data } : item,
            );

            console.log('UPDATED SALES OPEN:', this.salesOpenedList[index]);

            this.cdr.detectChanges();
          }
        }
      },
      error: (error) => {
        console.error('ERROR STATUS:', error.status);
        console.error('ERROR BODY:', error.error);
        console.error('FULL ERROR:', error);
      },
    });
  }

  addingTo: string | null = null;

  /** The customer moved (Kawaida -> VIP): what is added from now on takes the new area's prices. */
  moveArea(sale: SalesOpened, areaUid: string): void {
    if (!sale?.uid || (sale.areaUid ?? '') === areaUid) return;
    this.areaStore.moveBill(sale.uid, areaUid || null).subscribe((res) => {
      if (res?.data) {
        this.salesOpenedList = this.salesOpenedList.map((b) => (b.uid === sale.uid ? { ...b, areaUid: res.data.areaUid, areaName: res.data.areaName } : b));
        if (this.selectedSale?.uid === sale.uid) this.selectedSale = { ...this.selectedSale, areaUid: res.data.areaUid, areaName: res.data.areaName };
        this.alertService.show('success', this.translate.instant('AREAS.MOVED', { code: sale.salesCode, area: res.data.areaName || KAWAIDA }));
        this.cdr.markForCheck();
      } else if (res?.message) {
        this.alertService.show('error', res.message);
      }
    });
  }

  saveBarSales(sale: SalesOpened) {
    if (!sale?.uid || this.addingTo) {
      return;
    }
    const dialogRef = this.dialog.open(SaleItemDialogComponent, {
      width: '560px',
      // No opening animation: at a busy till it has to be there at once.
      enterAnimationDuration: 0,
      exitAnimationDuration: 0,
      maxWidth: '95vw',
      autoFocus: false,
      data: { billCode: sale.salesCode, areaUid: sale.areaUid, areaName: sale.areaName },
    });
    dialogRef.afterClosed().subscribe((result?: SaleItemResult) => {
      if (!result) return;
      this.addingTo = sale.uid!;
      this.barServce
        .addSaleItems({
          salesOpenedUID: sale.uid!,
          items: [{ barServiceUID: result.service.uid, quantity: result.quantity }],
        })
        .subscribe({
          next: (res) => {
            this.addingTo = null;
            if (res?.data) {
              this.salesOpenedList = this.salesOpenedList.map((b) =>
                b.uid === res.data.uid ? { ...b, ...res.data } : b,
              );
            }
            this.cdr.detectChanges();
          },
          error: (err) => {
            this.addingTo = null;
            console.error('Error adding to bill:', err);
            this.cdr.detectChanges();
          },
        });
    });
  }

  payingBill: string | null = null;

  /** Lipa: settle the bill, then show its receipt. */
  onPay(sale: SalesOpened, claim?: { uid: string; method: string | null; ref: string | null; amount: string | null }) {
    if (!sale?.uid || this.payingBill) {
      return;
    }
    // Fresh lines, so the dialog shows exactly what the backend will charge.
    this.barServce.findBarSalesList(sale.uid).subscribe({
      next: (res) => {
        const lines = res.data ?? [];
        const total = lines.reduce((sum: number, l: any) => sum + (Number(l.lineTotal ?? l.price) || 0), 0);
        if (!lines.length || total <= 0) {
          this.alertService.show('error', this.translate.instant('PAY_BILL.EMPTY'));
          return;
        }
        const dialogRef = this.dialog.open(PayBillDialogComponent, {
          width: '640px',
          maxWidth: '95vw',
          autoFocus: false,
          data: {
            code: sale.salesCode,
            total,
            lines,
            // Noted "paid by phone" at Staff Sell: start on that method, and show the note to check.
            method: (claim ? BarSales.claimMethod(claim.method) : undefined) || sale.paymentNoteMethod || undefined,
            customerUid: sale.paymentNoteCustomerUid || undefined,
            billUid: sale.uid,
            loyaltyCustomerUid: sale.loyaltyCustomerUid,
            loyaltyCustomerName: sale.loyaltyCustomerName,
            staffName: sale.staffName || null,
            note: claim
              ? `Mteja: Nimelipa · ${claim.method ?? ''}${claim.ref ? ' · ref ' + claim.ref : ''}${claim.amount ? ' · Tsh ' + Number(claim.amount).toLocaleString() : ''}`
              : sale.paymentNoteMethod
              ? `${this.translate.instant('PAY_BILL.METHOD_' + sale.paymentNoteMethod)} · ${sale.paymentNotePayer}${sale.paymentNoteRef ? ' · ' + sale.paymentNoteRef : ''}`
              : undefined,
          },
        });
        dialogRef.afterClosed().subscribe((result?: PayBillResult) => {
          if (!result) {
            return;
          }
          this.payingBill = sale.uid!;
          this.barServce.payBill({ salesOpenedUID: sale.uid!, payments: result.payments }).subscribe({
            next: (paid) => {
              this.payingBill = null;
              if (paid?.data) {
                // Paid bills leave the open list; the code is free again.
                this.salesOpenedList = this.salesOpenedList.filter((b) => b.uid !== sale.uid);
                this.nicknames.remove(sale.uid);
                this.alertService.show('success', this.translate.instant('PAY_BILL.DONE', { code: sale.salesCode }));
                // The customer's page now says "Malipo yamethibitishwa".
                if (claim?.uid) {
                  this.http.post(`${environment.baseApiUrl}/bar/tables/calls/${claim.uid}/confirmPaid`, {}).subscribe({ error: () => {} });
                }
                // Asante: the extra paid goes to the bill's waiter, then the receipt shows it.
                if (result.tip) {
                  this.http.post<{ data?: unknown; message?: string }>(`${environment.baseApiUrl}/bar/asante/bill/${sale.uid}`, result.tip).subscribe({
                    next: (r) => {
                      if (r?.data) this.alertService.show('success', `Asante Tshs ${result.tip!.amount.toLocaleString()} imewekwa kwa ${sale.staffName || 'mhudumu'}`);
                      else this.alertService.show('error', r?.message || 'Asante haikuwekwa');
                      this.openReceipt(sale.uid!);
                    },
                    error: () => { this.alertService.show('error', 'Asante haikuwekwa - jaribu tena'); this.openReceipt(sale.uid!); },
                  });
                } else {
                  this.openReceipt(sale.uid!);
                }
              }
              this.cdr.detectChanges();
            },
            error: (err) => {
              this.payingBill = null;
              console.error('Error paying bill:', err);
              this.cdr.detectChanges();
            },
          });
        });
      },
      error: (err) => console.error('Error loading bill lines:', err),
    });
  }

  /** The icon of a bill's payment note: phone, gift (ofa) or credit (deni). */
  noteIcon(method?: string | null): string {
    return method === 'ofa' ? 'redeem' : method === 'deni' ? 'account_balance_wallet' : method === 'bank' ? 'account_balance' : 'phone_iphone';
  }

  /** How the bill is paid - noted on the bill for the cashier; marks nothing paid. */
  openPaymentNote(bill: SalesOpened): void {
    this.dialog.open(PaymentNoteDialog, {
      width: '440px',
      maxWidth: '95vw',
      autoFocus: false,
      data: { bill, total: bill.bill ?? undefined },
    }).afterClosed().subscribe((updated?: SalesOpened) => {
      if (updated) {
        bill.paymentNoteMethod = updated.paymentNoteMethod ?? null;
        bill.paymentNotePayer = updated.paymentNotePayer ?? null;
        bill.paymentNoteRef = updated.paymentNoteRef ?? null;
        bill.paymentNoteCustomerUid = updated.paymentNoteCustomerUid ?? null;
        this.cdr.markForCheck();
      }
    });
  }

  /** A staff member went off without handing their bill on: it and its commission go to a colleague. */
  transferBill(bill: SalesOpened): void {
    this.dialog.open(TransferBillDialog, {
      width: '440px',
      maxWidth: '95vw',
      autoFocus: false,
      data: { bill },
    }).afterClosed().subscribe((moved?: SalesOpened) => {
      if (moved) {
        this.salesOpenedListToday();
      }
    });
  }

  /** The chosen staff chip's bills that hold something - an empty bill has nothing to hand over or print. */
  get handoverBills(): SalesOpened[] {
    return this.visibleBills.filter((b) => (b.bill || 0) > 0);
  }

  /** Every bill under the chosen staff chip, with a summary, in one receipt dialog and one print job. */
  printStaffBills(): void {
    const bills = this.handoverBills;
    if (!bills.length) {
      return;
    }
    const opt = this.staffOptions.find((o) => o.code === this.staffFilter);
    const opener = this.openerOptions.find((o) => o.key === this.staffFilter);
    const title = opt ? opt.name : opener ? opener.name : this.translate.instant('SALES_PAGE.FILTER_NONE');
    this.dialog.open(ReceiptDialogComponent, {
      width: '400px',
      maxWidth: '95vw',
      autoFocus: false,
      data: { billUids: bills.map((b) => b.uid!), title },
    });
  }

  /** Handover: the chosen staff member's money by method; "Received" pays a method's bills at once. */
  openStaffHandover(): void {
    const opt = this.staffOptions.find((o) => o.code === this.staffFilter);
    if (!opt) {
      return;
    }
    this.dialog.open(StaffHandoverDialog, {
      width: '500px',
      maxWidth: '95vw',
      autoFocus: false,
      // The bills already on screen: the summary opens on them at once, then checks with the server.
      data: { staffCode: opt.code, mode: 'cashier', staffName: opt.name, bills: this.handoverBills },
    }).afterClosed().subscribe((paid?: boolean) => {
      if (paid) {
        this.salesOpenedListToday();
      }
    });
  }

  /** The chosen staff member handed in less than their bills: record the shortage. */
  recordStaffLoss(): void {
    const opt = this.staffOptions.find((o) => o.code === this.staffFilter);
    if (!opt) {
      return;
    }
    const expected = this.visibleBills.reduce((sum, b) => sum + (Number(b.bill) || 0), 0);
    this.dialog.open(StaffLossDialog, {
      width: '420px',
      maxWidth: '95vw',
      autoFocus: false,
      data: { staffCode: opt.code, staffName: opt.name, expected },
    });
  }

  openReceipt(billUid: string) {
    this.dialog.open(ReceiptDialogComponent, {
      width: '400px',
      maxWidth: '95vw',
      autoFocus: false,
      data: { billUid },
    });
  }

  deletingBill: string | null = null;

  /** A bill opened by mistake, still at zero - asked once, then gone and its code free again. */
  deleteEmptyBill(sale: SalesOpened) {
    if (!sale?.uid || this.deletingBill) {
      return;
    }
    this.dialog.open(ConfirmDeleteDialogComponent, {
      width: '450px',
      data: {
        title: this.translate.instant('SALES_PAGE.DELETE_BILL_TITLE'),
        message: this.translate.instant('SALES_PAGE.DELETE_BILL_CONFIRM', { code: sale.salesCode }),
        item: { ...sale, branchName: sale.salesCode, branchCode: '' },
      },
    }).afterClosed().subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.deletingBill = sale.uid!;
      this.cdr.detectChanges();
      this.barServce.deleteEmptyBill(sale.uid!).subscribe({
        next: (res) => {
          this.deletingBill = null;
          if (res?.data) {
            this.salesOpenedList = this.salesOpenedList.filter((b) => b.uid !== sale.uid);
            this.nicknames.remove(sale.uid);
            this.alertService.show('success', this.translate.instant('SALES_PAGE.BILL_DELETED', { code: sale.salesCode }));
          }
          this.cdr.detectChanges();
        },
        error: () => {
          this.deletingBill = null;
          this.cdr.detectChanges();
        },
      });
    });
  }

  onSaleSelected(sale: SalesOpened) {
    console.log('Selected Sale:', sale);
    console.log('UID:', sale.uid);
    console.log('Sales Code:', sale.salesCode);
  }

  loadBarStaff() {
    this.barServce.findBarStaffList().subscribe({
      next: (res) => {
        console.log('Staff Found', res.data);
        const staff = res.data ?? [];
        const staffField = this.salesFields.find((field) => field.name === 'staffName');
        if (staffField) {
          staffField.options = staff.map((item: any) => ({
            label: `${item.firstName} ${item.lastName}`,
            value: item.uid,
          }));
        }
        console.log('Staff Options:', staffField?.options);
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Error Occurred', error);
      },
    });
  }

  loadBarServices() {
    this.barServce.findBarServiceList().subscribe({
      next: (res) => {
        console.log('Services Found', res.data);
        const services = res.data ?? [];
        const serviceField = this.salesFields.find((field) => field.name === 'barService');
        if (serviceField) {
          serviceField.options = services.map((item: any) => ({
            label: item.serviceName,
            value: item.uid,
          }));
        }
        console.log('Service Options:', serviceField?.options);
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Error Occurred', error);
      },
    });
  }

  salesOpenedListToday(quiet = false) {
    this.barServce.salesOpenedList(quiet).subscribe({
      next: (res) => {
        if (res) {
          const all = res.data ?? [];
          // The branch's whole open list: a nickname whose bill is not in it was paid elsewhere.
          this.nicknames.keepOnly(all.map((b) => b.uid));
          this.salesOpenedList = all.filter((b) => (Number(b.bill) || 0) > 0 || this.openedHere.has(b.uid!));
          this.cdr.detectChanges();
        }
      },
      error: (error) => {
        console.error('Error Occurred', error);
      },
    });
  }

  selectedFilter: string = 'DAY';

selectedDate: string = '';

selectedDateObject: Date | null = null;


filters = [
  { label: 'Today', value: 'DAY' },
  { label: 'Yesterday', value: 'YESTERDAY' },
  { label: 'This Week', value: 'WEEK' },
  { label: 'Last Week', value: 'LAST_WEEK' },
  { label: 'This Month', value: 'MONTH' },
  { label: 'Last Month', value: 'LAST_MONTH' },
  { label: 'This Year', value: 'THIS_YEAR' },
  { label: 'Last Year', value: 'LAST_YEAR' },
];

  getSelectedDate(): string {
    if (!this.selectedDate) {
      return this.getTodayDate();
    }
    return this.selectedDate;
  }
displayedFilter(): string {

  switch (this.selectedFilter) {

    case 'DAY':
      return 'Today';

    case 'YESTERDAY':
      return 'Yesterday';

    case 'WEEK':
      return 'This Week';

    case 'LAST_WEEK':
      return 'Last Week';

    case 'MONTH':
      return 'This Month';

    case 'LAST_MONTH':
      return 'Last Month';

    case 'THIS_YEAR':
      return 'This Year';

    case 'LAST_YEAR':
      return 'Last Year';

    case 'SPECIFIC_DATE':
      return this.selectedDate
        ? this.formatDisplayDate(this.selectedDate)
        : 'Selected Date';

    default:
      return 'Today';
  }
}
onSpecificDateChange(): void {

  if (!this.selectedDate) {
    return;
  }

  this.selectedFilter = this.selectedDate;
  this.saleDetails = null;
  this.selectedSaleServices = [];
  this.paymentSummary = [];

  console.log(
    'Selected specific date:',
    this.selectedDate
  );

  this.salesOpenedListByStatus();
}

formatDisplayDate(dateString: string): string {
  const date = new Date(dateString);

  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, '0');

  const day = String(
    date.getDate()
  ).padStart(2, '0');

  return `${year}-${month}-${day}`;
}



openSpecificDatePicker(): void {

  this.selectedFilter = 'SPECIFIC_DATE';

  if (!this.selectedDateObject) {
    this.selectedDateObject = new Date();
  }

  setTimeout(() => {
    this.filterDatePicker.open();
    this.cdr.markForCheck();
  });
}


@ViewChild('filterDatePicker')
  filterDatePicker!: MatDatepicker<Date>;
onSpecificDateSelected(event: any): void {

  const date: Date = event.value;

  if (!date) {
    return;
  }

  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, '0');

  const day = String(
    date.getDate()
  ).padStart(2, '0');

  this.selectedDate =
    `${year}-${month}-${day}`;

  this.selectedFilter = 'SPECIFIC_DATE';

  this.saleDetails = null;
  this.selectedSaleServices = [];
  this.paymentSummary = [];

  this.salesOpenedListByStatus();
}

  getSelectedFilter(): string {
    if (!this.selectedFilter) {
      return 'DAY';
    }
    return this.selectedFilter;
  }

selectFilter(value: string): void {

  this.selectedFilter = value;

  // Clear specific date
  this.selectedDate = '';

  // Clear selected sale details
  this.saleDetails = null;

  this.selectedSaleServices = [];

  // Clear payment summary
  this.paymentSummary = [];

  // Reload sales
  this.salesOpenedListByStatus();
}


  getTodayDate(): string {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }


  salesOpenByStatus: any[] = [];
  paymentSummary: {
  method: string;
  count: number;
  total: number;
}[] = [];
totalPaymentAmount: number = 0;


  salesOpenedListByStatus(): void {

    this.barServce.salesOpenedListByStatus(this.getSelectedFilter()).subscribe({
        next: (res) => {
          if (res.data) {
            // Store sales
            this.salesOpenByStatus = res.data;
            console.log( 'Sales Opened by Status:',this.salesOpenByStatus
            );
             // =========================
             // CREATE PAYMENT SUMMARY
             // =========================

            const summary: Record<string, PaymentSummary> =
              this.salesOpenByStatus.reduce(
                (
                  result: Record<string, PaymentSummary>,
                  sale: any
                ) => {
                  // A split bill counts towards each method it was paid
                  // with, by the amount paid that way.
                  let parts: { method: string; amount: number }[] = [];
                  try {
                    parts = sale.paymentBreakdown ? JSON.parse(sale.paymentBreakdown) : [];
                  } catch {
                    parts = [];
                  }
                  if (!parts.length && sale.paymentMethod && sale.paymentMethod !== 'split') {
                    parts = [{ method: sale.paymentMethod, amount: Number(sale.bill || 0) }];
                  }
                  for (const part of parts) {
                    const method = part.method?.toLowerCase();
                    if (!method) {
                      continue;
                    }
                    if (!result[method]) {
                      result[method] = { count: 0, total: 0 };
                    }
                    result[method].count += 1;
                    result[method].total += Number(part.amount || 0);
                  }
                  return result;
                },{});
            console.log('Payment Summary Object:',summary);
            // =========================
            // PAYMENT LABELS
            // =========================

            const paymentLabels: Record<string, string> = {
              tigopesa: 'Tigo Pesa',
              airtel: 'Airtel Money',
              airtelmoney: 'Airtel Money',
              mpesa: 'M-Pesa',
              vodacom: 'M-Pesa'
            };


            // =========================
            // CONVERT OBJECT TO ARRAY
            // =========================

            this.paymentSummary =
              Object.entries(summary).map(
                ([method, data]) => ({
                  method:
                  paymentLabels[method] || method,
                  count: data.count,
                  total: data.total
                })
              );
              this.totalPaymentAmount = this.paymentSummary.reduce(
                (total, payment) => total + payment.total,
                0
              );

              console.log('Total Payment Amount:', this.totalPaymentAmount);
              this.cdr.detectChanges();

            console.log(
              'Payment Summary:',
              this.paymentSummary
            );
          }
        },
        error: (error) => {
          console.error(
            'Error Occurred:',
            error
          );

        }

      });

  }

  searchSale() {
    this.salesOpenedListByStatus();
  }
  saleDetails: SalesOpened | null = null;
  onClickSale(sale: SalesOpened) {
    this.selectedSaleServices=[];
    this.saleDetails = sale;
    console.log('Selected Sale:', this.saleDetails);

  }
closeBill(sale: any) {
  console.log('Sales to end:', sale);

  // Remove services belonging to this sale
  this.selectedSaleServices =
    this.selectedSaleServices.filter(
      service => service.salesCode !== sale.salesCode
    );

  // Remove sale from sales list
  this.salesOpenByStatus =
    this.salesOpenByStatus.filter(
      item => item.uid !== sale.uid
    );

  this.cdr.detectChanges();

  console.log('Remaining services:', this.selectedSaleServices);
  console.log('Remaining sales:', this.salesOpenByStatus);
}

formatPaymentMethod(method: string | null | undefined): string {
  if (!method) {
    return 'Not selected';
  }

  const paymentMethods: Record<string, string> = {
    tigopesa: 'T-Pesa',
    mpesa: 'M-Pesa',

    amoney: 'A-Money',
    airtelmoney: 'A-Money',
    'a-money': 'A-Money',

    nmb: 'Nmb',
    crdb: 'Crdb',

    hpesa: 'H-pesa',
    'h-pesa': 'H-pesa',
    halopesa: 'H-pesa',
    'halo pesa': 'H-pesa',

    cash: 'Cash',
    bank: 'Bank'
  };

  const key = method
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');

  return paymentMethods[key] ||
    (
      method.charAt(0).toUpperCase() +
      method.slice(1).toLowerCase()
    );
}


}
