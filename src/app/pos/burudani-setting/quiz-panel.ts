import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../Utils/enviroments/environment';
import { AlertService } from '../../Utils/services/alert';
import { silent } from '../../Utils/inteceptor/silent-request';

interface Answer { name: string; table: string; choice: number; correct: boolean; points: number; seconds: number | null; }
interface Question { uid: string; idx: number; text: string; options: string[]; correct: number; counts: number[]; answers: Answer[]; winners?: string[]; }
interface Leader { name: string; table: string; points: number; right: number; }
interface Game {
  uid: string; title: string; prize: string | null; status: 'READY' | 'LIVE' | 'ENDED'; seconds: number; total: number; index: number;
  category: string; difficulty: string | null; endsInMs: number; winnerName: string | null; winnerTable: string | null; prizeGiven: boolean;
  questions?: Question[]; players?: number; leaders?: Leader[]; note?: string;
}

/** A, B, C ... O - up to 15 answers. */
const LETTERS = 'ABCDEFGHIJKLMNO'.split('');

/**
 * Burudani > Chemsha Bongo (owner, 2026-11-28): make a game - questions from
 * Open Trivia DB (free) in Kiswahili or English, or the owner's own - with
 * 2 to 15 answers each and the seconds each question stays; fix or add
 * questions before the start; then start, move question by question and watch
 * the answers. The system names the winner; the owner gives the prize.
 */
@Component({
  selector: 'app-quiz-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <section class="qp">
      <h2>Chemsha Bongo</h2>
      <p class="muted">Wateja wanajibu kupitia QR ya bill au meza yao - kitufe <b>Burudani</b>. TV inaonyesha swali, muda na wanaoongoza.</p>

      @if (game(); as g) {
        <div class="game">
          <div class="ghead">
            <div>
              <h3>{{ g.title }} <span class="st" [class]="g.status">{{ label(g.status) }}</span></h3>
              <small>{{ g.category }} · maswali {{ g.total }} · kila swali {{ timeText(g.seconds) }} · wachezaji {{ g.players ?? 0 }}@if (g.prize) { · Zawadi: {{ g.prize }} }</small>
            </div>
            <button type="button" class="ghost" (click)="close()">Rudi</button>
          </div>

          @if (g.status === 'READY') {
            <button type="button" class="big" (click)="act('start')" [disabled]="busy() || !g.total">Anza mchezo</button>
            <p class="muted">Kabla ya kuanza unaweza kuhariri swali lolote (mf. tafsiri) au kuongeza maswali yako.</p>
            <div class="qlist">
              @for (q of g.questions ?? []; track q.uid) {
                <div class="qrow">
                  <div class="qrow-text"><b>{{ q.idx + 1 }}.</b> {{ q.text }}
                    <small>{{ q.options.length }} majibu · sahihi: {{ letters[q.correct] }}. {{ q.options[q.correct] }}</small></div>
                  <div class="qrow-btns">
                    <button type="button" class="ghost sm" (click)="edit(q)">Hariri</button>
                    <button type="button" class="ghost danger sm" (click)="removeQ(q)" [disabled]="busy()">Futa</button>
                  </div>
                </div>
              }
            </div>
            <div class="qform">
              <h4>{{ editing() ? 'Hariri swali' : 'Ongeza swali lako' }}</h4>
              <label class="lbl">Swali<textarea rows="2" maxlength="1000" [(ngModel)]="qText" placeholder="mf. Mlima mrefu kuliko yote Afrika ni upi?"></textarea></label>
              <label class="lbl">Majibu ya kuchagua (2 hadi 15) - gusa duara la jibu sahihi</label>
              @for (o of qOpts; track $index; let i = $index) {
                <div class="optrow">
                  <input type="radio" name="qcorrect" [checked]="qCorrect === i" (change)="qCorrect = i" [attr.aria-label]="'Jibu sahihi ' + letters[i]" />
                  <b>{{ letters[i] }}</b>
                  <input type="text" maxlength="200" [ngModel]="qOpts[i]" (ngModelChange)="qOpts[i] = $event" [placeholder]="'Jibu ' + letters[i]" />
                  @if (qOpts.length > 2) { <button type="button" class="ghost danger sm" (click)="dropOpt(i)">✕</button> }
                </div>
              }
              <div class="btns">
                @if (qOpts.length < 15) { <button type="button" class="ghost" (click)="addOpt()">+ Jibu jingine</button> }
                <button type="button" class="big" (click)="saveQ()" [disabled]="busy()">{{ editing() ? 'Hifadhi swali' : 'Ongeza swali' }}</button>
                @if (editing()) { <button type="button" class="ghost" (click)="resetForm()">Acha</button> }
              </div>
            </div>
          }

          @if (g.status === 'LIVE' && cur(); as q) {
            <div class="qcard">
              <div class="qtop"><b>Swali {{ q.idx + 1 }} / {{ g.total }}</b><span class="timer" [class.out]="left() <= 0">{{ left() > 0 ? clock(left()) : 'Muda umekwisha' }}</span></div>
              <h4>{{ q.text }}</h4>
              <div class="opts" [class.many]="q.options.length > 6">
                @for (o of q.options; track $index) {
                  <div class="opt" [class.right]="$index === q.correct"><span>{{ letters[$index] }}. {{ o }}</span><b>{{ q.counts[$index] }}</b></div>
                }
              </div>
              @if (left() <= 0) {
                <div class="gotit">
                  <b>Waliopata swali hili ({{ q.winners?.length ?? 0 }}):</b>
                  {{ q.winners?.length ? q.winners!.join(', ') : 'Hakuna aliyepata' }}
                </div>
              }
              <div class="btns">
                <button type="button" class="big" (click)="act('next')" [disabled]="busy()">{{ q.idx + 1 >= g.total ? 'Maliza na tangaza mshindi' : 'Swali linalofuata' }}</button>
                <button type="button" class="ghost danger" (click)="act('end')" [disabled]="busy()">Maliza sasa</button>
              </div>
              <h5>Majibu ({{ q.answers.length }})</h5>
              @if (!q.answers.length) { <p class="muted">Bado hakuna aliyejibu.</p> }
              <div class="answers">
                @for (a of q.answers; track $index) {
                  <div class="ans" [class.ok]="a.correct"><span>{{ a.correct ? '✓' : '✗' }} {{ a.name }}</span><small>{{ a.table }} · {{ letters[a.choice] }} · {{ a.seconds }}s · {{ a.points }} pt</small></div>
                }
              </div>
            </div>
          }

          @if (g.status === 'ENDED') {
            <div class="winner">
              @if (g.winnerName) {
                <h3>Mshindi: {{ g.winnerName }}</h3>
                <p>{{ g.winnerTable }}@if (g.prize) { · mpe zawadi: <b>{{ g.prize }}</b> }</p>
                <p class="muted">Mshindi ametangazwa kwenye arifa za meza (POS, Mauzo ya Wahudumu, Oda) kwa kengele, na mhudumu wa bill yake amepigiwa.</p>
                @if (!g.prizeGiven) { <button type="button" class="big" (click)="act('prizeGiven')" [disabled]="busy()">Zawadi imetolewa</button> }
                @else { <p class="given">✓ Zawadi imetolewa</p> }
              } @else {
                <h3>Mchezo umeisha</h3><p>Hakuna aliyepata alama.</p>
              }
            </div>
          }

          @if (g.leaders?.length) {
            <h5>Wanaoongoza</h5>
            <div class="board">
              @for (l of g.leaders; track $index) {
                <div class="lrow"><b>{{ $index + 1 }}</b><span>{{ l.name }} <small>{{ l.table }}</small></span><span>{{ l.right }} sahihi</span><b>{{ l.points }} pt</b></div>
              }
            </div>
          }

          @if (g.status !== 'READY') {
            <details>
              <summary>Maswali yote na majibu sahihi</summary>
              @for (q of g.questions ?? []; track q.uid) {
                <p class="rev"><b>{{ q.idx + 1 }}.</b> {{ q.text }} → <b>{{ q.options[q.correct] }}</b> ({{ q.answers.length }} walijibu)@if (q.winners?.length) { · walipata: {{ q.winners!.join(', ') }} }</p>
              }
            </details>
          }
        </div>
      } @else {
        <div class="form">
          <h3>Mchezo mpya</h3>
          <div class="src">
            <label class="pill" [class.on]="source === 'API'"><input type="radio" name="src" [checked]="source === 'API'" (change)="source = 'API'" /> Maswali ya mtandaoni (Open Trivia DB, bure)</label>
            <label class="pill" [class.on]="source === 'MINE'"><input type="radio" name="src" [checked]="source === 'MINE'" (change)="source = 'MINE'" /> Maswali yangu (naandika mwenyewe)</label>
          </div>
          <div class="grid">
            <label>Jina la mchezo<input [(ngModel)]="title" maxlength="80" placeholder="mf. Chemsha Bongo ya Ijumaa" /></label>
            <label>Zawadi (unaitoa wewe)<input [(ngModel)]="prize" maxlength="120" placeholder="mf. Bia 1 bure" /></label>
            <label>Muda wa kila swali
              <span style="display:flex;gap:6px">
                <input type="number" [min]="unit === 'M' ? 1 : 5" [max]="unit === 'M' ? 60 : 3600" [(ngModel)]="timeValue" style="flex:1" />
                <select [(ngModel)]="unit" (ngModelChange)="timeValue = $event === 'M' ? 1 : 30" style="width:auto">
                  <option value="S">Sekunde</option><option value="M">Dakika</option>
                </select>
              </span>
              <small>Swali linakaa kwa muda huu, kisha jibu sahihi linaonyeshwa ({{ unit === 'M' ? 'dakika 1 hadi 60' : 'sekunde 5 hadi 3600' }})</small>
            </label>
            @if (source === 'API') {
              <label>Lugha ya maswali
                <select [(ngModel)]="lang"><option value="sw">Kiswahili (yanatafsiriwa)</option><option value="en">Kiingereza</option></select>
              </label>
              <label>Majibu ya kuchagua kwa kila swali
                <input type="number" min="2" max="15" [(ngModel)]="options" />
                <small>2 hadi 15 - mengi zaidi = ugumu zaidi</small>
              </label>
              <label>Idadi ya maswali
                <input type="number" min="3" max="20" [(ngModel)]="amount" />
                <small>3 hadi 20</small>
              </label>
              <label>Kundi
                <select [(ngModel)]="category">
                  <option value="">Mchanganyiko</option>
                  @for (c of categories(); track c.id) { <option [value]="c.id">{{ c.name }}</option> }
                </select>
              </label>
              <label>Ugumu
                <select [(ngModel)]="difficulty">
                  <option value="">Yoyote</option><option value="easy">Rahisi</option><option value="medium">Wastani</option><option value="hard">Ngumu</option>
                </select>
              </label>
            }
          </div>
          @if (source === 'MINE') { <p class="muted">Mchezo utaundwa bila maswali; kisha utaandika maswali yako, kila moja na majibu 2 hadi 15.</p> }
          <button type="button" class="big" (click)="create()" [disabled]="busy()">{{ busy() ? (source === 'API' ? 'Inachukua na kutafsiri maswali…' : 'Inaunda…') : 'Tengeneza mchezo' }}</button>
        </div>

        @if (games().length) {
          <h3 class="sub">Michezo ya karibuni</h3>
          <div class="list">
            @for (x of games(); track x.uid) {
              <button type="button" class="gitem" (click)="open(x.uid)">
                <span><b>{{ x.title }}</b> <small>{{ x.category }} · maswali {{ x.total }}</small></span>
                <span class="st" [class]="x.status">{{ label(x.status) }}</span>
                @if (x.winnerName) { <small>Mshindi: {{ x.winnerName }}</small> }
              </button>
            }
          </div>
        }
      }
    </section>
  `,
  styles: [`
    .qp { background: var(--surface, #fff); border: 1px solid #e6dccb; border-radius: 14px; padding: 18px; max-width: 980px; margin-bottom: 16px; }
    h2 { margin: 0 0 4px; font-size: 24px; }
    h3 { margin: 0 0 6px; font-size: 19px; }
    h4 { margin: 8px 0 10px; font-size: 17px; text-transform: none; }
    h5 { margin: 14px 0 6px; font-size: 16px; }
    .sub { margin-top: 18px; }
    .muted { color: #7a6a55; font-size: 13px; margin: 6px 0 12px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; margin-bottom: 12px; }
    label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; font-weight: 600; }
    label small { font-weight: 400; color: #7a6a55; font-size: 11px; }
    input, select, textarea { height: 40px; padding: 0 10px; border: 1px solid #d8cdb9; border-radius: 8px; font: inherit; font-weight: 400; text-transform: none; }
    textarea { height: auto; padding: 8px 10px; }
    .src { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
    .pill { flex-direction: row; align-items: center; gap: 6px; padding: 8px 12px; border: 1px solid #d8cdb9; border-radius: 999px; cursor: pointer; }
    .pill.on { border-color: #f5a524; background: #fff6e3; }
    .pill input { height: auto; }
    button { height: 40px; padding: 0 16px; border: 0; border-radius: 999px; background: #1a1206; color: #f6ecdc; font: inherit; font-weight: 700; cursor: pointer; }
    button.big { background: #f5a524; color: #1a1206; height: 46px; padding: 0 22px; }
    button.sm { height: 30px; padding: 0 10px; font-size: 12px; }
    .ghost { background: transparent; color: #1a1206; border: 1px solid #1a1206; }
    .ghost.danger { color: #c0392b; border-color: #c0392b; }
    button:disabled { opacity: .5; }
    .list { display: grid; gap: 8px; }
    .gitem { height: auto; padding: 10px 14px; border-radius: 10px; background: #faf6ef; color: #1a1206; border: 1px solid #e6dccb; display: flex; gap: 10px; align-items: center; justify-content: space-between; text-align: left; font-weight: 400; flex-wrap: wrap; }
    .gitem small { color: #7a6a55; }
    .st { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: #eee; vertical-align: middle; }
    .st.LIVE { background: #e53935; color: #fff; }
    .st.READY { background: #f5a524; color: #1a1206; }
    .st.ENDED { background: #1e7b3c; color: #fff; }
    .ghead { display: flex; justify-content: space-between; gap: 10px; align-items: flex-start; margin-bottom: 12px; }
    .ghead small { color: #7a6a55; }
    .qlist { display: grid; gap: 6px; margin: 6px 0 14px; }
    .qrow { display: flex; gap: 10px; justify-content: space-between; align-items: flex-start; padding: 8px 10px; border-radius: 8px; background: #faf6ef; border: 1px solid #e6dccb; font-size: 14px; text-transform: none; }
    .qrow-text small { display: block; color: #7a6a55; font-size: 12px; margin-top: 2px; }
    .qrow-btns { display: flex; gap: 6px; flex: none; }
    .qform { border: 1px dashed #d8cdb9; border-radius: 12px; padding: 12px; }
    .lbl { margin-bottom: 8px; }
    .optrow { display: grid; grid-template-columns: 22px 18px 1fr auto; gap: 8px; align-items: center; margin-bottom: 6px; }
    .optrow input[type=radio] { height: 18px; }
    .qcard { border: 2px solid #f5a524; border-radius: 12px; padding: 14px; }
    .qtop { display: flex; justify-content: space-between; font-size: 14px; }
    .timer { font-weight: 800; color: #b5710b; }
    .timer.out { color: #c0392b; }
    .opts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .opts.many { grid-template-columns: 1fr 1fr 1fr; }
    .opt { display: flex; justify-content: space-between; gap: 8px; padding: 10px 12px; border-radius: 8px; background: #faf6ef; border: 1px solid #e6dccb; font-size: 14px; text-transform: none; }
    .opt.right { background: #e6f4ea; border-color: #1e7b3c; }
    .btns { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
    .gotit { margin-top: 12px; padding: 10px 12px; border-radius: 8px; background: #e6f4ea; border: 1px solid #1e7b3c; font-size: 14px; text-transform: none; }
    .answers, .board { display: grid; gap: 4px; }
    .ans { display: flex; justify-content: space-between; gap: 8px; padding: 6px 10px; border-radius: 6px; background: #fdecea; font-size: 13px; }
    .ans.ok { background: #e6f4ea; }
    .ans small { color: #6b5a44; }
    .lrow { display: grid; grid-template-columns: 30px 1fr auto 70px; gap: 8px; padding: 7px 10px; border-radius: 6px; background: #faf6ef; font-size: 14px; align-items: center; }
    .lrow small { color: #7a6a55; }
    .winner { text-align: center; padding: 16px; border-radius: 12px; background: #fff6e3; border: 2px solid #f5a524; }
    .winner h3 { font-size: 22px; }
    .given { color: #1e7b3c; font-weight: 700; }
    details { margin-top: 14px; font-size: 13px; }
    .rev { text-transform: none; margin: 6px 0; }
  `],
})
export class QuizPanel {
  private readonly http = inject(HttpClient);
  private readonly alerts = inject(AlertService);
  private readonly url = `${environment.baseApiUrl}/bar/burudani/quiz`;
  readonly letters = LETTERS;

  readonly games = signal<Game[]>([]);
  readonly game = signal<Game | null>(null);
  readonly categories = signal<{ id: number; name: string }[]>([]);
  readonly busy = signal(false);
  readonly left = signal(0);
  readonly editing = signal<string | null>(null);
  source: 'API' | 'MINE' = 'API';
  title = '';
  prize = '';
  category = '';
  difficulty = '';
  lang = 'sw';
  amount = 10;
  options = 4;
  seconds = 30;
  /** Typed in sekunde or dakika (owner, 2026-12-03: up to an hour). */
  unit: 'S' | 'M' = 'S';
  timeValue = 30;
  /** 45 -> sekunde 45, 300 -> dakika 5. */
  timeText(s: number): string {
    if (s < 60) return 'sekunde ' + s;
    const m = Math.floor(s / 60), r = s % 60;
    return r ? `dakika ${m} sekunde ${r}` : 'dakika ' + m;
  }
  /** A countdown: 45s, 4:05. */
  clock(s: number): string {
    return s < 60 ? s + 's' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  qText = '';
  qOpts: string[] = ['', '', '', ''];
  qCorrect = 0;
  private deadline = 0;

  constructor() {
    this.loadList();
    this.http.get<{ data?: { categories: { id: number; name: string }[] } }>(`${this.url}/categories`)
      .subscribe((r) => this.categories.set(r?.data?.categories ?? []));
    const t1 = setInterval(() => this.left.set(Math.max(0, Math.ceil((this.deadline - Date.now()) / 1000))), 250);
    // While a game runs: the answers coming in.
    const t2 = setInterval(() => { const g = this.game(); if (g && g.status === 'LIVE') this.refresh(g.uid); }, 2000);
    inject(DestroyRef).onDestroy(() => { clearInterval(t1); clearInterval(t2); });
  }

  cur(): Question | null {
    const g = this.game();
    return g?.questions?.[g.index] ?? null;
  }

  label(s: string): string {
    return s === 'LIVE' ? 'Inaendelea' : s === 'READY' ? 'Tayari' : 'Imeisha';
  }

  private loadList(): void {
    this.http.get<{ data?: Game[] }>(this.url).subscribe((r) => {
      const list = r?.data ?? [];
      this.games.set(list);
      // A game going on opens by itself.
      const live = list.find((x) => x.status === 'LIVE');
      if (live && !this.game()) this.open(live.uid);
    });
  }

  open(uid: string): void {
    this.resetForm();
    this.http.get<{ data?: Game }>(`${this.url}/${uid}`).subscribe((r) => r?.data && this.show(r.data));
  }

  private refresh(uid: string): void {
    this.http.get<{ data?: Game }>(`${this.url}/${uid}`, { context: silent() }).subscribe((r) => r?.data && this.show(r.data));
  }

  private show(g: Game): void {
    this.game.set(g);
    this.deadline = Date.now() + (g.endsInMs ?? 0);
    this.left.set(Math.max(0, Math.ceil((g.endsInMs ?? 0) / 1000)));
  }

  close(): void {
    this.game.set(null);
    this.loadList();
  }

  create(): void {
    this.busy.set(true);
    this.http.post<{ data?: Game; message?: string }>(this.url, {
      source: this.source, title: this.title, prize: this.prize, seconds: (this.seconds = this.unit === 'M' ? Number(this.timeValue) * 60 : Number(this.timeValue)),
      lang: this.lang, options: this.options, amount: this.amount,
      category: this.category || null, difficulty: this.difficulty || null,
    }).subscribe({
      next: (r) => {
        this.busy.set(false);
        if (r?.data) {
          this.show(r.data);
          this.resetForm();
          if (r.data.note) this.alerts.show('warning', r.data.note);
          else this.alerts.show('success', this.source === 'MINE' ? 'Mchezo umeundwa - sasa ongeza maswali yako' : 'Mchezo uko tayari - angalia maswali, kisha Anza mchezo');
        } else this.alerts.show('error', r?.message || 'Haikufanikiwa');
      },
      error: () => this.busy.set(false),
    });
  }

  act(what: 'start' | 'next' | 'end' | 'prizeGiven'): void {
    const g = this.game();
    if (!g) return;
    this.busy.set(true);
    this.http.post<{ data?: Game; message?: string }>(`${this.url}/${g.uid}/${what}`, {}).subscribe({
      next: (r) => {
        this.busy.set(false);
        if (r?.data) this.show(r.data);
        else this.alerts.show('error', r?.message || 'Haikufanikiwa');
      },
      error: () => this.busy.set(false),
    });
  }

  // ------------------------------------------------- the owner's questions

  edit(q: Question): void {
    this.editing.set(q.uid);
    this.qText = q.text;
    this.qOpts = [...q.options];
    this.qCorrect = q.correct;
  }

  resetForm(): void {
    this.editing.set(null);
    this.qText = '';
    this.qOpts = ['', '', '', ''];
    this.qCorrect = 0;
  }

  addOpt(): void {
    if (this.qOpts.length < 15) this.qOpts = [...this.qOpts, ''];
  }

  dropOpt(i: number): void {
    this.qOpts = this.qOpts.filter((_, k) => k !== i);
    if (this.qCorrect === i) this.qCorrect = 0;
    else if (this.qCorrect > i) this.qCorrect--;
  }

  saveQ(): void {
    const g = this.game();
    if (!g) return;
    const opts = this.qOpts.map((o) => o.trim());
    if (!this.qText.trim()) { this.alerts.show('error', 'Andika swali'); return; }
    if (opts.some((o) => !o)) { this.alerts.show('error', 'Jaza kila jibu au ondoa lililo tupu'); return; }
    const path = this.editing() ? `${this.url}/${g.uid}/questions/${this.editing()}` : `${this.url}/${g.uid}/questions`;
    this.busy.set(true);
    this.http.post<{ data?: Game; message?: string }>(path, { text: this.qText.trim(), options: opts, correct: this.qCorrect }).subscribe({
      next: (r) => {
        this.busy.set(false);
        if (r?.data) { this.show(r.data); this.alerts.show('success', this.editing() ? 'Swali limehifadhiwa' : 'Swali limeongezwa'); this.resetForm(); }
        else this.alerts.show('error', r?.message || 'Haikufanikiwa');
      },
      error: () => this.busy.set(false),
    });
  }

  removeQ(q: Question): void {
    const g = this.game();
    if (!g) return;
    this.busy.set(true);
    this.http.delete<{ data?: Game; message?: string }>(`${this.url}/${g.uid}/questions/${q.uid}`).subscribe({
      next: (r) => { this.busy.set(false); if (r?.data) this.show(r.data); else this.alerts.show('error', r?.message || 'Haikufanikiwa'); },
      error: () => this.busy.set(false),
    });
  }
}
