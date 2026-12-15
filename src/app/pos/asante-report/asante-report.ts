import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ServiceBarMethod } from '../service-bar-method';
import { Authentication } from '../../Utils/services/authentication';
import { AlertService } from '../../Utils/services/alert';

/**
 * Ripoti > Asante (owner, 2026-12-15): thank-yous customers sent for waiters
 * to the bar's Lipa Namba, confirmed by the cashier. The bar holds the money;
 * here each waiter's share still owed is handed over ("Nimempa").
 */
@Component({
  selector: 'app-asante-report',
  imports: [DecimalPipe, DatePipe],
  templateUrl: './asante-report.html',
  styleUrl: '../debts/debts.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AsanteReport implements OnInit {
  private bar = inject(ServiceBarMethod);
  private cdr = inject(ChangeDetectorRef);
  private alert = inject(AlertService);
  readonly canPay = inject(Authentication).hasPermission('PAY_STAFF');

  data: any = null;
  busy: string | null = null;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.bar.asanteSummary(31).subscribe((res) => {
      this.data = res?.data ?? null;
      this.cdr.markForCheck();
    });
  }

  pay(s: any): void {
    if (this.busy || !(s.owed > 0)) return;
    this.busy = s.staffUid;
    this.bar.asantePay(s.staffUid).subscribe({
      next: (res) => {
        this.busy = null;
        if (res?.data) this.alert.show('success', `Umempa ${s.name || 'mhudumu'} asante Tshs ${Number(res.data.paid).toLocaleString()}`);
        else this.alert.show('error', res?.message || 'Haikufanikiwa');
        this.load();
      },
      error: () => { this.busy = null; this.load(); },
    });
  }
}
