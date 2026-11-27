import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import * as QRCode from 'qrcode';
import { environment } from '../../Utils/enviroments/environment';
import { AlertService } from '../../Utils/services/alert';

interface Settings { hasKey: boolean; keyEnd: string; leagues: string[]; message: string | null; showOffers: boolean; showFootball: boolean; tvToken: string; }
interface League { id: number; name: string; country: string; type?: string; logo?: string; }

/** The usual leagues, known without asking the football service. */
const KNOWN: League[] = [
  { id: 39, name: 'Premier League', country: 'England' },
  { id: 140, name: 'La Liga', country: 'Spain' },
  { id: 135, name: 'Serie A', country: 'Italy' },
  { id: 78, name: 'Bundesliga', country: 'Germany' },
  { id: 61, name: 'Ligue 1', country: 'France' },
  { id: 2, name: 'UEFA Champions League', country: 'World' },
  { id: 3, name: 'UEFA Europa League', country: 'World' },
  { id: 848, name: 'UEFA Conference League', country: 'World' },
  { id: 6, name: 'Africa Cup of Nations', country: 'World' },
  { id: 12, name: 'CAF Champions League', country: 'Africa' },
  { id: 1, name: 'World Cup', country: 'World' },
];

/**
 * POS Setting > Burudani TV (owner, 2026-11-27): the bar's own API-Football
 * key, which leagues the TV shows, offers on or off, the running message, and
 * the TV link (+ QR) to open on the TV's browser.
 */
@Component({
  selector: 'app-burudani-setting',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <div class="bs">
      <section class="card tvcard">
        <div>
          <h3>Link ya TV</h3>
          <p class="muted">Fungua link hii kwenye browser ya Smart TV (au TV Box / kompyuta iliyounganishwa na TV). Gusa skrini mara moja ijae skrini nzima.</p>
          @if (s()) {
            <div class="link">{{ link() }}</div>
            <div class="btns">
              <button type="button" (click)="copy()">Nakili link</button>
              <a class="btn ghost" [href]="link()" target="_blank" rel="noopener">Fungua TV</a>
              <button type="button" class="ghost danger" (click)="newLink()" [disabled]="busy()">{{ confirmNew() ? 'Gusa tena: link ya zamani itaacha kufanya kazi' : 'Link mpya' }}</button>
            </div>
          }
        </div>
        @if (qr()) { <img [src]="qr()" alt="QR ya TV" class="qr" /> }
      </section>

      <section class="card">
        <h3>Vinavyoonekana kwenye TV</h3>
        <label class="tick"><input type="checkbox" [(ngModel)]="showFootball" /> Mpira (mechi live, za leo, matokeo)</label>
        <label class="tick"><input type="checkbox" [(ngModel)]="showOffers" /> Ofa zinazoendelea sasa (kutoka Madeni na Ofa)</label>
        <label class="lbl">Ujumbe unaopita chini ya TV</label>
        <textarea rows="2" maxlength="500" [(ngModel)]="message" placeholder="mfano Karibu! Leo Ijumaa: nyama choma + Castle 2 kwa Tsh 10,000"></textarea>
        <button type="button" class="save" (click)="save()" [disabled]="busy()">Hifadhi</button>
      </section>

      <section class="card">
        <h3>API ya Mpira (API-Football)</h3>
        <p class="muted">Jisajili kwenye <b>dashboard.api-football.com</b> (api-sports.io), nakili API key yako uiweke hapa. Mpango wa bure una maombi ~100 kwa siku; TV inauliza kila dakika 2 mechi zikiendelea, kila dakika 30 zisipokuwepo - TV ngapi zote zinatumia ombi lilelile.</p>
        @if (s()?.hasKey) { <p class="ok">API key imewekwa (inaishia na …{{ s()!.keyEnd }})</p> }
        <div class="row">
          <input type="password" [(ngModel)]="key" placeholder="{{ s()?.hasKey ? 'Weka key mpya kubadilisha' : 'Bandika API key hapa' }}" autocomplete="off" />
          <button type="button" (click)="saveKey()" [disabled]="busy() || !key.trim()">Weka key</button>
          @if (s()?.hasKey) { <button type="button" class="ghost danger" (click)="removeKey()" [disabled]="busy()">Ondoa</button> }
        </div>
      </section>

      <section class="card">
        <h3>Ligi zinazoonekana</h3>
        <div class="leagues">
          @for (l of shown(); track l.id) {
            <label class="tick lg"><input type="checkbox" [checked]="picked().includes('' + l.id)" (change)="toggle(l.id)" />
              {{ l.name }} <small>{{ l.country }}</small></label>
          }
        </div>
        <div class="row">
          <input type="text" [(ngModel)]="q" placeholder="Tafuta ligi au nchi, mfano Tanzania, Kenya, FA Cup" (keydown.enter)="search()" />
          <button type="button" (click)="search()" [disabled]="busy() || !s()?.hasKey">Tafuta</button>
        </div>
        @if (!s()?.hasKey) { <small class="muted">Kutafuta ligi nyingine (mf. Ligi Kuu Tanzania) kunahitaji API key.</small> }
        @if (found().length) {
          <div class="leagues found">
            @for (l of found(); track l.id) {
              <label class="tick lg"><input type="checkbox" [checked]="picked().includes('' + l.id)" (change)="toggle(l.id, l)" />
                {{ l.name }} <small>{{ l.country }}{{ l.type ? ' · ' + l.type : '' }}</small></label>
            }
          </div>
        }
        <button type="button" class="save" (click)="save()" [disabled]="busy()">Hifadhi ligi</button>
      </section>
    </div>
  `,
  styles: [`
    .bs { display: grid; gap: 16px; max-width: 980px; }
    .card { background: var(--surface, #fff); border: 1px solid #e6dccb; border-radius: 14px; padding: 18px; }
    .card h3 { margin: 0 0 8px; font-size: 18px; }
    .muted { color: #7a6a55; font-size: 13px; margin: 0 0 10px; }
    .ok { color: #1e7b3c; font-weight: 600; margin: 0 0 8px; }
    .tvcard { display: flex; gap: 18px; justify-content: space-between; align-items: center; flex-wrap: wrap; }
    .link { font-family: monospace; font-size: 15px; background: #1a1206; color: #f5a524; padding: 10px 12px; border-radius: 8px; word-break: break-all; text-transform: none; }
    .qr { width: 150px; height: 150px; border-radius: 8px; background: #fff; }
    .btns, .row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; align-items: center; }
    .row input { flex: 1; min-width: 200px; height: 40px; padding: 0 10px; border: 1px solid #d8cdb9; border-radius: 8px; font: inherit; }
    textarea { width: 100%; padding: 10px; border: 1px solid #d8cdb9; border-radius: 8px; font: inherit; }
    .lbl { display: block; margin: 10px 0 4px; font-weight: 600; font-size: 13px; }
    .tick { display: flex; gap: 8px; align-items: center; margin: 6px 0; cursor: pointer; }
    .tick small { color: #8a7559; margin-left: 4px; }
    .leagues { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 2px 14px; }
    .found { margin-top: 10px; padding-top: 10px; border-top: 1px dashed #d8cdb9; }
    button, .btn { height: 40px; padding: 0 16px; border: 0; border-radius: 999px; background: #1a1206; color: #f6ecdc; font: inherit; font-weight: 700; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; }
    .ghost { background: transparent; color: #1a1206; border: 1px solid #1a1206; }
    .ghost.danger { color: #c0392b; border-color: #c0392b; }
    .save { margin-top: 12px; background: #f5a524; color: #1a1206; }
    button:disabled { opacity: .5; cursor: default; }
  `],
})
export class BurudaniSetting {
  private readonly http = inject(HttpClient);
  private readonly alerts = inject(AlertService);
  private readonly url = `${environment.baseApiUrl}/bar/burudani`;

  readonly s = signal<Settings | null>(null);
  readonly qr = signal('');
  readonly busy = signal(false);
  readonly confirmNew = signal(false);
  readonly picked = signal<string[]>([]);
  readonly found = signal<League[]>([]);
  readonly extra = signal<League[]>([]);
  key = '';
  q = '';
  message = '';
  showOffers = true;
  showFootball = true;

  constructor() {
    this.http.get<{ data?: Settings }>(this.url).subscribe((res) => res?.data && this.take(res.data));
  }

  /** Known leagues, then picked ones found by search (so they stay on the list). */
  shown(): League[] {
    const ids = new Set(KNOWN.map((l) => l.id));
    const more = this.extra().filter((l) => !ids.has(l.id));
    const unknownPicked = this.picked().filter((id) => !ids.has(+id) && !more.some((l) => l.id === +id))
      .map((id) => ({ id: +id, name: `Ligi #${id}`, country: '' }));
    return [...KNOWN, ...more, ...unknownPicked];
  }

  link(): string {
    return `${location.origin}/tv/${this.s()?.tvToken ?? ''}`;
  }

  private take(d: Settings): void {
    this.s.set(d);
    this.picked.set(d.leagues ?? []);
    this.message = d.message ?? '';
    this.showOffers = d.showOffers;
    this.showFootball = d.showFootball;
    QRCode.toDataURL(this.link(), { margin: 1, width: 300 }).then((u) => this.qr.set(u)).catch(() => {});
  }

  toggle(id: number, l?: League): void {
    const s = '' + id;
    const now = this.picked();
    this.picked.set(now.includes(s) ? now.filter((x) => x !== s) : [...now, s]);
    if (l && !this.extra().some((x) => x.id === l.id)) this.extra.set([...this.extra(), l]);
  }

  save(): void {
    this.post({ leagues: this.picked(), message: this.message, showOffers: this.showOffers, showFootball: this.showFootball }, 'Burudani TV imehifadhiwa');
  }

  saveKey(): void {
    this.post({ footballKey: this.key.trim() }, 'API key imewekwa');
    this.key = '';
  }

  removeKey(): void {
    this.post({ footballKey: '' }, 'API key imeondolewa');
  }

  newLink(): void {
    if (!this.confirmNew()) { this.confirmNew.set(true); return; }
    this.confirmNew.set(false);
    this.busy.set(true);
    this.http.post<{ data?: Settings }>(`${this.url}/newLink`, {}).subscribe({
      next: (res) => { this.busy.set(false); if (res?.data) { this.take(res.data); this.alerts.show('success', 'Link mpya ya TV iko tayari'); } },
      error: () => this.busy.set(false),
    });
  }

  search(): void {
    const q = this.q.trim();
    if (q.length < 3) { this.alerts.show('error', 'Andika angalau herufi 3'); return; }
    this.busy.set(true);
    this.http.get<{ data?: { leagues: League[] }; message?: string }>(`${this.url}/leagues`, { params: { q } }).subscribe({
      next: (res) => {
        this.busy.set(false);
        if (res?.data) {
          this.found.set(res.data.leagues);
          if (!res.data.leagues.length) this.alerts.show('error', 'Hakuna ligi iliyopatikana');
        } else this.alerts.show('error', res?.message || 'Haikufanikiwa');
      },
      error: () => this.busy.set(false),
    });
  }

  copy(): void {
    navigator.clipboard?.writeText(this.link()).then(() => this.alerts.show('success', 'Link imenakiliwa')).catch(() => {});
  }

  private post(body: Record<string, unknown>, ok: string): void {
    this.busy.set(true);
    this.http.post<{ data?: Settings; message?: string }>(this.url, body).subscribe({
      next: (res) => {
        this.busy.set(false);
        if (res?.data) { this.take(res.data); this.alerts.show('success', ok); }
        else this.alerts.show('error', res?.message || 'Haikufanikiwa');
      },
      error: () => this.busy.set(false),
    });
  }
}
