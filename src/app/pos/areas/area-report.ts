import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { AreaSales, AreaStore } from './area-store';

type Range = 'DAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'LAST_MONTH' | 'THIS_YEAR';

/** Reports > Mauzo kwa Eneo (owner, 2026-12-03): what each area (Kawaida, VIP, Garden...) sold in a period. */
@Component({
  selector: 'app-area-report',
  imports: [DecimalPipe, TranslatePipe],
  templateUrl: './area-report.html',
  styleUrl: '../debts/debts.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AreaReport implements OnInit {
  private store = inject(AreaStore);
  private cdr = inject(ChangeDetectorRef);

  readonly ranges: Range[] = ['DAY', 'YESTERDAY', 'WEEK', 'MONTH', 'LAST_MONTH', 'THIS_YEAR'];
  range: Range = 'DAY';
  rows: AreaSales[] = [];
  loaded = false;

  get total(): number {
    return this.rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  }

  share(r: AreaSales): number {
    return this.total > 0 ? Math.round((Number(r.amount) || 0) * 100 / this.total) : 0;
  }

  ngOnInit(): void {
    this.load();
  }

  setRange(r: Range): void {
    this.range = r;
    this.load();
  }

  load(): void {
    this.store.report(this.range).subscribe({
      next: (res) => {
        this.rows = res?.data ?? [];
        this.loaded = true;
        this.cdr.markForCheck();
      },
      error: () => { this.loaded = true; this.cdr.markForCheck(); },
    });
  }
}
