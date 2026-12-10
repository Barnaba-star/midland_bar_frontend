import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import * as QRCode from 'qrcode';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { environment } from '../../../Utils/enviroments/environment';
import { SalesOpened } from '../../BarModel';

interface Rider { uid: string; code: string; name: string; phone?: string; existing?: boolean; link?: string; fullPhone?: string; }

/**
 * Bodaboda code on a bill (owner, 2026-12-07): the rider who brought the
 * customer says his code - or is registered the first time (name as on his
 * ID, phone) and gets one for good. Half the waiter's commission is his.
 */
@Component({
  selector: 'app-bodaboda-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, MatIconModule],
  templateUrl: './bodaboda-dialog.html',
  styleUrl: './bodaboda-dialog.css',
})
export class BodabodaDialog {
  private readonly http = inject(HttpClient);
  readonly ref = inject(MatDialogRef<BodabodaDialog>);
  readonly bill = inject<SalesOpened>(MAT_DIALOG_DATA);
  private readonly base = `${environment.baseApiUrl}/bar/bodaboda`;

  code = '';
  name = '';
  phone = '';
  idNumber = '';
  readonly register = signal(false);
  readonly busy = signal(false);
  readonly found = signal<Rider | null>(null);
  readonly error = signal<string | null>(null);

  private fail(e: any): void {
    this.busy.set(false);
    this.error.set(e?.error?.message || e?.message || 'Haikufanyika - jaribu tena');
  }

  lookUp(): void {
    const c = this.code.trim();
    if (!c) return;
    this.busy.set(true);
    this.error.set(null);
    this.http.get<{ data?: Rider; message?: string }>(`${this.base}/code/${encodeURIComponent(c)}`).subscribe({
      next: (r) => { this.busy.set(false); r?.data ? (this.found.set(r.data), this.makeQr(r.data)) : this.error.set(r?.message || 'Code haipo'); },
      error: (e) => this.fail(e),
    });
  }

  signUp(): void {
    this.busy.set(true);
    this.error.set(null);
    this.http.post<{ data?: Rider; message?: string }>(`${this.base}/register`, {
      name: this.name.trim(), phone: this.phone.trim(), idNumber: this.idNumber.trim() || undefined,
    }).subscribe({
      next: (r) => {
        this.busy.set(false);
        if (!r?.data) { this.error.set(r?.message || 'Hajasajiliwa'); return; }
        (this.found.set(r.data), this.makeQr(r.data));
        this.code = r.data.code;
        this.register.set(false);
      },
      error: (e) => this.fail(e),
    });
  }

  attach(): void {
    const f = this.found();
    if (!f) return;
    this.busy.set(true);
    this.http.post<{ data?: SalesOpened; message?: string }>(`${this.base}/bill/${this.bill.uid}`, { code: f.code }).subscribe({
      next: (r) => { this.busy.set(false); r?.data ? this.ref.close(r.data) : this.error.set(r?.message || 'Haikuwekwa'); },
      error: (e) => this.fail(e),
    });
  }

  /** A new agent gets his page by WhatsApp, free (owner, 2026-12-09). */
  waLink(f: Rider): string {
    let p = (f.fullPhone || '').replace(/\D/g, '');
    if (p.startsWith('0')) p = '255' + p.slice(1);
    const text = `Habari ${f.name}. Code yako ya agent ni ${f.code}. Fuatilia bill zako na malipo yako hapa: ${f.link}`;
    return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
  }

  /** His page as a QR: he scans it with his own phone there and then (owner, 2026-12-10). */
  readonly qr = signal<string | null>(null);
  private makeQr(f: Rider | null | undefined): void {
    this.qr.set(null);
    if (f?.link) QRCode.toDataURL(f.link, { margin: 1, width: 360, errorCorrectionLevel: 'M' }).then((u: string) => this.qr.set(u));
  }
}
