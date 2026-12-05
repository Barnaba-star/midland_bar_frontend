import { ChangeDetectionStrategy, Component, Inject, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslateService } from '@ngx-translate/core';
import { environment } from '../../../Utils/enviroments/environment';
import { AlertService } from '../../../Utils/services/alert';
import { unitKey } from '../../../Utils/pipes/stock-packs.pipe';

export interface SplitItem {
  uid?: string;
  serviceName?: string;
  stockQuantity?: number | null;
  unit?: string | null;
  packUnit?: string | null;
  unitsPerPack?: number | null;
}

interface Row { uid: string; name: string; main: boolean; on: boolean; packs: number | null; loose: number | null; }

/**
 * Simamia Store > Gawa kwa store (owner, 2026-12-05): Castle Lite 20 Kreti ->
 * tick Store A, put 5; Store B, 3; the rest stays in Main Store.
 * Closes with true once saved.
 */
@Component({
  selector: 'app-stock-split-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, MatIconModule],
  templateUrl: './split-dialog.html',
  styleUrl: './split-dialog.css',
})
export class StockSplitDialog {
  private readonly http = inject(HttpClient);
  private readonly alerts = inject(AlertService);
  private readonly translate = inject(TranslateService);
  private readonly url = `${environment.baseApiUrl}/bar/storeLocations/stock/`;

  readonly rows = signal<Row[]>([]);
  readonly total = signal(0);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly per: number;
  readonly packName: string;
  readonly unitName: string;

  constructor(
    @Inject(MAT_DIALOG_DATA) readonly item: SplitItem,
    private ref: MatDialogRef<StockSplitDialog, boolean>,
  ) {
    const per = item.unitsPerPack ?? 1;
    this.per = item.packUnit && per > 1 ? per : 1;
    this.packName = this.per > 1 ? this.label(item.packUnit!) : '';
    this.unitName = item.unit ? this.label(item.unit) : 'Vipande';
    this.http.get<{ data?: { total: number; stores: { uid: string; name: string; mainStore: boolean; quantity: number }[] } }>(
      this.url + item.uid).subscribe({
      next: (res) => {
        const d = res?.data;
        this.total.set(d?.total ?? 0);
        this.rows.set((d?.stores ?? []).map((s) => ({
          uid: s.uid, name: s.name, main: s.mainStore, on: s.quantity > 0,
          packs: this.per > 1 && s.quantity >= this.per ? Math.floor(s.quantity / this.per) : null,
          loose: s.quantity > 0 ? (this.per > 1 ? (s.quantity % this.per || null) : s.quantity) : null,
        })));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  private label(unit: string): string {
    const k = unitKey(unit);
    return k === unit ? unit : this.translate.instant(k);
  }

  get others(): Row[] { return this.rows().filter((r) => !r.main); }
  get mainName(): string { return this.rows().find((r) => r.main)?.name ?? 'Main Store'; }

  units(r: Row): number {
    if (!r.on) return 0;
    return (Number(r.packs) || 0) * this.per + (Number(r.loose) || 0);
  }
  get left(): number { return this.total() - this.others.reduce((a, r) => a + this.units(r), 0); }

  text(units: number): string {
    const n = Math.abs(units);
    if (this.per <= 1) return `${units} ${this.unitName}`;
    const p = Math.floor(n / this.per), l = n % this.per;
    const parts = [p ? `${p} ${this.packName}` : '', l ? `${l} ${this.unitName}` : ''].filter(Boolean);
    const t = parts.length ? parts.join(' + ') : `0 ${this.packName}`;
    return units < 0 ? '-' + t : t;
  }

  touch(): void { this.rows.set([...this.rows()]); }

  save(): void {
    if (this.left < 0 || this.saving()) return;
    const body: Record<string, number> = {};
    for (const r of this.others) body[r.uid] = this.units(r);
    this.saving.set(true);
    this.http.post<{ data?: unknown; message?: string }>(this.url + this.item.uid, body).subscribe({
      next: (res) => {
        this.saving.set(false);
        if (res?.data) {
          this.alerts.show('success', `${this.item.serviceName}: imegawiwa kwa store`);
          this.ref.close(true);
        } else if (res?.message) {
          this.alerts.show('error', res.message);
        }
      },
      error: () => this.saving.set(false),
    });
  }

  cancel(): void { this.ref.close(false); }
}
