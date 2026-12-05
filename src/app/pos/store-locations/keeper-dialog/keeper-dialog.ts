import { ChangeDetectionStrategy, Component, Inject, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { environment } from '../../../Utils/enviroments/environment';
import { AlertService } from '../../../Utils/services/alert';
import { StoreLocation } from '../store-locations';

export interface KeeperUser { uid: string; username?: string; fullName?: string; roleName?: string; }
export interface HeldStore { uid: string; name: string; }

/**
 * Setting > Watumiaji > "Kabidhi store" (owner, 2026-12-05): tick the stores
 * this user looks after. Closes with the stores they now hold.
 */
@Component({
  selector: 'app-store-keeper-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, MatIconModule],
  templateUrl: './keeper-dialog.html',
  styleUrl: '../split-dialog/split-dialog.css',
})
export class StoreKeeperDialog {
  private readonly http = inject(HttpClient);
  private readonly alerts = inject(AlertService);
  private readonly url = `${environment.baseApiUrl}/bar/storeLocations`;

  readonly stores = signal<StoreLocation[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  ticked: Record<string, boolean> = {};

  constructor(
    @Inject(MAT_DIALOG_DATA) readonly data: { user: KeeperUser; held: HeldStore[] },
    private ref: MatDialogRef<StoreKeeperDialog, HeldStore[] | undefined>,
  ) {
    for (const h of data.held ?? []) this.ticked[h.uid] = true;
    this.http.get<{ data?: StoreLocation[] }>(this.url).subscribe({
      next: (res) => { this.stores.set(res?.data ?? []); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  save(): void {
    if (this.saving()) return;
    const stores = this.stores().filter((s) => this.ticked[s.uid]).map((s) => s.uid);
    this.saving.set(true);
    this.http.post<{ data?: HeldStore[]; message?: string }>(`${this.url}/keepers/${this.data.user.uid}`, { stores }).subscribe({
      next: (res) => {
        this.saving.set(false);
        if (res?.data) {
          const who = this.data.user.fullName || this.data.user.username || '';
          this.alerts.show('success', res.data.length ? `${who}: amekabidhiwa ${res.data.map((s) => s.name).join(', ')}` : `${who}: hana store sasa`);
          this.ref.close(res.data);
        } else if (res?.message) {
          this.alerts.show('error', res.message);
        }
      },
      error: () => this.saving.set(false),
    });
  }

  cancel(): void { this.ref.close(undefined); }
}
