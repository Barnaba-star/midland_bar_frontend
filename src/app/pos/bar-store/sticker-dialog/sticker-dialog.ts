import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import JsBarcode from 'jsbarcode';
import { environment } from '../../../Utils/enviroments/environment';

interface Product {
  uid: string;
  serviceName: string;
  price?: number | null;
  barcode?: string | null;
  kind?: string | null;
}

interface StickerRow {
  uid: string;
  name: string;
  barcode: string;
  price?: number | null;
}

/**
 * Stika za barcode (owner, 2026-11-15): products with no barcode of their
 * own get one from the system (EAN-13 starting 29, the in-shop range) and
 * are printed as stickers - an A4 sheet of 3 x 8 or a 50 x 30 mm roll. A scan
 * after finds them like any factory barcode. Ones that have a barcode are
 * printed with it.
 */
@Component({
  selector: 'app-sticker-dialog',
  imports: [CommonModule, FormsModule, MatIconModule, TranslatePipe],
  templateUrl: './sticker-dialog.html',
  styleUrl: './sticker-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StickerDialog implements OnInit {
  readonly all = signal<Product[]>([]);
  readonly loading = signal(true);
  readonly search = signal('');
  readonly filter = signal<'NONE' | 'ALL'>('NONE');
  readonly ticked = signal<Set<string>>(new Set());
  readonly copies = signal(1);
  readonly paper = signal<'A4' | 'ROLL'>('A4');
  readonly busy = signal(false);
  readonly error = signal('');

  readonly shown = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.all().filter((p) => {
      if (this.filter() === 'NONE' && p.barcode) return false;
      return !q || p.serviceName.toLowerCase().includes(q) || (p.barcode || '').includes(q);
    });
  });
  readonly allTicked = computed(() => this.shown().length > 0 && this.shown().every((p) => this.ticked().has(p.uid)));

  constructor(
    private http: HttpClient,
    private ref: MatDialogRef<StickerDialog>,
    private translate: TranslateService,
  ) {}

  ngOnInit(): void {
    this.http.get<any>(`${environment.baseApiUrl}/bar/findBarServiceList`).subscribe({
      next: (r) => {
        const list: Product[] = (r?.data || []).filter((p: Product) => p.kind !== 'STOCK_ITEM');
        list.sort((a, b) => a.serviceName.localeCompare(b.serviceName));
        this.all.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  toggle(uid: string): void {
    const s = new Set(this.ticked());
    s.has(uid) ? s.delete(uid) : s.add(uid);
    this.ticked.set(s);
  }

  toggleAll(): void {
    const s = new Set(this.ticked());
    const on = !this.allTicked();
    for (const p of this.shown()) on ? s.add(p.uid) : s.delete(p.uid);
    this.ticked.set(s);
  }

  setCopies(n: number): void {
    this.copies.set(Math.max(1, Math.min(50, n || 1)));
  }

  close(): void {
    this.ref.close();
  }

  make(): void {
    if (!this.ticked().size || this.busy()) return;
    // Opened now, inside the click, so the browser lets it through.
    const w = window.open('', '_blank');
    if (!w) {
      this.error.set(this.translate.instant('STICKERS.POPUP_BLOCKED'));
      return;
    }
    w.document.write(`<p style="font-family:sans-serif">...</p>`);
    this.busy.set(true);
    this.error.set('');
    this.http.post<any>(`${environment.baseApiUrl}/productCode/stickers`, { uids: [...this.ticked()] }).subscribe({
      next: (r) => {
        this.busy.set(false);
        const rows: StickerRow[] = (r?.data || []).filter((x: StickerRow) => !!x.barcode);
        if (!rows.length) {
          w.close();
          this.error.set(r?.message || '');
          return;
        }
        // The new codes are on the products now.
        const codes = new Map(rows.map((x) => [x.uid, x.barcode]));
        this.all.set(this.all().map((p) => (codes.has(p.uid) ? { ...p, barcode: codes.get(p.uid) } : p)));
        this.print(w, rows);
      },
      error: () => {
        this.busy.set(false);
        w.close();
      },
    });
  }

  private svg(code: string, roll: boolean): string {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const ean = /^\d{13}$/.test(code) ? 'EAN13' : /^\d{8}$/.test(code) ? 'EAN8' : 'CODE128';
    const opts = { width: roll ? 1.4 : 1.6, height: roll ? 34 : 42, fontSize: 12, margin: 0, displayValue: true };
    try {
      JsBarcode(el, code, { ...opts, format: ean });
    } catch {
      JsBarcode(el, code, { ...opts, format: 'CODE128' });
    }
    return el.outerHTML;
  }

  private print(w: Window, rows: StickerRow[]): void {
    const roll = this.paper() === 'ROLL';
    const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]!);
    const labels: string[] = [];
    for (const r of rows) {
      const one = `<div class="l"><b>${esc(r.name.toUpperCase())}</b>${r.price ? `<span>TSH ${r.price.toLocaleString('en-US')}</span>` : ''}${this.svg(r.barcode, roll)}</div>`;
      for (let i = 0; i < this.copies(); i++) labels.push(one);
    }
    const css = roll
      ? `@page{size:50mm 30mm;margin:0}body{margin:0}.l{width:50mm;height:30mm;page-break-after:always}`
      : `@page{size:A4;margin:0.5mm 0}body{margin:0;display:flex;flex-wrap:wrap;width:210mm}.l{width:70mm;height:37mm;outline:0.2mm solid #ddd}`;
    w.document.open();
    w.document.write(`<!doctype html><html><head><title>Stika za barcode</title><style>
      ${css}
      .l{box-sizing:border-box;padding:1.5mm 3mm;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;font-family:Arial,sans-serif;text-align:center}
      .l b{font-size:${roll ? 8 : 10}pt;line-height:1.1;max-height:2.3em;overflow:hidden}
      .l span{font-size:${roll ? 7 : 8}pt;margin:0.5mm 0}
      .l svg{max-width:100%;height:auto}
    </style></head><body>${labels.join('')}</body></html>`);
    w.document.close();
    setTimeout(() => { try { w.focus(); w.print(); } catch { /* closed */ } }, 500);
  }
}
