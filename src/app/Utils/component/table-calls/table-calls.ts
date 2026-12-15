import { loadAlarmPrefs } from '../../services/alarm-prefs';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { environment } from '../../enviroments/environment';
import { silent } from '../../inteceptor/silent-request';
import { LiveChanges } from '../../services/live-changes';
import { Authentication } from '../../services/authentication';
import { Router } from '@angular/router';

interface TableCall { uid: string; tableName: string; kind: 'WAITER' | 'BILL' | 'PAID' | 'ORDER' | 'WIN' | 'ASANTE'; calledAt: string; note?: string; billUid?: string | null; billCode?: string | null; payMethod?: string | null; payRef?: string | null; payAmount?: number | null; staffUid?: string | null; staffName?: string | null; }
interface OrderLine { name: string; qty: number; price: number; serving?: 'COLD' | 'WARM' | null; }
interface TableOrder { uid: string; tableName: string; total: number; note?: string; placedAt: string; lines: OrderLine[]; billUid?: string | null; billCode?: string | null; staffName?: string | null; }
interface Waiter { uid: string; name: string; }

/**
 * What the tables want (customers' window, owner 2026-11-09): calls (waiter,
 * bill), "Nimelipa" to check, and orders to take for a waiter - with a chime
 * for each new one. Shown over POS and the counter screen.
 */
@Component({
  selector: 'app-table-calls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, FormsModule],
  template: `
    @if (alarm().length) {
      <!-- Full alarm (owner, 2026-11-26): sound again and again, shaking, torch, flashing screen - until touched. -->
      <div class="tc-alarm" role="alertdialog" aria-live="assertive" (click)="stopAlarm()" (keydown)="stopAlarm()" tabindex="0">
        <div class="tc-alarm-box">
          <div class="tc-alarm-bell" aria-hidden="true">🔔</div>
          <h2>MTEJA ANAKUHITAJI!</h2>
          @for (l of alarm(); track $index) { <p>{{ l }}</p> }
          <button type="button" (click)="stopAlarm(); $event.stopPropagation()">GUSA KUZIMA</button>
        </div>
      </div>
    }
    @if (calls().length || orders().length) {
      <aside class="tc" role="status" aria-live="polite">
        @for (o of orders(); track o.uid) {
          <div class="tc-item order">
            <span class="tc-ico" aria-hidden="true">🛎️</span>
            <div class="tc-text">
              <strong>{{ o.tableName }} imeagiza · Tsh {{ o.total | number: '1.0-0' }}@if (o.billUid && o.staffName) { · ya {{ o.staffName }} }</strong>
              <span>@for (l of o.lines; track $index) { {{ l.qty }}× {{ l.name }}@if (l.serving) { ({{ l.serving === 'COLD' ? 'Baridi' : 'Moto' }})}@if (!$last) {, } } · {{ ago(o.placedAt) }}</span>
              @if (o.note) { <em>"{{ o.note }}"</em> }
              @if (taking() === o.uid) {
                <div class="tc-pick">
                  <select [(ngModel)]="waiterUid">
                    <option value="">Chagua mhudumu…</option>
                    @for (w of waiters(); track w.uid) { <option [value]="w.uid">{{ w.name }}</option> }
                  </select>
                  <button type="button" [disabled]="!waiterUid || busy()" (click)="accept(o)">Peleka</button>
                </div>
              }
              @if (rejecting() === o.uid) {
                <div class="tc-pick">
                  <input type="text" maxlength="200" [(ngModel)]="reason" placeholder="Sababu (mteja ataiona)" />
                  <button type="button" [disabled]="!reason.trim() || busy()" (click)="reject(o)">Kataa</button>
                </div>
              }
              @if (msg()[o.uid]) { <small class="tc-err">{{ msg()[o.uid] }}</small> }
            </div>
            <div class="tc-btns">
              <button type="button" (click)="startTake(o)">Pokea</button>
              <button type="button" class="ghost" (click)="startReject(o)">Kataa</button>
            </div>
          </div>
        }
        @for (c of calls(); track c.uid) {
          <div class="tc-item" [class.bill]="c.kind === 'BILL'" [class.paid]="c.kind === 'PAID' || c.kind === 'ASANTE'" [class.win]="c.kind === 'WIN'">
            <span class="tc-ico" aria-hidden="true">{{ c.kind === 'BILL' ? '🧾' : c.kind === 'PAID' ? '💳' : c.kind === 'ASANTE' ? '🙏' : c.kind === 'ORDER' ? '🛎️' : c.kind === 'WIN' ? '🏆' : '🙋' }}</span>
            <div class="tc-text">
              <strong>{{ c.tableName }}</strong>
              <!-- ORDER: from the bill's own QR, already sent to the counter / kitchen - the waiter takes it over. -->
              <span>{{ c.kind === 'BILL' ? 'inaomba bill' + (c.note ? ': ' + c.note : '') : c.kind === 'PAID' ? 'imelipa: ' + (c.note || '') : c.kind === 'ASANTE' ? 'imetuma ' + (c.note || 'asante') : c.kind === 'ORDER' ? 'imeagiza (imeenda counter/jikoni): ' + (c.note || '') : c.kind === 'WIN' ? (c.note || 'mshindi wa Chemsha Bongo') : c.staffName ? 'inamwita ' + c.staffName : 'inaita mhudumu' }} · {{ ago(c.calledAt) }}</span>
            </div>
            @if (c.kind === 'ASANTE' && canPay) {
              <!-- Asante (owner, 2026-12-15): check the ref on the bar's phone; confirmed, the bar owes it to the waiter. -->
              <div class="tc-acts">
                <button type="button" [disabled]="busy()" (click)="confirmAsante(c)">Thibitisha</button>
                <button type="button" class="ghost" (click)="startRejectPaid(c)">Kataa</button>
              </div>
            } @else if (c.kind === 'PAID' && canPay) {
              <!-- Lipa kwa simu (owner, 2026-11-11): check the ref on the bar's phone, then pay the bill or say why not. -->
              <div class="tc-acts">
                @if (c.billUid) {
                  <button type="button" (click)="confirmPaid(c)">Thibitisha</button>
                } @else {
                  <button type="button" (click)="done(c)">Nimehakiki</button>
                }
                <button type="button" class="ghost" (click)="startRejectPaid(c)">Kataa</button>
              </div>
            } @else {
              <button type="button" (click)="done(c)">{{ c.kind === 'PAID' ? 'Nimehakiki' : c.kind === 'ORDER' ? 'Sawa' : c.kind === 'WIN' ? 'Nimemwita' : 'Nimeenda' }}</button>
            }
          </div>
          @if (rejectingPaid() === c.uid) {
            <div class="tc-reject">
              <input type="text" maxlength="200" [(ngModel)]="paidReason" placeholder="Sababu (mteja ataiona) - mf. hela haijaingia" />
              <button type="button" [disabled]="!paidReason.trim() || busy()" (click)="rejectPaid(c)">Kataa</button>
            </div>
          }
        }
      </aside>
    }
  `,
  styles: [`
    .tc { position: fixed; right: 16px; bottom: 16px; z-index: 1200; display: flex; flex-direction: column; gap: 8px; width: min(380px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow-y: auto; }
    .tc-item { display: flex; align-items: center; gap: 10px; padding: 12px 12px 12px 14px; border-radius: 14px; background: #f5a524; color: #1a1206; box-shadow: 0 10px 30px rgba(0,0,0,.35); animation: tc-in .25s ease-out; }
    .tc-item.bill { background: #2b2118; color: #f6ecdc; border: 2px solid #f5a524; }
    .tc-item.paid { background: #1e5d32; color: #fff; }
    .tc-item.win { background: #6a1b9a; color: #fff; border: 2px solid #f5a524; }
    .tc-item.win button { background: #f5a524; color: #1a1206; }
    .tc-item.order { align-items: flex-start; background: #fff8ea; color: #1a1206; border: 2px solid #f5a524; }
    .tc-ico { font-size: 22px; }
    .tc-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .tc-text strong { font-size: 15px; }
    .tc-text span, .tc-text em { font-size: 13px; opacity: .85; text-transform: none; }
    .tc-item button { flex: none; height: 36px; padding: 0 14px; border: 0; border-radius: 999px; background: #1a1206; color: #f6ecdc; font: inherit; font-weight: 700; cursor: pointer; }
    .tc-item.bill button { background: #f5a524; color: #1a1206; }
    .tc-item.paid button { background: #fff; color: #1e5d32; }
    .tc-item button.ghost { background: transparent; color: #c0392b; border: 1px solid #c0392b; }
    .tc-acts { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
    .tc-item button:disabled { opacity: .5; }
    .tc-btns { display: flex; flex-direction: column; gap: 6px; }
    .tc-pick { display: flex; gap: 6px; margin-top: 6px; }
    .tc-pick select, .tc-pick input { flex: 1; min-width: 0; height: 36px; padding: 0 8px; border: 1px solid #d8cdb9; border-radius: 8px; font: inherit; font-size: 14px; }
    .tc-err { color: #c0392b; font-weight: 700; }
    .tc-alarm { position: fixed; inset: 0; z-index: 5000; display: flex; align-items: center; justify-content: center; padding: 20px; cursor: pointer; animation: tc-flash .5s steps(1) infinite; }
    .tc-alarm-box { max-width: 560px; width: 100%; text-align: center; color: #fff; }
    .tc-alarm-bell { font-size: 84px; animation: tc-shake .4s ease-in-out infinite; }
    .tc-alarm h2 { margin: 8px 0 14px; font-size: clamp(30px, 7vw, 52px); font-weight: 900; letter-spacing: .02em; }
    .tc-alarm p { margin: 6px 0; font-size: clamp(17px, 4vw, 24px); font-weight: 700; text-transform: none; }
    .tc-alarm button { margin-top: 22px; height: 58px; padding: 0 34px; border: 0; border-radius: 999px; background: #fff; color: #b3261e; font: inherit; font-size: 20px; font-weight: 900; cursor: pointer; }
    @keyframes tc-flash { 0% { background: #c62828; } 50% { background: #e08a00; } }
    @keyframes tc-shake { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-18deg); } 75% { transform: rotate(18deg); } }
    @keyframes tc-in { from { transform: translateY(12px); opacity: 0; } to { transform: none; opacity: 1; } }
  `],
})
export class TableCalls {
  private readonly http = inject(HttpClient);
  /** A waiter signed in with code + PIN takes orders onto their own bill - no waiter to pick. */
  private readonly ownBill = inject(Authentication).isStaffSession();
  private readonly base = `${environment.baseApiUrl}/bar/tables`;
  readonly calls = signal<TableCall[]>([]);
  readonly orders = signal<TableOrder[]>([]);
  readonly waiters = signal<Waiter[]>([]);
  readonly taking = signal<string | null>(null);
  readonly rejecting = signal<string | null>(null);
  readonly busy = signal(false);
  readonly msg = signal<Record<string, string>>({});
  waiterUid = '';
  reason = '';
  private known = new Set<string>();
  private first = true;
  private audio: AudioContext | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.load();
    interval(10_000).pipe(takeUntilDestroyed(destroyRef)).subscribe(() => this.load());
    inject(LiveChanges).on('calls').pipe(takeUntilDestroyed(destroyRef)).subscribe(() => this.load());
    destroyRef.onDestroy(() => this.stopAlarm());
    // Browsers keep sound off until the page is touched once: unlock it on the first touch.
    const unlock = () => {
      document.removeEventListener('pointerdown', unlock);
      try {
        this.audio ??= new AudioContext();
        void this.audio.resume();
        this.sound ??= new Audio('/sounds/order_alarm.wav');
        if (!this.alarm().length) {
          this.sound.muted = true;
          this.sound.play().then(() => { this.sound!.pause(); this.sound!.muted = false; }).catch(() => { this.sound!.muted = false; });
        }
      } catch { /* */ }
    };
    if (typeof document !== 'undefined') document.addEventListener('pointerdown', unlock);
  }

  private load(): void {
    this.http.get<{ data?: TableCall[] }>(`${this.base}/calls`, { context: silent() }).subscribe({
      next: (res) => { this.calls.set(res?.data ?? []); this.ring('calls'); },
      error: () => this.ring('calls'),
    });
    this.http.get<{ data?: TableOrder[] }>(`${this.base}/orders`, { context: silent() }).subscribe({
      next: (res) => { this.orders.set(res?.data ?? []); this.ring('orders'); },
      error: () => this.ring('orders'),
    });
  }

  /**
   * Something new since the last look: a customer calling, asking for the
   * bill or adding to it (order) rings the full alarm; "Nimelipa" a chime.
   * Each list arrives on its own, so the first look waits for both.
   */
  private ring(which: 'calls' | 'orders'): void {
    this.loaded.add(which);
    const fresh: string[] = [];
    let chime = false;
    for (const c of this.calls()) {
      if (this.known.has(c.uid)) continue;
      this.known.add(c.uid);
      if (!this.first) {
        if (c.kind !== 'PAID' && c.kind !== 'ASANTE' && this.forMe(c.staffUid)) fresh.push(this.callLine(c));
        else chime = true;
      }
    }
    for (const o of this.orders()) {
      if (this.known.has(o.uid)) continue;
      this.known.add(o.uid);
      if (!this.first) fresh.push(`${o.tableName} imeagiza: ${o.lines.map((l) => `${l.qty}× ${l.name}`).join(', ')}`);
    }
    if (fresh.length) this.startAlarm(fresh);
    else if (chime) this.chime();
    if (this.loaded.size === 2) this.first = false;
  }

  private readonly loaded = new Set<string>();
  private readonly staffUid = inject(Authentication).getStaffUid();

  /** A waiter signed in with code + PIN: only their own (or anyone's) calls ring. */
  private forMe(whose?: string | null): boolean {
    return !this.ownBill || !this.staffUid || !whose || whose === this.staffUid;
  }

  private callLine(c: TableCall): string {
    if (c.kind === 'ORDER') return `${c.tableName} imeagiza: ${c.note || ''}`;
    if (c.kind === 'WIN') return `🏆 ${c.tableName}: ${c.note || 'mshindi wa Chemsha Bongo'}`;
    if (c.kind === 'BILL') return `${c.tableName} inaomba bill${c.note ? ': ' + c.note : ''}`;
    return c.staffName ? `${c.tableName} inamwita ${c.staffName}` : `${c.tableName} inaita mhudumu`;
  }

  // ----------------------------------------------------------- the alarm

  readonly alarm = signal<string[]>([]);
  private alarmTimers: ReturnType<typeof setInterval>[] = [];
  private alarmStop: ReturnType<typeof setTimeout> | null = null;
  private sound: HTMLAudioElement | null = null;
  private torchTrack: MediaStreamTrack | null = null;
  private torchOn = false;
  private oldTitle = '';

  /** Sound on repeat, vibration, torch blinking (phones), flashing screen - till touched, at most 3 minutes. */
  private startAlarm(lines: string[]): void {
    const already = this.alarm().length > 0;
    this.alarm.set([...this.alarm(), ...lines].slice(-6));
    if (already) return;
    // The waiter's own choices (Mipangilio, owner 2026-12-09); the screen always flashes.
    const prefs = loadAlarmPrefs();
    if (prefs.sound) this.playSound();
    if (prefs.vibrate) {
      this.vibrate();
      this.alarmTimers.push(setInterval(() => this.vibrate(), 3000));
    }
    this.oldTitle = document.title;
    let t = false;
    this.alarmTimers.push(setInterval(() => { t = !t; document.title = t ? '🔔 MTEJA ANAKUHITAJI!' : this.oldTitle; }, 900));
    if (prefs.torch) void this.startTorch();
    this.alarmStop = setTimeout(() => this.stopAlarm(), 180_000);
  }

  stopAlarm(): void {
    if (!this.alarm().length) return;
    this.alarm.set([]);
    this.alarmTimers.forEach((t) => clearInterval(t));
    this.alarmTimers = [];
    if (this.alarmStop) clearTimeout(this.alarmStop);
    this.alarmStop = null;
    try { navigator.vibrate?.(0); } catch { /* */ }
    if (this.sound) { this.sound.pause(); this.sound.currentTime = 0; }
    if (this.oldTitle) document.title = this.oldTitle;
    this.stopTorch();
  }

  private playSound(): void {
    try {
      this.sound ??= new Audio('/sounds/order_alarm.wav');
      this.sound.loop = true;
      this.sound.volume = 1;
      this.sound.currentTime = 0;
      // The browser may refuse sound before the first touch on the page: then the beeps.
      this.sound.play().catch(() => this.alarmTimers.push(setInterval(() => this.chime(), 1200)));
    } catch {
      this.alarmTimers.push(setInterval(() => this.chime(), 1200));
    }
  }

  private vibrate(): void {
    try { navigator.vibrate?.([900, 200, 900, 200, 900]); } catch { /* no vibration here */ }
  }

  /** The back camera's light, on phones and tablets (Chrome on Android): blinks fast. */
  private async startTorch(): Promise<void> {
    if (!matchMedia('(pointer: coarse)').matches || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      const track = stream.getVideoTracks()[0];
      if (!this.alarm().length) { stream.getTracks().forEach((x) => x.stop()); return; }
      const caps = (track.getCapabilities?.() ?? {}) as { torch?: boolean };
      if (!caps.torch) { stream.getTracks().forEach((x) => x.stop()); return; }
      this.torchTrack = track;
      this.alarmTimers.push(setInterval(() => {
        this.torchOn = !this.torchOn;
        track.applyConstraints({ advanced: [{ torch: this.torchOn } as MediaTrackConstraintSet] }).catch(() => {});
      }, 250));
    } catch { /* no camera or not allowed: the screen flashes instead */ }
  }

  private stopTorch(): void {
    const track = this.torchTrack;
    this.torchTrack = null;
    this.torchOn = false;
    if (!track) return;
    track.applyConstraints({ advanced: [{ torch: false } as MediaTrackConstraintSet] }).catch(() => {}).finally(() => track.stop());
  }

  private router = inject(Router);
  /** Who may take the money: the "Nimelipa" buttons (others just see it). */
  readonly canPay = inject(Authentication).hasPermission('SAVE_SALES');
  readonly rejectingPaid = signal<string | null>(null);
  paidReason = '';

  /** Opens the Pay dialog on Sales for that bill, filled from the customer's claim; paying it confirms the claim. */
  confirmPaid(c: TableCall): void {
    this.router.navigate(['/pos/barSales'], {
      queryParams: { payBill: c.billUid, claim: c.uid, method: c.payMethod || null, ref: c.payRef || null, amount: c.payAmount || null },
    });
  }

  /** A thank-you seen on the bar's phone: no bill to pay - just confirmed, and the waiter is told. */
  confirmAsante(c: TableCall): void {
    this.busy.set(true);
    this.http.post(`${this.base}/calls/${c.uid}/confirmPaid`, {}, { context: silent() }).subscribe({
      next: () => { this.busy.set(false); this.load(); },
      error: () => { this.busy.set(false); this.load(); },
    });
  }

  startRejectPaid(c: TableCall): void {
    this.rejectingPaid.set(this.rejectingPaid() === c.uid ? null : c.uid);
    this.paidReason = '';
  }

  rejectPaid(c: TableCall): void {
    this.busy.set(true);
    this.http.post<{ data?: unknown; message?: string }>(`${this.base}/calls/${c.uid}/rejectPaid`, { reason: this.paidReason.trim() }, { context: silent() })
      .subscribe({
        next: () => { this.busy.set(false); this.rejectingPaid.set(null); this.load(); },
        error: () => { this.busy.set(false); this.load(); },
      });
  }

  done(c: TableCall): void {
    this.calls.set(this.calls().filter((x) => x.uid !== c.uid));
    this.http.post(`${this.base}/calls/${c.uid}/done`, {}, { context: silent() }).subscribe({ error: () => this.load() });
  }

  startTake(o: TableOrder): void {
    this.rejecting.set(null);
    // Ordered from a bill's own QR: it goes on that bill - no waiter to choose.
    if (this.ownBill || o.billUid) {
      this.waiterUid = '';
      this.accept(o);
      return;
    }
    this.taking.set(this.taking() === o.uid ? null : o.uid);
    this.waiterUid = '';
    if (!this.waiters().length) {
      this.http.get<{ data?: Waiter[] }>(`${environment.baseApiUrl}/bar/staffSell/colleagues`, { context: silent() })
        .subscribe((res) => this.waiters.set(res?.data ?? []));
    }
  }

  startReject(o: TableOrder): void {
    this.taking.set(null);
    this.rejecting.set(this.rejecting() === o.uid ? null : o.uid);
    this.reason = '';
  }

  accept(o: TableOrder): void {
    this.busy.set(true);
    this.http.post<{ data?: unknown; message?: string }>(`${this.base}/orders/${o.uid}/accept`, { staffUid: this.waiterUid }, { context: silent() })
      .subscribe({
        next: (res) => {
          this.busy.set(false);
          if (res?.data) { this.taking.set(null); this.load(); }
          else this.msg.set({ ...this.msg(), [o.uid]: res?.message || 'Haikufanikiwa' });
        },
        error: (e) => { this.busy.set(false); this.msg.set({ ...this.msg(), [o.uid]: e?.error?.message || 'Haikufanikiwa' }); },
      });
  }

  reject(o: TableOrder): void {
    this.busy.set(true);
    this.http.post<{ data?: unknown; message?: string }>(`${this.base}/orders/${o.uid}/reject`, { reason: this.reason.trim() }, { context: silent() })
      .subscribe({
        next: (res) => {
          this.busy.set(false);
          if (res?.data) { this.rejecting.set(null); this.load(); }
          else this.msg.set({ ...this.msg(), [o.uid]: res?.message || 'Haikufanikiwa' });
        },
        error: () => this.busy.set(false),
      });
  }

  ago(at: string): string {
    const mins = Math.max(0, Math.round((Date.now() - new Date(at).getTime()) / 60000));
    return mins < 1 ? 'sasa hivi' : `dk ${mins}`;
  }

  private chime(): void {
    try {
      this.audio ??= new AudioContext();
      const ctx = this.audio;
      [0, 0.22].forEach((t, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = i ? 990 : 740;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.2);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + t);
        o.stop(ctx.currentTime + t + 0.22);
      });
    } catch { /* no sound on this device */ }
  }
}
