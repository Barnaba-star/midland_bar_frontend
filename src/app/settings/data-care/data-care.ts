import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { environment } from '../../Utils/enviroments/environment';
import { AlertService } from '../../Utils/services/alert';

type Row = Record<string, any>;

const TABLES: Record<string, string> = {
  table_calls: 'Simu za meza', table_orders: 'Oda za meza', customer_feedback: 'Maoni ya wateja', notifications: 'Arifa',
  sms_logs: 'Rekodi za SMS', offline_ops: 'Rekodi za kurudia (offline)', bar_push_tokens: 'Simu zisizotumika (push)',
  bar_quiz_answers: 'Majibu ya quiz', store_location_moves: 'Mizunguko ya store', sales_opened: 'Bill', bar_sales: 'Vitu kwenye bill',
  bar_reports: 'Ripoti za mauzo', service_store_report: 'Ripoti za store', bill_payments: 'Malipo ya bill', staff_orders: 'Oda za wahudumu',
  staff_order_lines: 'Vitu vya oda', stock_adjustments: 'Marekebisho ya stock', stock_takes: 'Hesabu za stock',
  stock_take_lines: 'Mistari ya hesabu', stock_receipts: 'Mapokezi ya stock', stock_cuts: 'Kugawanya malighafi',
  work_shifts: 'Zamu (shift)', spend_requests: 'Maombi ya matumizi',
};
const REASONS: Record<string, string> = { OLD: 'Za zamani', UNPAID: 'Haijalipa', MANUAL: 'Kwa mkono' };

/**
 * Utunzaji wa data (owner, 2026-12-07) - ROOT only, on Hifadhi: database size
 * and cost, per branch, the nightly clean-up, the archive and its switches.
 */
@Component({
  selector: 'app-data-care',
  imports: [DecimalPipe, MatIconModule],
  templateUrl: './data-care.html',
  styleUrl: './data-care.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataCare implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly alert = inject(AlertService);
  private readonly base = `${environment.baseApiUrl}/dataCare`;

  readonly d = signal<Row | null>(null);
  readonly busy = signal(false);
  readonly open = signal<string | null>(null);
  readonly dry = signal<Row | null>(null);
  readonly old = signal<Row | null>(null);
  readonly liveOptions = [6, 12, 18, 24, 36];
  readonly unpaidOptions = [0, 1, 2, 3, 6];
  readonly priceOptions = [0.15, 0.25, 0.5, 1];

  ngOnInit(): void { this.load(); }

  load(): void {
    this.http.get<{ data?: Row; message?: string }>(`${this.base}/usage`).subscribe({
      next: (r) => r?.data ? this.d.set(r.data) : this.alert.show('error', r?.message || 'Imeshindikana'),
      error: () => this.alert.show('error', 'Imeshindikana kupakia'),
    });
  }

  table(t: string): string { return TABLES[t] ?? t; }
  reason(r: string): string { return REASONS[r] ?? r; }
  entries(o: Row | null | undefined): [string, any][] { return Object.entries(o ?? {}); }

  bytes(b: number): string {
    if (!b || b <= 0) return '0 MB';
    const u = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0, v = b;
    while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
    return `${v.toFixed(v >= 100 ? 0 : 1)} ${u[i]}`;
  }
  usd(v: number): string { return '$' + (v ?? 0).toFixed(2); }

  unpaid(b: Row): boolean {
    if (!b['paidUntil']) return false;
    const until = new Date(b['paidUntil']);
    return until.getTime() < Date.now() - 86400000;
  }

  private post(path: string, body: Row, done: (data: any) => void): void {
    this.busy.set(true);
    this.http.post<{ data?: any; message?: string }>(`${this.base}${path}`, body).subscribe({
      next: (r) => {
        this.busy.set(false);
        if (r?.data !== undefined && r?.data !== null) done(r.data);
        else this.alert.show('error', r?.message || 'Imeshindikana');
      },
      error: (e) => { this.busy.set(false); this.alert.show('error', e?.error?.message || 'Imeshindikana'); },
    });
  }

  save(change: Row): void { this.post('/settings', change, () => { this.alert.show('success', 'Imehifadhiwa'); this.load(); }); }

  housekeep(): void {
    this.post('/housekeeping', {}, (d) => {
      const n = Object.values(d?.rows ?? {}).reduce((s: number, v: any) => s + Number(v), 0);
      this.alert.show('success', n ? `Imefuta rekodi ${n}` : 'Hakuna takataka ya kufuta');
      this.load();
    });
  }

  toggle(uid: string): void {
    this.open.set(this.open() === uid ? null : uid);
    this.dry.set(null);
    this.old.set(null);
  }

  check(uid: string): void { this.post(`/archive/${uid}`, { dryRun: true }, (d) => this.dry.set(d)); }

  archive(uid: string): void {
    const before = this.dry()?.['before'];
    if (!confirm(`Data ya kabla ya ${before} itaandikwa kwenye faili, jumla zake zitabaki, kisha itaondolewa kwenye database. Inaweza kurudishwa. Endelea?`)) return;
    this.post(`/archive/${uid}`, { dryRun: false }, (d) => {
      this.alert.show('success', d?.batch ? `Imehamishwa: rekodi ${d.batch.rows}` : 'Hakuna cha kuhamisha');
      this.dry.set(null);
      this.load();
    });
  }

  oldTotals(uid: string): void {
    this.http.get<{ data?: Row }>(`${this.base}/oldTotals/${uid}`).subscribe({ next: (r) => this.old.set(r?.data ?? null) });
  }

  restore(b: Row): void {
    if (!confirm(`Rekodi ${b['rows']} za ${b['branchName']} zitarudi kwenye database ya kawaida. Endelea?`)) return;
    this.post(`/restore/${b['uid']}`, {}, (d) => { this.alert.show('success', `Rekodi ${d.rows} zimerudishwa`); this.load(); });
  }
}
