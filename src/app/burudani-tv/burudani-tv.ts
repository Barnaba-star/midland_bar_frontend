import { ChangeDetectionStrategy, Component, DestroyRef, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../Utils/enviroments/environment';

interface Game {
  id: number; kickoff: string; status: string; state: 'LIVE' | 'DONE' | 'NEXT' | 'OFF'; minute: number | null;
  leagueId: number; league: string; country: string; leagueLogo: string;
  home: string; homeLogo: string; away: string; awayLogo: string; homeGoals: number | null; awayGoals: number | null;
}
interface Offer { name: string; deal: string; item: string; until: string | null; }
interface Quiz {
  game: { title: string; prize?: string | null; status: string; total: number; index: number; winnerName?: string | null; winnerTable?: string | null } | null;
  question?: { text: string; options: string[]; endsInMs: number; open: boolean; correct?: number | null; answered: number; category?: string };
  leaders?: { name: string; table: string; points: number; right: number }[];
}
interface Screen {
  branchName?: string; message?: string | null; quiz?: Quiz;
  football: { enabled: boolean; error?: string | null; games?: Game[] };
  offers: Offer[];
}

const PAGE = 6;

/**
 * Burudani TV (owner, 2026-11-27): the bar's TV opens /tv/<token> - no login.
 * Live football with the score and minute, today's games and results (from the
 * bar's own API-Football key), the offers running now and a message along the
 * bottom. Asks again every 30 s; long lists turn pages by themselves.
 */
@Component({
  selector: 'app-burudani-tv',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tv" (click)="goFull()">
      <header>
        <img src="/assets/images/baronix-b-dark.png" alt="" class="logo" />
        <div class="brand">
          <span class="b1">BURUDANI</span>
          <span class="b2">{{ data()?.branchName || 'BARONIX' }}</span>
        </div>
        <div class="clock">
          <span class="time">{{ clock() }}</span>
          <span class="date">{{ today() }}</span>
        </div>
      </header>

      @if (missing()) {
        <div class="center"><h1>TV HII HAIJAUNGANISHWA</h1><p>Fungua link mpya kutoka POS Setting &gt; Burudani TV.</p></div>
      } @else {
        <main [class.solo]="!offers().length && !board().length">
          @if (quizGame(); as g) {
            <section class="quiz">
              <h2>🎮 CHEMSHA BONGO <small>{{ g.title }}</small></h2>
              @if (g.status === 'ENDED') {
                <div class="win">
                  @if (g.winnerName) {
                    <span class="w1">MSHINDI</span>
                    <span class="w2">{{ g.winnerName }}</span>
                    <span class="w3">{{ g.winnerTable }}@if (g.prize) { · ZAWADI: {{ g.prize }} }</span>
                  } @else { <span class="w2">MCHEZO UMEISHA</span> }
                </div>
              } @else if (data()!.quiz!.question; as q) {
                <div class="qmeta"><span>SWALI {{ g.index + 1 }} / {{ g.total }}</span><span class="cd" [class.out]="quizLeft() <= 0">{{ quizLeft() > 0 ? quizClock(quizLeft()) : 'MUDA UMEKWISHA' }}</span><span>WAMEJIBU {{ q.answered }}</span></div>
                <p class="qtext">{{ q.text }}</p>
                <div class="qopts" [class.many]="q.options.length > 4" [class.lots]="q.options.length > 9">
                  @for (o of q.options; track $index) {
                    <div class="qopt" [class.right]="q.correct != null && q.correct === $index" [class.dim]="q.correct != null && q.correct !== $index"><b>{{ 'ABCDEFGHIJKLMNO'[$index] }}</b>{{ o }}</div>
                  }
                </div>
                <p class="howto">SCAN QR YA BILL YAKO › BURUDANI › JIBU@if (g.prize) { · ZAWADI: {{ g.prize }} }</p>
              } @else {
                <div class="win"><span class="w2">SWALI LINAKUJA…</span></div>
              }
            </section>
          } @else {
          <section class="ball">
            @if (!data()) {
              <div class="center small"><p>Inapakia…</p></div>
            } @else if (data()!.football.enabled) {
              @if (live().length) {
                <h2><span class="dot"></span> LIVE SASA</h2>
                <div class="live-grid" [class.one]="live().length === 1">
                  @for (g of livePage(); track g.id) {
                    <div class="live">
                      <div class="row">
                        <div class="team"><img [src]="g.homeLogo" alt="" /><span>{{ g.home }}</span></div>
                        <div class="score">{{ g.homeGoals ?? 0 }}<i>-</i>{{ g.awayGoals ?? 0 }}</div>
                        <div class="team"><img [src]="g.awayLogo" alt="" /><span>{{ g.away }}</span></div>
                      </div>
                      <div class="min">{{ minute(g) }}</div>
                      <div class="lg"><img [src]="g.leagueLogo" alt="" />{{ g.league }}</div>
                    </div>
                  }
                </div>
              }
              @if (next().length) {
                <h2>MECHI ZA LEO</h2>
                <div class="list">
                  @for (g of nextPage(); track g.id) {
                    <div class="line">
                      <span class="ko">{{ hour(g.kickoff) }}</span>
                      <span class="t r">{{ g.home }} <img [src]="g.homeLogo" alt="" /></span>
                      <span class="vs">VS</span>
                      <span class="t"><img [src]="g.awayLogo" alt="" /> {{ g.away }}</span>
                      <span class="lgs">{{ g.league }}</span>
                    </div>
                  }
                </div>
              }
              @if (done().length) {
                <h2>MATOKEO</h2>
                <div class="list">
                  @for (g of donePage(); track g.id) {
                    <div class="line done">
                      <span class="ko">FT</span>
                      <span class="t r">{{ g.home }} <img [src]="g.homeLogo" alt="" /></span>
                      <span class="vs res">{{ g.homeGoals }} - {{ g.awayGoals }}</span>
                      <span class="t"><img [src]="g.awayLogo" alt="" /> {{ g.away }}</span>
                      <span class="lgs">{{ g.league }}</span>
                    </div>
                  }
                </div>
              }
              @if (!live().length && !next().length && !done().length) {
                <div class="center small">
                  @if (data()!.football.error === 'NO_KEY') {
                    <h1>KARIBU!</h1><p>Mpira utaonekana hapa baada ya kuweka API key kwenye POS Setting &gt; Burudani TV.</p>
                  } @else if (data()!.football.error) {
                    <h1>KARIBU!</h1><p>{{ data()!.football.error }}</p>
                  } @else {
                    <h1>KARIBU!</h1><p>Hakuna mechi za ligi zilizochaguliwa leo.</p>
                  }
                </div>
              }
            } @else {
              <div class="center small"><h1>KARIBU!</h1><p>Furahia vinywaji na chakula.</p></div>
            }
          </section>
          }

          @if (offers().length || board().length) {
            <aside>
              @if (board().length) {
                <h2>WANAOONGOZA</h2>
                @for (l of board(); track $index) {
                  <div class="lead"><b>{{ $index + 1 }}</b><span>{{ l.name }}<small>{{ l.table }}</small></span><b>{{ l.points }}</b></div>
                }
              }
              @if (offers().length) {
              <h2>OFA ZA SASA</h2>
              @for (o of offerPage(); track $index) {
                <div class="offer">
                  <span class="deal">{{ o.deal }}</span>
                  <span class="item">{{ o.item }}</span>
                  <span class="name">{{ o.name }}@if (o.until) { · hadi {{ o.until }} }</span>
                </div>
              }
              }
            </aside>
          }
        </main>
      }

      @if (data()?.message) {
        <footer><div class="ticker"><span>{{ data()!.message }}</span><span>{{ data()!.message }}</span></div></footer>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }
    .tv { position: fixed; inset: 0; display: flex; flex-direction: column; background: radial-gradient(circle at 20% 0%, #2a1c0a 0%, #120c05 55%, #0a0703 100%); color: #f6ecdc; font-family: 'Bebas Neue', 'Oswald', sans-serif; overflow: hidden; cursor: none; }
    header { display: flex; align-items: center; gap: 1.6vw; padding: 1.6vh 2.4vw; border-bottom: .3vh solid #f5a524; }
    .logo { height: 7vh; }
    .brand { display: flex; flex-direction: column; line-height: .95; }
    .b1 { font-size: 8vh; color: #f5a524; letter-spacing: .08em; }
    .b2 { font-size: 3vh; opacity: .8; letter-spacing: .05em; }
    .clock { margin-left: auto; text-align: right; line-height: .95; display: flex; flex-direction: column; }
    .time { font-size: 6.4vh; }
    .date { font-size: 2.6vh; opacity: .75; }
    main { flex: 1; display: grid; grid-template-columns: 2.2fr 1fr; gap: 2vw; padding: 2vh 2.4vw; min-height: 0; }
    main.solo { grid-template-columns: 1fr; }
    section, aside { min-height: 0; overflow: hidden; }
    h2 { margin: 2.6vh 0 1.2vh; font-size: 7vh; line-height: 1; font-weight: 400; letter-spacing: .06em; color: #f5a524; display: flex; align-items: center; gap: 1vw; }
    section > h2:first-child, aside > h2:first-child { margin-top: .6vh; }
    .dot { width: 2vh; height: 2vh; border-radius: 50%; background: #e53935; animation: pulse 1s infinite; }
    .live-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1.6vh 1.2vw; }
    .live-grid.one { grid-template-columns: 1fr; }
    .live { background: rgba(245,165,36,.1); border: .25vh solid #f5a524; border-radius: 1.6vh; padding: 1.4vh 1.4vw; }
    .lg { display: flex; align-items: center; justify-content: center; gap: .6vw; font-size: 2.2vh; opacity: .85; font-family: Inter, sans-serif; font-weight: 600; }
    .lg img { height: 2.8vh; }
    .row { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 1vw; margin: 1vh 0; }
    .team { display: flex; flex-direction: column; align-items: center; gap: .6vh; text-align: center; font-size: 3.6vh; line-height: 1; }
    .team img { height: 8vh; width: 8vh; object-fit: contain; }
    .live-grid.one .team img { height: 14vh; width: 14vh; }
    .live-grid.one .team { font-size: 4.6vh; }
    .score { font-size: 6.6vh; line-height: 1; color: #fff; }
    .live-grid.one .score { font-size: 6.8vh; }
    .score i { font-style: normal; opacity: .5; margin: 0 .6vw; }
    .min { text-align: center; font-size: 3.6vh; color: #ff6b5e; }
    .list { display: flex; flex-direction: column; gap: .8vh; }
    .line { display: grid; grid-template-columns: 8vw 1fr 6vw 1fr 14vw; align-items: center; gap: 1vw; padding: 1vh 1vw; border-radius: 1vh; background: rgba(255,255,255,.05); font-size: 3.4vh; }
    .line img { height: 3.6vh; width: 3.6vh; object-fit: contain; vertical-align: middle; }
    .ko { color: #f5a524; }
    .t { display: flex; align-items: center; gap: .6vw; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .t.r { justify-content: flex-end; }
    .vs { text-align: center; opacity: .55; }
    .vs.res { opacity: 1; color: #fff; }
    .lgs { font-family: Inter, sans-serif; font-size: 1.8vh; opacity: .6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .line.done { opacity: .85; }
    aside { display: flex; flex-direction: column; gap: 1.4vh; }
    .offer { display: flex; flex-direction: column; gap: .4vh; padding: 1.8vh 1.4vw; border-radius: 1.6vh; background: linear-gradient(135deg, #f5a524, #d9820b); color: #1a1206; animation: glow 2.4s ease-in-out infinite; }
    .deal { font-size: 5.2vh; line-height: 1; }
    .item { font-size: 3.6vh; line-height: 1; }
    .name { font-family: Inter, sans-serif; font-size: 1.9vh; font-weight: 700; opacity: .85; }
    .center { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; height: 100%; }
    .center h1 { font-size: 14vh; margin: 0; line-height: 1.05; color: #f5a524; font-weight: 400; letter-spacing: .04em; }
    .center p { font-family: Inter, sans-serif; font-size: 3vh; margin: 2.5vh 0 0; line-height: 1.3; opacity: .8; max-width: 60vw; }
    .center.small h1 { font-size: 11vh; }
    footer { height: 7vh; background: #f5a524; color: #1a1206; overflow: hidden; display: flex; align-items: center; }
    .ticker { display: flex; white-space: nowrap; animation: run 28s linear infinite; }
    .ticker span { font-size: 4.4vh; padding-right: 20vw; }
    .quiz { display: flex; flex-direction: column; }
    .quiz h2 small { font-size: 3.4vh; color: #f6ecdc; opacity: .7; margin-left: 1vw; }
    .qmeta { display: flex; justify-content: space-between; font-size: 3.4vh; opacity: .9; }
    .cd { color: #f5a524; font-size: 5.6vh; line-height: 1; }
    .cd.out { color: #ff6b5e; font-size: 3.4vh; }
    .qtext { font-family: Inter, sans-serif; font-weight: 700; font-size: 4.4vh; line-height: 1.25; margin: 2vh 0; text-transform: none; }
    .qopts { display: grid; grid-template-columns: 1fr 1fr; gap: 1.6vh 1.2vw; }
    .qopt { display: flex; gap: 1vw; align-items: center; padding: 2vh 1.4vw; border-radius: 1.4vh; background: rgba(255,255,255,.07); border: .25vh solid rgba(245,165,36,.5); font-family: Inter, sans-serif; font-weight: 600; font-size: 3.4vh; text-transform: none; }
    .qopts.many { grid-template-columns: 1fr 1fr 1fr; gap: 1.2vh 1vw; }
    .qopts.many .qopt { padding: 1.2vh 1vw; font-size: 2.8vh; }
    .qopts.lots { grid-template-columns: repeat(5, 1fr); }
    .qopts.lots .qopt { font-size: 2.2vh; }
    .qopt b { font-family: 'Bebas Neue', sans-serif; font-size: 4.4vh; color: #f5a524; }
    .qopt.right { background: rgba(31,157,85,.35); border-color: #1f9d55; }
    .qopt.dim { opacity: .35; }
    .howto { margin-top: auto; font-size: 3vh; color: #f5a524; letter-spacing: .04em; }
    .win { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1vh; text-align: center; }
    .w1 { font-size: 5vh; color: #f5a524; letter-spacing: .1em; }
    .w2 { font-size: 6.6vh; line-height: 1; }
    .w3 { font-size: 3.4vh; opacity: .85; }
    .lead { display: grid; grid-template-columns: 4vh 1fr auto; gap: 1vw; align-items: center; padding: 1vh 1vw; border-radius: 1vh; background: rgba(245,165,36,.12); font-size: 3.6vh; }
    .lead span { display: flex; flex-direction: column; line-height: 1; }
    .lead small { font-family: Inter, sans-serif; font-size: 1.6vh; opacity: .7; }
    @keyframes run { from { transform: translateX(0); } to { transform: translateX(-50%); } }
    @keyframes pulse { 50% { opacity: .2; } }
    @keyframes glow { 50% { filter: brightness(1.12); } }
  `],
})
export class BurudaniTv {
  private readonly http = new HttpClient(inject(HttpBackend));
  private readonly token = inject(ActivatedRoute).snapshot.paramMap.get('token') ?? '';
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly data = signal<Screen | null>(null);
  readonly missing = signal(false);
  readonly clock = signal('');
  readonly today = signal('');
  private readonly page = signal(0);

  readonly games = computed(() => this.data()?.football.games ?? []);
  readonly live = computed(() => this.games().filter((g) => g.state === 'LIVE'));
  readonly next = computed(() => this.games().filter((g) => g.state === 'NEXT').sort((a, b) => a.kickoff.localeCompare(b.kickoff)));
  readonly done = computed(() => this.games().filter((g) => g.state === 'DONE'));
  readonly offers = computed(() => this.data()?.offers ?? []);
  readonly quizGame = computed(() => this.data()?.quiz?.game ?? null);
  readonly board = computed(() => (this.data()?.quiz?.leaders ?? []).slice(0, 5));
  readonly quizLeft = signal(0);
  /** A countdown: 45, 4:05 (questions can last up to an hour). */
  quizClock(s: number): string {
    return s < 60 ? String(s) : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  private quizDeadline = 0;

  // Room on the screen: live games take the most; the rest share what is left.
  readonly livePage = computed(() => this.slice(this.live(), 4));
  readonly nextPage = computed(() => this.slice(this.next(), this.live().length ? 3 : PAGE));
  readonly donePage = computed(() => this.slice(this.done(), this.live().length || this.next().length ? 3 : PAGE));
  readonly offerPage = computed(() => this.slice(this.offers(), 4));

  private wakeLock: { release: () => Promise<void> } | null = null;

  constructor() {
    if (!this.browser) return;
    const destroy = inject(DestroyRef);
    this.tick();
    this.load();
    const t1 = setInterval(() => this.tick(), 1000);
    let n = 0;
    // Every 30 s; every 3 s while a quiz is on (the question and the board move fast).
    const t2 = setInterval(() => { n++; if (this.quizGame()?.status === 'LIVE' || n % 10 === 0) this.load(); }, 3000);
    const t3 = setInterval(() => this.page.update((p) => p + 1), 12_000);
    void this.keepAwake();
    const again = () => { if (document.visibilityState === 'visible') void this.keepAwake(); };
    document.addEventListener('visibilitychange', again);
    destroy.onDestroy(() => {
      clearInterval(t1); clearInterval(t2); clearInterval(t3);
      document.removeEventListener('visibilitychange', again);
      void this.wakeLock?.release().catch(() => {});
    });
  }

  private load(): void {
    this.http.get<{ data?: Screen; message?: string }>(`${environment.baseApiUrl}/public/burudani/${encodeURIComponent(this.token)}`)
      .subscribe({
        next: (res) => {
          if (res?.data) {
            this.data.set(res.data);
            this.missing.set(false);
            const q = res.data.quiz?.question;
            if (q) this.quizDeadline = Date.now() + q.endsInMs;
          }
          else if (res?.message === 'TV_NOT_FOUND') this.missing.set(true);
        },
        // No network for a moment: keep what is on the screen.
        error: (e) => { if (e?.error?.message === 'TV_NOT_FOUND') this.missing.set(true); },
      });
  }

  private slice<T>(list: T[], size: number): T[] {
    if (list.length <= size) return list;
    const pages = Math.ceil(list.length / size);
    const p = this.page() % pages;
    return list.slice(p * size, p * size + size);
  }

  private tick(): void {
    this.quizLeft.set(Math.max(0, Math.ceil((this.quizDeadline - Date.now()) / 1000)));
    const now = new Date();
    const tz = { timeZone: 'Africa/Dar_es_Salaam' } as const;
    this.clock.set(now.toLocaleTimeString('sw-TZ', { ...tz, hour: '2-digit', minute: '2-digit', hour12: false }));
    this.today.set(now.toLocaleDateString('sw-TZ', { ...tz, weekday: 'long', day: 'numeric', month: 'long' }));
  }

  hour(iso: string): string {
    const d = new Date(iso);
    return isNaN(d.getTime()) ? '' : d.toLocaleTimeString('sw-TZ', { timeZone: 'Africa/Dar_es_Salaam', hour: '2-digit', minute: '2-digit', hour12: false });
  }

  minute(g: Game): string {
    if (g.status === 'HT') return 'MAPUMZIKO';
    if (g.status === 'P') return 'PENALTI';
    if (g.status === 'BT') return 'KABLA YA MUDA WA ZIADA';
    if (g.status === 'SUSP' || g.status === 'INT') return 'IMESIMAMISHWA';
    return g.minute != null ? `DAKIKA ${g.minute}'` : 'LIVE';
  }

  /** The TV's screen must not sleep. */
  private async keepAwake(): Promise<void> {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
      if (nav.wakeLock) this.wakeLock = await nav.wakeLock.request('screen');
    } catch { /* not allowed here: the TV's own settings decide */ }
  }

  /** One tap (or the remote's OK) fills the whole screen. */
  goFull(): void {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  }
}
