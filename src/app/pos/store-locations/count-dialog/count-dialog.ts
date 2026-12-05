import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslateService } from '@ngx-translate/core';
import { environment } from '../../../Utils/enviroments/environment';
import { AlertService } from '../../../Utils/services/alert';
import { packCount, packName } from '../pack-count';

interface Line { uid: string; name: string; expected: number; per: number; pack: string | null; big: number | null; loose: number | null; }

/**
 * Oda za wahudumu > Hesabu store (owner, 2026-12-05): the keeper sees what
 * the system says their store holds, counts by eye, and sends the handover.
 */
@Component({
  selector: 'app-store-count-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, MatIconModule],
  templateUrl: './count-dialog.html',
  styleUrl: '../split-dialog/split-dialog.css',
})
export class StoreCountDialog {
  private readonly http = inject(HttpClient);
  private readonly alerts = inject(AlertService);
  readonly tr = inject(TranslateService);
  private readonly ref = inject(MatDialogRef<StoreCountDialog, boolean>);
  private readonly url = `${environment.baseApiUrl}/bar/storeHandover`;

  readonly lines = signal<Line[]>([]);
  readonly stores = signal<string[]>([]);
  readonly loading = signal(true);
  readonly sending = signal(false);
  readonly error = signal<string | null>(null);
  readonly sure = signal(false);
  note = '';

  constructor() {
    this.http.get<{ data?: { stores: string[]; lines: any[] }; message?: string }>(`${this.url}/sheet`).subscribe({
      next: (res) => {
        if (!res?.data) {
          this.error.set(res?.message ?? 'Hujakabidhiwa store');
        } else {
          this.stores.set(res.data.stores ?? []);
          this.lines.set((res.data.lines ?? []).map((l) => ({
            uid: l.serviceUid, name: l.name, expected: l.expected ?? 0, per: l.unitsPerPack ?? 1, pack: l.packUnit ?? null, big: null, loose: null,
          })));
        }
        this.loading.set(false);
      },
      error: () => { this.loading.set(false); this.error.set('Haikupakia - jaribu tena'); },
    });
  }

  touched(l: Line): boolean { return l.big != null && String(l.big) !== '' || l.loose != null && String(l.loose) !== ''; }
  counted(l: Line): number { return (Number(l.big) || 0) * (l.per > 1 ? l.per : 0) + (Number(l.loose) || 0); }
  count(q: number, l: Line): string { return packCount(this.tr, q, l.per, l.pack); }
  pack(l: Line): string { return packName(this.tr, l.pack); }
  get done(): Line[] { return this.lines().filter((l) => this.touched(l)); }
  get short(): number { return this.done.filter((l) => this.counted(l) < l.expected).length; }
  touch(): void { this.sure.set(false); this.lines.set([...this.lines()]); }

  send(): void {
    const done = this.done;
    if (!done.length) { this.alerts.show('error', 'Hesabu angalau bidhaa moja kabla ya kutuma'); return; }
    if (!this.sure()) { this.sure.set(true); return; }
    const counts: Record<string, number> = {};
    for (const l of done) counts[l.uid] = this.counted(l);
    this.sending.set(true);
    this.http.post<{ data?: unknown; message?: string }>(this.url, { counts, note: this.note }).subscribe({
      next: (res) => {
        this.sending.set(false);
        if (res?.data) { this.alerts.show('success', 'Makabidhiano yametumwa kwa meneja'); this.ref.close(true); }
        else if (res?.message) this.alerts.show('error', res.message);
      },
      error: () => this.sending.set(false),
    });
  }

  cancel(): void { this.ref.close(false); }
}
