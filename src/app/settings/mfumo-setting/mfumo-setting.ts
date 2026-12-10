import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ServiceBarMethod } from '../../pos/service-bar-method';
import { AlertService } from '../../Utils/services/alert';
import { localDate } from '../../Utils/services/local-date';

interface MfumoRow { branchUid: string; branchName: string; percent: number; sales: number; amount: number; draft?: number; saving?: boolean; }

/**
 * Mfumo - BaronixTZ's own commission (owner, 2026-12-10): the main office sets a
 * percent per branch; it is the 12th part of every sale's split, inside the 100%.
 * Shown only for now - no payment yet.
 */
@Component({
  selector: 'app-mfumo-setting',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './mfumo-setting.html',
  styleUrl: './mfumo-setting.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MfumoSetting implements OnInit {
  rows: MfumoRow[] = [];
  loading = true;
  from = localDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  to = localDate(new Date());
  allPct: number | null = null;

  constructor(private api: ServiceBarMethod, private alert: AlertService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void { this.load(); }

  get totalSales(): number { return this.rows.reduce((s, r) => s + (r.sales || 0), 0); }
  get totalAmount(): number { return this.rows.reduce((s, r) => s + (r.amount || 0), 0); }

  load(): void {
    this.loading = true;
    this.api.mfumoBranches(this.from, this.to).subscribe({
      next: (res) => {
        this.rows = (res?.data ?? []).map((r: any) => ({ ...r, draft: r.percent }));
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => { this.loading = false; this.cdr.detectChanges(); },
    });
  }

  save(r: MfumoRow): void {
    const p = Number(r.draft);
    if (!Number.isInteger(p) || p < 0 || p > 50) {
      this.alert.show('error', 'Weka namba kamili kati ya 0 na 50');
      return;
    }
    r.saving = true;
    this.cdr.detectChanges();
    this.api.mfumoSet(r.branchUid, p).subscribe({
      next: (res) => {
        r.saving = false;
        if (res?.data) {
          r.percent = p;
          const behind = Number(res.data.needResplit) || 0;
          this.alert.show('success', `${r.branchName}: Mfumo ${p}%` + (behind ? ` · huduma ${behind} zimejaa 100% - CEO apunguze mafungu yake` : ''));
        }
        this.cdr.detectChanges();
      },
      error: () => { r.saving = false; this.cdr.detectChanges(); },
    });
  }

  applyAll(): void {
    if (this.allPct == null) return;
    for (const r of this.rows) {
      r.draft = this.allPct;
      this.save(r);
    }
  }
}
