import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { environment } from '../../Utils/enviroments/environment';
import { AlertService } from '../../Utils/services/alert';

export interface SpendRequest {
  uid: string; kind: 'SPEND' | 'PURCHASE'; targetUid: string; targetName?: string; amount: number; method?: string;
  description?: string; status: 'PENDING' | 'APPROVED' | 'REJECTED'; requestedByName?: string; requestedAt?: string;
  decidedByName?: string; decidedAt?: string; decisionNote?: string;
}

/** Approver roles: pay straight away and approve the others' requests (owner, 2026-12-07). */
export const APPROVER_ROLES = ['CEO', 'ROOT', 'DIRECTOR', 'ADMIN'];

/**
 * Malipo yanayosubiri idhini ya CEO (owner, 2026-12-07): below the CEO, Tumia
 * and Lipa Manunuzi are requests; the money leaves the pot when the CEO approves.
 */
@Component({
  selector: 'app-spend-approvals',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, DatePipe, DecimalPipe, FormsModule],
  templateUrl: './spend-approvals.html',
  styleUrl: './spend-approvals.css',
})
export class SpendApprovalsDialog {
  private readonly http = inject(HttpClient);
  private readonly alerts = inject(AlertService);
  private readonly ref = inject(MatDialogRef<SpendApprovalsDialog>);
  readonly data = inject<{ approver: boolean; targetUid?: string; title?: string }>(MAT_DIALOG_DATA);
  readonly rows = signal<SpendRequest[]>([]);
  readonly loading = signal(true);
  readonly busy = signal<string | null>(null);
  /** The row asked to approve / reject once: the second tap does it. */
  readonly armed = signal<string | null>(null);
  note = '';
  changed = false;

  constructor() { this.load(); }

  load(): void {
    this.http.get<{ data?: SpendRequest[] }>(`${environment.baseApiUrl}/bar/spendRequests`).subscribe({
      next: (res) => {
        const all = res?.data ?? [];
        this.rows.set(this.data.targetUid ? all.filter((r) => r.targetUid === this.data.targetUid) : all);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  decide(r: SpendRequest, approve: boolean): void {
    const key = r.uid + (approve ? ':ok' : ':no');
    if (this.armed() !== key) { this.armed.set(key); return; }
    this.armed.set(null);
    this.busy.set(r.uid);
    this.http.post<{ data?: SpendRequest; message?: string }>(
      `${environment.baseApiUrl}/bar/spendRequests/${r.uid}/${approve ? 'approve' : 'reject'}`, { note: this.note.trim() }).subscribe({
      next: (res) => {
        this.busy.set(null);
        if (!res?.data) { this.alerts.show('error', res?.message || 'Haikufanyika'); return; }
        this.changed = true;
        this.note = '';
        this.alerts.show('success', approve ? 'Imeidhinishwa - pesa imetoka' : 'Ombi limekataliwa');
        this.load();
      },
      error: () => { this.busy.set(null); this.alerts.show('error', 'Haikufanyika - jaribu tena'); },
    });
  }

  close(): void { this.ref.close(this.changed); }
}
