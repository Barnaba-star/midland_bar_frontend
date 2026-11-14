import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import * as QRCode from 'qrcode';
import { environment } from '../../../Utils/enviroments/environment';

/**
 * A staff member's own app (owner, 2026-11-14): the QR they scan with their
 * phone to open their page - commission, bills - and keep it as an app under
 * their own name. "Badilisha QR" makes a new one; the old stops working.
 */
@Component({
  selector: 'app-staff-qr-dialog',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sq">
      <h2>{{ name() || data.name }}</h2>
      @if (img()) {
        <img [src]="img()" alt="QR ya mhudumu" />
        <p>Mhudumu ascan QR hii kwa simu yake. Itafungua kamisheni na bili zake, na anaweza kuiweka kwenye simu kama app yenye jina lake.</p>
        <p class="warn">QR hii ni yake peke yake - asiionyeshe mtu mwingine.</p>
      } @else if (error()) {
        <p class="err">{{ error() }}</p>
      } @else {
        <p>Inaandaa QR…</p>
      }
      <div class="row">
        @if (img()) {
          <button type="button" class="main" (click)="print()"><mat-icon>print</mat-icon>Chapisha</button>
          <button type="button" (click)="copy()"><mat-icon>link</mat-icon>{{ copied() ? 'Imenakiliwa' : 'Nakili kiungo' }}</button>
          <button type="button" class="danger" (click)="renew()">
            <mat-icon>autorenew</mat-icon>{{ confirmRenew() ? 'Thibitisha - ya zamani itazimwa' : 'Badilisha QR' }}
          </button>
        }
        <button type="button" (click)="ref.close()">Funga</button>
      </div>
    </div>
  `,
  styles: [`
    .sq { padding: 20px; display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; max-width: 420px; }
    h2 { margin: 0; font-size: 26px; }
    img { width: min(280px, 70vw); height: auto; background: #fff; padding: 10px; border-radius: 12px; }
    p { margin: 0; color: var(--color-text-muted); font-size: 13px; }
    .warn { color: #b26b00; font-weight: 600; }
    .err { color: #c03535; font-weight: 700; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
    button { display: inline-flex; align-items: center; gap: 6px; height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--color-border); background: var(--color-surface); color: var(--color-text); font: inherit; font-weight: 700; font-size: 13px; cursor: pointer; }
    button mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .main { background: var(--color-accent); border-color: var(--color-accent); color: #1a1206; }
    .danger { color: #b42318; }
  `],
})
export class StaffQrDialog {
  readonly data = inject<{ staffUid: string; name?: string }>(MAT_DIALOG_DATA);
  readonly ref = inject(MatDialogRef<StaffQrDialog>);
  private readonly http = inject(HttpClient);
  readonly img = signal('');
  readonly name = signal('');
  readonly error = signal('');
  readonly copied = signal(false);
  readonly confirmRenew = signal(false);
  private url = '';

  constructor() {
    this.fetch(false);
  }

  private fetch(renew: boolean): void {
    this.img.set('');
    this.http.post<{ data?: { path: string; name: string }; message?: string }>(
      `${environment.baseApiUrl}/staffApp/link/${this.data.staffUid}?renew=${renew}`, {}).subscribe({
      next: (res) => {
        if (!res?.data) { this.error.set(res?.message || 'QR haikupatikana'); return; }
        this.name.set(res.data.name);
        this.url = `${location.origin}${res.data.path}`;
        QRCode.toDataURL(this.url, { margin: 1, width: 520, errorCorrectionLevel: 'M' }).then((src) => this.img.set(src));
      },
      error: (e) => this.error.set(e?.error?.message || 'QR haikupatikana'),
    });
  }

  renew(): void {
    if (!this.confirmRenew()) { this.confirmRenew.set(true); return; }
    this.confirmRenew.set(false);
    this.fetch(true);
  }

  copy(): void {
    navigator.clipboard?.writeText(this.url).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    }).catch(() => undefined);
  }

  /** A slip for the receipt printer: their name and QR. */
  print(): void {
    const w = window.open('', '_blank', 'width=320,height=480');
    if (!w) return;
    const name = (this.name() || '').replace(/[<>&]/g, '');
    w.document.write(`<html><head><title>${name}</title><style>
      body{font-family:sans-serif;text-align:center;margin:0;padding:8px;width:58mm}
      h1{font-size:18px;margin:4px 0}img{width:46mm;height:46mm}p{font-size:11px;margin:4px 0}
    </style></head><body><h1>${name}</h1><img src="${this.img()}"/>
      <p>Scan kuona kamisheni na bili zako</p></body></html>`);
    w.document.close();
    setTimeout(() => { try { w.focus(); w.print(); } catch { /* closed */ } }, 600);
  }
}
