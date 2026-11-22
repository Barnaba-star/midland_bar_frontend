import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, OnInit, Output, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { ServiceBarMethod, StationReport } from '../../service-bar-method';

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
