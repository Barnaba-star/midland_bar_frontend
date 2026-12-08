import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { MatIconModule } from '@angular/material/icon';
import { environment } from '../../Utils/enviroments/environment';
import { AlertService } from '../../Utils/services/alert';
import { Authentication } from '../../Utils/services/authentication';

export interface StoreLocation {
  uid: string;
  name: string;
  place?: string | null;
  description?: string | null;
  mainStore?: boolean;
  /** Its kundi: COUNTER, SHISHER, POOL, CHEF, JUICE, BISS (owner, 2026-12-08). */
  station?: string | null;
}

interface Draft { name: string; station: string; place: string; description: string; }

/**
 * The kundi a store belongs to (owner, 2026-12-08): two of one kundi (Counter 1,
 * Counter 2, Shisha 1, Shisha 2) and a waiter is asked which one an order goes to.
 */
export const STORE_KUNDI: { code: string; name: string; icon: string; hint: string }[] = [
  { code: 'COUNTER', name: 'Counter', icon: 'local_bar', hint: 'Vinywaji' },
  { code: 'SHISHER', name: 'Shisha', icon: 'smoking_rooms', hint: 'Shisha' },
  { code: 'POOL', name: 'Pool table', icon: 'sports_esports', hint: 'Michezo ya pool' },
  { code: 'CHEF', name: 'Jikoni', icon: 'restaurant', hint: 'Chakula' },
  { code: 'JUICE', name: 'Juisi', icon: 'blender', hint: 'Juisi fresh' },
  { code: 'BISS', name: 'Biss', icon: 'coffee', hint: 'Biss' },
];
export function kundiOf(code?: string | null) {
  return STORE_KUNDI.find((k) => k.code === (code || 'COUNTER')) ?? STORE_KUNDI[0];
}

/**
 * POS Setting > Zaidi > Store (owner, 2026-12-05): where the branch keeps its
 * goods - Main Store (always there, by default), Stoo ya Bar, Freezer...
 * Registering only; stock will point at them in a later step.
 */
@Component({
  selector: 'app-store-locations',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, MatIconModule],
  templateUrl: './store-locations.html',
  styleUrl: './store-locations.css',
})
export class StoreLocations {
  private readonly http = inject(HttpClient);
  private readonly alerts = inject(AlertService);
  private readonly auth = inject(Authentication);
  private readonly url = `${environment.baseApiUrl}/bar/storeLocations`;

  readonly stores = signal<StoreLocation[]>([]);
  readonly busy = signal(false);
  /** null = closed, '' = a new one, uid = editing that one. */
  readonly editing = signal<string | null>(null);
  readonly confirmDelete = signal<string | null>(null);
  draft: Draft = this.blank();
  readonly kundi = STORE_KUNDI;
  readonly kundiOf = kundiOf;

  readonly canSave = this.auth.hasPermission('SAVE_STORE') || this.auth.hasRole('ROOT');
  readonly canDelete = this.auth.hasPermission('DELETE_STORE') || this.auth.hasRole('ROOT');

  constructor() {
    this.load();
  }

  private blank(): Draft {
    return { name: '', station: 'COUNTER', place: '', description: '' };
  }

  load(): void {
    this.http.get<{ data?: StoreLocation[] }>(this.url).subscribe((res) => this.stores.set(res?.data ?? []));
  }

  startNew(): void {
    this.draft = this.blank();
    this.confirmDelete.set(null);
    this.editing.set('');
  }

  startEdit(s: StoreLocation): void {
    this.draft = { name: s.name, station: s.station || 'COUNTER', place: s.place ?? '', description: s.description ?? '' };
    this.confirmDelete.set(null);
    this.editing.set(s.uid);
  }

  cancel(): void {
    this.editing.set(null);
  }

  save(): void {
    const uid = this.editing();
    if (uid === null || !this.draft.name.trim() || this.busy()) return;
    this.busy.set(true);
    const url = uid ? `${this.url}/${uid}` : this.url;
    this.http.post<{ data?: StoreLocation; message?: string }>(url, this.draft).subscribe({
      next: (res) => {
        this.busy.set(false);
        if (res?.data) {
          this.alerts.show('success', `${res.data.name}: imehifadhiwa`);
          this.editing.set(null);
          this.load();
        } else if (res?.message) {
          this.alerts.show('error', res.message);
        }
      },
      error: () => this.busy.set(false),
    });
  }

  remove(s: StoreLocation): void {
    if (s.mainStore) return;
    if (this.confirmDelete() !== s.uid) {
      this.confirmDelete.set(s.uid);
      return;
    }
    this.busy.set(true);
    this.http.post<{ data?: boolean; message?: string }>(`${this.url}/${s.uid}/delete`, {}).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.confirmDelete.set(null);
        if (res?.data) {
          this.alerts.show('success', `${s.name}: imeondolewa`);
          this.load();
        } else if (res?.message) {
          this.alerts.show('error', res.message);
        }
      },
      error: () => this.busy.set(false),
    });
  }
}
