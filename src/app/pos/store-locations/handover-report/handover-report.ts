import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { MatIconModule } from '@angular/material/icon';
import { TranslateService } from '@ngx-translate/core';
import { environment } from '../../../Utils/enviroments/environment';
import { packCount } from '../pack-count';
import { FormsModule } from '@angular/forms';
import { AlertService } from '../../../Utils/services/alert';
import { Authentication } from '../../../Utils/services/authentication';

/** Ripoti > Zaidi > Makabidhiano ya Store (owner, 2026-12-05): what each keeper counted against the system. */
@Component({
  selector: 'app-store-handover-report',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, DatePipe, DecimalPipe, FormsModule],
  templateUrl: './handover-report.html',
  styleUrl: './handover-report.css',
})
export class StoreHandoverReport {
  private readonly http = inject(HttpClient);
  readonly tr = inject(TranslateService);
  readonly periods = [['TODAY', 'Leo'], ['YESTERDAY', 'Jana'], ['THIS_WEEK', 'Wiki hii'], ['THIS_MONTH', 'Mwezi huu']];
  readonly period = signal('TODAY');
  readonly rows = signal<any[]>([]);
  readonly loading = signal(true);
  readonly open = signal<string | null>(null);

  constructor() { this.load(); }

  load(p = this.period()): void {
    this.period.set(p);
    this.loading.set(true);
    this.http.get<{ data?: any[] }>(`${environment.baseApiUrl}/bar/storeHandover/list/${p}`).subscribe({
      next: (res) => { this.rows.set(res?.data ?? []); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  private readonly alerts = inject(AlertService);
  private readonly auth = inject(Authentication);
  /** CEO, director, admin, manager or SAVE_STORE confirm (owner, 2026-12-05). */
  readonly canConfirm = this.auth.hasPermission('SAVE_STORE')
    || ['ROOT', 'CEO', 'DIRECTOR', 'ADMIN', 'MANAGER'].some((r) => this.auth.hasRole(r));
  readonly sure = signal<string | null>(null);
  readonly busy = signal(false);
  managerNote: Record<string, string> = {};

  /** Thibitisha: first tap asks, second confirms - the stock becomes what was counted. */
  confirm(h: any): void {
    if (this.sure() !== h.uid) { this.sure.set(h.uid); return; }
    this.busy.set(true);
    this.http.post<{ data?: unknown; message?: string }>(`${environment.baseApiUrl}/bar/storeHandover/${h.uid}/confirm`,
      { note: this.managerNote[h.uid] ?? '' }).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.sure.set(null);
        if (res?.data) { this.alerts.show('success', 'Makabidhiano yamethibitishwa - stock imerekebishwa'); this.load(); }
        else if (res?.message) this.alerts.show('error', res.message);
      },
      error: () => this.busy.set(false),
    });
  }

  toggle(uid: string): void { this.open.set(this.open() === uid ? null : uid); }
  count(q: number, l: any): string { return packCount(this.tr, q, l.unitsPerPack, l.packUnit); }
}
