import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, OnInit, Output, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { ServiceBarMethod, StationReport } from '../../service-bar-method';
import { TranslateService } from '@ngx-translate/core';
import { unitKey } from '../../../Utils/pipes/stock-packs.pipe';

/**
 * Oda za wahudumu > Ripoti (owner, 2026-11-22): what this station gave out in
 * a period - item by item, and what it sells for - and what of its items is
 * left in the branch store, with its value at buying and selling price.
 */
@Component({
  selector: 'app-station-report',
  imports: [DecimalPipe, MatIconModule, TranslatePipe],
  templateUrl: './station-report.html',
  styleUrl: './station-report.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StationReportView implements OnInit {
  private readonly tr = inject(TranslateService);

  /** "2 Kreti + 4" for a drink kept by the crate; the plain count otherwise (owner, 2026-12-05). */
  count(l: { qty: number; unitsPerPack?: number; packUnit?: string | null }): string {
    const per = l.unitsPerPack ?? 1;
    if (per <= 1 || !l.packUnit || Math.abs(l.qty) < per) return String(l.qty);
    const k = unitKey(l.packUnit);
    const name = k === l.packUnit ? l.packUnit : this.tr.instant(k);
    const packs = Math.floor(l.qty / per), loose = l.qty % per;
    return `${packs} ${name}` + (loose > 0 ? ` + ${loose}` : '');
  }

  @Output() closed = new EventEmitter<void>();
  private readonly bar = inject(ServiceBarMethod);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly periods = ['TODAY', 'YESTERDAY', 'THIS_WEEK', 'THIS_MONTH'];
  period = 'TODAY';
  station = 'ALL';
  tab: 'given' | 'store' = 'given';
  loading = true;
  data: StationReport | null = null;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.bar.stationReport(this.period, this.station).subscribe({
      next: (res) => { this.data = res?.data ?? null; this.loading = false; this.cdr.markForCheck(); },
      error: () => { this.loading = false; this.cdr.markForCheck(); },
    });
  }

  pickPeriod(p: string): void {
    this.period = p;
    this.load();
  }

  pickStation(s: string): void {
    this.station = s;
    this.load();
  }

  stationKey(s: string): string {
    return 'SUPERVISOR_PAGE.STATION_' + s;
  }
}
