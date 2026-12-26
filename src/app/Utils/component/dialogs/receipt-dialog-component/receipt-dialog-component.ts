import { billQrImage } from '../bill-qr-dialog/bill-qr-dialog';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, Inject, OnInit, ViewChild } from '@angular/core';
import { catchError, forkJoin, of, switchMap } from 'rxjs';
import { SystemSettingService } from '../../../services/system-setting';
import { UploadedImageService } from '../../../services/uploaded-image';
import { DatePipe, DecimalPipe } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { ServiceBarMethod } from '../../../../pos/service-bar-method';

/**
 * A bill's receipt, laid out for a narrow receipt printer. Print opens it
 * alone in a small window so the rest of the app does not print with it.
 *
 * Given several bills (a staff member handing in their money), it shows a
 * summary - whose bills, how many, each one's total and the sum - then every
 * bill, and prints them in one job: the summary first, each bill on its own
 * page.
 */
@Component({
  selector: 'app-receipt-dialog-component',
  imports: [MatIconModule, DecimalPipe, DatePipe, TranslatePipe],
  templateUrl: './receipt-dialog-component.html',
  styleUrl: './receipt-dialog-component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReceiptDialogComponent implements OnInit {
  /** Receipt printer roll width - the Bar's printers take 58mm rolls (80mm is the other common size). */
  static readonly PAPER_MM = 58;
  /** Side margin on the slip - the receipt fills the roll's width, edge to edge but for this. */
  static readonly SIDE_MM = 2;
  /** The branch-name watermark: how faint (thermal printers dither grey into dots), and how many times it repeats. */
  static readonly WATERMARK_OPACITY = 0.07;
  static readonly WATERMARK_REPEAT = 40;

  @ViewChild('papers') papers?: ElementRef<HTMLElement>;

  receipts: any[] = [];
  /** The branch's logo, printed at the top of the slip (none if it has none, or offline). */
  logoUrl: string | null = null;
  /** Printing BaronixTZ's wordmark: wider than a branch's square logo. */
  logoIsDefault = false;
  /** Phones and tablets always show their print dialog; the direct-print tip is for computers. */
  readonly handheld = isHandheld();
  /**
   * The paper this computer prints receipts on, remembered on it: 'page' - an
   * office printer's A4/Letter sheet, the slip enlarged to fill one page
   * (owner, 2026-12-04) - or 'roll', a 58mm receipt roll cut at the slip's end.
   */
  paper: 'page' | 'roll' = readPaper();

  setPaper(paper: 'page' | 'roll'): void {
    this.paper = paper;
    try { localStorage.setItem(PAPER_KEY, paper); } catch { /* private mode */ }
  }
  loading = true;

  constructor(
    /** autoPrint: print as soon as the bill is in, then close - nothing to look at or click. */
    @Inject(MAT_DIALOG_DATA) public data: { billUid?: string; billUids?: string[]; title?: string; autoPrint?: boolean },
    private dialogRef: MatDialogRef<ReceiptDialogComponent>,
    private barService: ServiceBarMethod,
    private systemSetting: SystemSettingService,
    private uploadedImage: UploadedImageService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    const uids = this.data.billUids?.length ? this.data.billUids : this.data.billUid ? [this.data.billUid] : [];
    if (!uids.length) {
      this.loading = false;
      return;
    }
    forkJoin({
      all: forkJoin(uids.map((uid) => this.barService.findBillReceipt(uid))),
      logo: this.systemSetting.getLogo().pipe(
        switchMap((res) => this.uploadedImage.load(res?.data?.logoImage)),
        catchError(() => of(null)),
      ),
    }).subscribe({
      next: ({ all, logo }) => {
        this.receipts = all.map((res) => res?.data).filter(Boolean);
        // Each unpaid waiter's bill carries its own QR image, ready before printing.
        this.qrReady = Promise.all(this.receipts.filter((r) => r.customerToken).map((r) =>
          billQrImage(r.customerToken, 320).then((src) => { r.qrImg = src; this.cdr.detectChanges(); }))).then(() => undefined);
        // No logo of their own (or it would not load): BaronixTZ's, in black for the roll.
        this.logoIsDefault = !logo;
        this.logoUrl = logo || `${location.origin}/assets/images/baronix-receipt-logo.png`;
        this.loading = false;
        this.cdr.detectChanges();
        if (this.data.autoPrint) {
          this.print().then(() => this.dialogRef.close());
        }
      },
      error: () => {
        this.loading = false;
        this.cdr.detectChanges();
        if (this.data.autoPrint) {
          this.dialogRef.close();
        }
      },
    });
  }

  get many(): boolean {
    return this.receipts.length > 1;
  }

  get grandTotal(): number {
    return this.receipts.reduce((sum, r) => sum + (Number(r?.total) || 0), 0);
  }

  totalChange(receipt: any): number {
    return (receipt?.payments ?? []).reduce((sum: number, p: any) => sum + (p.change ?? 0), 0);
  }

  /** The bills' QR images being drawn - printing waits for them. */
  private qrReady: Promise<void> = Promise.resolve();

  async print(): Promise<void> {
    await this.qrReady;
    const pages = Array.from(this.papers?.nativeElement.querySelectorAll<HTMLElement>(':scope > .r-paper') ?? [])
      .map((el) => el.innerHTML);
    if (!pages.length) {
      return;
    }
    // One bill: two identical copies in one job (one for the customer, one
    // for the bar), each on its own page so a receipt printer cuts between
    // them - no "customer copy" heading, by request. Several bills (a
    // handover): the summary, then each bill once, each on its own page.
    // The branch's name, faint and slanted, repeated across the whole slip
    // behind the text - seen from a distance, it says whose receipt it is.
    const branch = escapeHtml(this.receipts[0]?.branchName || 'BaronixTZ');
    // A computer's receipt printer gets plain black text only: a see-through,
    // turned watermark (or a grey-filtered logo) makes Windows send the page as
    // one big picture, which the thermal driver cut into 20+ pages with no
    // readable text (owner, 2026-12-04). Phones keep the watermark.
    const handheld = isHandheld();
    const watermark = handheld
      ? `<div class="r-wm" aria-hidden="true">${Array(ReceiptDialogComponent.WATERMARK_REPEAT).fill(`<span>${branch}</span>`).join('')}</div>`
      : '';
    const paper = (html: string) => `<div class="r-paper">${watermark}${html}</div>`;
    // One receipt per bill (owner, 2026-12-04) - it used to print the customer's and the bar's copy.
    const copies = this.many ? pages.map(paper).join('') : paper(pages[0]);
    // A hidden frame, not a popup window: nothing for a popup blocker to stop,
    // and nothing to close. With Chrome started with --kiosk-printing it goes
    // straight to the default printer, with no print dialog.
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    // Laid out at the roll's width (off screen) so the slip can be measured;
    // sized in vw, it then scales to whatever paper the print really uses.
    frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${ReceiptDialogComponent.PAPER_MM}mm;height:10px;border:0;visibility:hidden`;
    document.body.appendChild(frame);
    const win = frame.contentWindow;
    if (!win) {
      frame.remove();
      return;
    }
    // The slip's sizes, in mm on the 58mm roll, as shares of the paper width.
    const PX = (ReceiptDialogComponent.PAPER_MM / 25.4) * 96; // 58mm in CSS px (~219)
    const SIDE = ReceiptDialogComponent.SIDE_MM;
    // On a phone sizes follow the paper (vw); on a computer they are fixed mm
    // on the 58mm roll, whatever paper the printer driver says it has.
    // Every size is in em of the slip's 12px type, so one font-size scales the
    // whole slip: 12px on the roll, larger to fill a page.
    const vw = (mm: number) => `${((mm * 96) / 25.4 / 12).toFixed(3)}em`;
    const roll = !handheld && this.paper === 'roll';
    win.document.open();
    win.document.write(`<!doctype html><html><head><title>${this.data.title ?? this.receipts[0]?.code ?? 'Receipt'}</title>
      <style>
        /*
         * Every size is a share of the paper's width (vw): on the 58mm roll it
         * is the slip as designed (12px type), and where the paper is wider -
         * a phone's print dialog ignores @page and prints on A4 or whatever
         * its printer app reports - the slip grows to fill it instead of
         * sitting small in the middle. 1vw = 1% of the printed width.
         */
        * { box-sizing: border-box; }
        html, body { margin: 0; padding: 0; width: 100%; }
        body { font-family: 'Courier New', monospace; font-size: 12px; color: #000; }
        ${handheld ? '' : `.r-logo { filter: none !important; }`}
        .r-paper { width: ${(PX / 12).toFixed(3)}em; margin: 0 auto; padding: ${vw(3)} ${vw(SIDE)}; position: relative; overflow: hidden; }
        .r-paper > *:not(.r-wm) { position: relative; z-index: 1; }
        .r-wm {
          position: absolute; inset: -30% -60%; z-index: 0; pointer-events: none;
          display: flex; flex-wrap: wrap; align-content: space-around; justify-content: center; gap: ${vw(5)} ${vw(6)};
          transform: rotate(-30deg);
        }
        .r-logo { display: block; margin: 0 auto ${vw(2)}; max-width: ${vw(26)}; max-height: ${vw(18)}; object-fit: contain; filter: grayscale(1) contrast(1.3); }
        .r-logo.wide { max-width: ${vw(40)}; max-height: ${vw(18)}; }
        .r-wm span { font-size: 1.25em; font-weight: 700; letter-spacing: 0.08em; white-space: nowrap; color: #000; opacity: ${ReceiptDialogComponent.WATERMARK_OPACITY}; }
        .r-paper + .r-paper { page-break-before: always; break-before: page; }
        .r-center { text-align: center; }
        .r-qr img { display: block; margin: ${vw(2)} auto ${vw(1)}; width: ${vw(34)}; height: ${vw(34)}; }
        .r-title { font-size: 1.333em; font-weight: 700; }
        .r-muted { color: #000; }
        .r-rule { border-top: 1px dashed #000; margin: 0.5em 0; }
        .r-row { display: flex; justify-content: space-between; gap: 0.667em; }
        .r-total { font-size: 1.167em; font-weight: 700; }
        .r-sub { padding-left: 0.833em; font-size: 0.917em; }
      </style><style id="page-size"></style></head><body>${copies}</body></html>`);
    win.document.close();
    // The logo has to be in before the page is measured and printed; a logo
    // that will not load (offline) is left out rather than holding the print.
    await Promise.all(Array.from(win.document.images).map((img) => img.complete
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => { img.remove(); resolve(); };
          setTimeout(resolve, 2500);
        })));
    // Each copy's page is exactly as long as the tallest copy: a short slip,
    // cut after it, instead of a full page of blank paper.
    const tallestPx = Math.max(...Array.from(win.document.querySelectorAll<HTMLElement>('.r-paper')).map((el) => el.offsetHeight), 0);
    // Never shorter than it is wide: a page wider than tall is landscape, and
    // the printer turns the slip on its side.
    const lengthMm = Math.max(Math.ceil(tallestPx * 25.4 / 96) + 4, ReceiptDialogComponent.PAPER_MM + 12);
    // The roll: a 58mm page exactly as long as the slip, cut after it.
    // A page (office printer, phone): the paper is the printer's own; the
    // slip is enlarged as far as the page's width and height allow, so it
    // fills one page and never runs onto a second.
    const pageCss = roll
      ? `@page { size: ${ReceiptDialogComponent.PAPER_MM}mm ${lengthMm}mm; margin: 0; }`
      : `@page { margin: 6mm; }
         ${this.many ? '' : 'html, body { height: 100%; overflow: hidden; }'}
         body { font-size: min(calc(100vw * 12 / ${PX.toFixed(2)}), calc(100vh * 12 / ${(tallestPx + 8).toFixed(0)})); }
         .r-paper + .r-paper { margin-top: 0; }`;
    win.document.getElementById('page-size')!.textContent = pageCss;
    const done = () => setTimeout(() => frame.remove(), 500);
    win.addEventListener('afterprint', done, { once: true });
    win.focus();
    win.print();
    // Browsers that don't fire afterprint for a frame: tidy up anyway.
    setTimeout(() => frame.isConnected && frame.remove(), 60000);
  }

  close(): void {
    this.dialogRef.close();
  }
}

const PAPER_KEY = 'baronix.receiptPaper';

/** A receipt printer on this computer - set on the receipt; phones pick the paper in their own dialog. */
export function printsOnRoll(): boolean {
  return !isHandheld() && readPaper() === 'roll';
}

function readPaper(): 'page' | 'roll' {
  try {
    return localStorage.getItem(PAPER_KEY) === 'roll' ? 'roll' : 'page';
  } catch {
    return 'page';
  }
}

/** A phone or tablet - where the system print dialog picks the paper, not the page. */
function isHandheld(): boolean {
  try {
    // By the device, not by touch: a bar's POS computer with a touch screen
    // is a computer - taken for a phone, its slip got no page size and the
    // printer fed the whole roll with the receipt in the middle (owner, 2026-12-04).
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  } catch {
    return false;
  }
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
