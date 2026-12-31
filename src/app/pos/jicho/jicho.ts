import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { StaffFaces } from './staff-faces';
import { environment } from '../../Utils/enviroments/environment';
import { DatePipe } from '@angular/common';

/** The settings of each huduma are free-form (every huduma has its own), so modules is a plain map. */
interface Modules {
  [key: string]: any;
  watu?: any; ulinzi?: any; video?: any; eneo?: any; ziara?: any; mtu?: any;
  vyumba?: any; getini?: any; vitendo?: any; hesabu?: any; mnyama?: any; sauti?: any;
}
/** One huduma on Jicho's menu (sent by Jicho itself); the page shows these as ticks. */
interface Huduma { key: string; jina: string; maelezo: string; matukio: string[]; needs?: string[]; picha?: boolean; }
/** When a bar is usually closed; each camera has its own. */
const CLOSED: Hours = { from: '03:00', to: '09:00' };
interface Hours { from: string; to: string; }
/** Sensible settings a huduma starts with when it is ticked. */
const DEFAULTS: Record<string, Modules> = {
  watu: { everyMinutes: 5 },
  ulinzi: { hours: { ...CLOSED }, cooldownMinutes: 10 },
  video: { sound: true, cases: true },
  sauti: { ugomvi: true, kulia: true, usikivu: 'kati' },
  hesabu: { vitu: [], everyMinutes: 5 },
  mnyama: { wanyama: [], minHits: 1, cooldownMinutes: 10 },
};
interface Camera { uid: string; name: string; channel: number; stream: number; modules: Modules; snapshotAt: string | null; hasSnapshot: boolean; wantSnapshot: boolean; snapshot: string | null; people?: Person[]; videoAsked?: boolean; }
interface Person { box: number[]; staffUid: string | null; how: string | null; }
interface Device { uid: string; name: string; version: string; lastSeenAt: string | null; online: boolean; cameras: { id: string; ok: boolean | null; error: string; people: number | null }[]; }
interface JEvent { uid: string; type: string; cameraName: string; verdict: string | null; hasImage: boolean; createdAt: string; }
interface Clip { uid: string; cameraUid: string; cameraName: string; eventUid: string | null; takenAt: string | null; seconds: number | null; sound: boolean; askedBy: string | null; }
interface Staff { uid: string; name: string; faces: number; agreed?: boolean; }
interface Status {
  devices: Device[]; cameras: Camera[]; staff: Staff[]; cases: JEvent[]; huduma?: Huduma[];
  canVideo?: boolean; videos?: Clip[];
  today: { cases: number; busiest: { n: number; at: string } | null };
}

/**
 * Jicho (owner, 2026-12-30): the branch computer that watches the cameras. Here the CEO/manager
 * pairs it with a 6-digit code, adds cameras, says who is on the team, turns on the night guard
 * and short videos, and marks each case Kweli / Si kweli.
 */
@Component({
  selector: 'app-jicho',
  imports: [StaffFaces, FormsModule, MatIconModule, TranslatePipe, DatePipe],
  templateUrl: './jicho.html',
  styleUrl: './jicho.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Jicho implements OnInit, OnDestroy {
  status: Status | null = null;
  loading = false;
  failed = false;
  message = '';

  code: string | null = null;
  codeLeft = 0;
  private codeTimer: ReturnType<typeof setInterval> | null = null;
  private refreshTimer: ReturnType<typeof setInterval> | null = null;

  newCamName = '';
  newCamChannel = 1;

  facesOpen = false;

  /** The camera being set up (modules, people). */
  editing: Camera | null = null;
  draft: Modules = {};
  snapshots: Record<string, string> = {};
  private shown: Record<string, string | null> = {};
  private pictureTimer: ReturnType<typeof setInterval> | null = null;
  /** The camera whose new picture was asked: the old one leaves the screen until it comes. */
  waiting: string | null = null;
  caseImages: Record<string, string> = {};

  /** The video being watched (one at a time). */
  playing: Clip | null = null;
  videoUrl: string | null = null;
  videoLoading = false;
  /** The camera whose video was asked and has not come yet. */
  filming: string | null = null;
  private videoTimer: ReturnType<typeof setInterval> | null = null;

  private readonly api = `${environment.baseApiUrl}/bar/jicho`;

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.load();
    this.refreshTimer = setInterval(() => this.load(true), 30000);
  }

  ngOnDestroy(): void {
    if (this.codeTimer) clearInterval(this.codeTimer);
    if (this.refreshTimer) clearInterval(this.refreshTimer);
    if (this.pictureTimer) clearInterval(this.pictureTimer);
    if (this.videoTimer) clearInterval(this.videoTimer);
    this.closeVideo();
    Object.values(this.snapshots).concat(Object.values(this.caseImages)).forEach(u => URL.revokeObjectURL(u));
  }

  load(quiet = false): void {
    if (!quiet) { this.loading = true; this.failed = false; this.cdr.markForCheck(); }
    this.http.get<{ data: Status }>(`${this.api}/status`).subscribe({
      next: (r) => {
        this.status = r.data;
        this.loading = false;
        for (const c of r.data.cameras) {
          if (c.hasSnapshot && (!this.snapshots[c.uid] || this.shown[c.uid] !== c.snapshot)) this.loadSnapshot(c);
          if (this.editing?.uid === c.uid) { this.editing.people = c.people; this.editing.snapshot = c.snapshot; }
        }
        for (const e of r.data.cases) if (e.hasImage && !this.caseImages[e.uid]) this.loadCaseImage(e);
        // A Jicho that just paired ends the code.
        if (this.code && r.data.devices.some(d => d.online)) this.clearCode();
        this.cdr.markForCheck();
      },
      error: () => { this.loading = false; if (!quiet) this.failed = true; this.cdr.markForCheck(); },
    });
  }

  // ------------------------------------------------------------- pairing
  newCode(): void {
    this.message = '';
    this.http.post<{ data: { code: string; expiresAt: string } }>(`${this.api}/pair-code`, {}).subscribe({
      next: (r) => {
        this.code = r.data.code;
        this.codeLeft = 600;
        if (this.codeTimer) clearInterval(this.codeTimer);
        this.codeTimer = setInterval(() => {
          this.codeLeft--;
          if (this.codeLeft <= 0) this.clearCode();
          if (this.codeLeft % 5 === 0) this.load(true);
          this.cdr.markForCheck();
        }, 1000);
        this.cdr.markForCheck();
      },
      error: (e) => this.fail(e),
    });
  }

  private clearCode(): void {
    this.code = null;
    if (this.codeTimer) clearInterval(this.codeTimer);
    this.codeTimer = null;
  }

  codeText(): string {
    return this.code ? `${this.code.slice(0, 3)} ${this.code.slice(3)}` : '';
  }

  timeLeft(): string {
    const m = Math.floor(this.codeLeft / 60), s = this.codeLeft % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  removeDevice(d: Device): void {
    this.http.post(`${this.api}/devices/${d.uid}/remove`, {}).subscribe({ next: () => this.load(), error: (e) => this.fail(e) });
  }

  // ------------------------------------------------------------- cameras
  addCamera(): void {
    this.http.post<{ data: Camera }>(`${this.api}/cameras`, {
      name: this.newCamName || 'Kamera', channel: this.newCamChannel,
      modules: { watu: { everyMinutes: 5 }, ulinzi: { hours: { ...CLOSED }, cooldownMinutes: 10 } },
    }).subscribe({
      next: (r) => { this.newCamName = ''; this.newCamChannel = (this.status?.cameras.length ?? 0) + 2; this.load(); this.edit(r.data); },
      error: (e) => this.fail(e),
    });
  }

  removeCamera(c: Camera): void {
    this.http.post(`${this.api}/cameras/${c.uid}/remove`, {}).subscribe({
      next: () => { if (this.editing?.uid === c.uid) this.editing = null; this.load(); },
      error: (e) => this.fail(e),
    });
  }

  askSnapshot(c: Camera): void {
    if (this.waiting === c.uid) return;
    this.waiting = c.uid;
    this.message = '';
    this.http.post(`${this.api}/cameras/${c.uid}/snapshot`, {}).subscribe({
      next: () => {
        const old = c.snapshot;
        let n = 0;
        if (this.pictureTimer) clearInterval(this.pictureTimer);
        this.pictureTimer = setInterval(() => {
          const shown = this.shown[c.uid];
          const came = !!shown && shown !== old;
          if (++n > 30 || came) {
            clearInterval(this.pictureTimer!);
            this.pictureTimer = null;
            this.waiting = null;
            if (!came) this.message = 'JICHO.NO_PICTURE';
            this.cdr.markForCheck();
            return;
          }
          this.load(true);
        }, 3000);
        this.cdr.markForCheck();
      },
      error: (e) => { this.waiting = null; this.fail(e); },
    });
  }

  // ------------------------------------------------------------- short videos
  /** "Chukua video": 10 seconds before now and 10 after; Jicho sends it within about a minute. */
  askVideo(c: Camera): void {
    if (this.filming) return;
    this.filming = c.uid;
    this.message = '';
    const had = new Set((this.status?.videos ?? []).map(v => v.uid));
    this.http.post(`${this.api}/cameras/${c.uid}/video`, {}).subscribe({
      next: () => {
        let n = 0;
        if (this.videoTimer) clearInterval(this.videoTimer);
        this.videoTimer = setInterval(() => {
          const got = this.status?.videos?.find(v => v.cameraUid === c.uid && !v.eventUid && !had.has(v.uid));
          if (got || ++n > 30) {
            clearInterval(this.videoTimer!);
            this.videoTimer = null;
            this.filming = null;
            if (got) this.play(got); else this.message = 'JICHO.NO_VIDEO';
            this.cdr.markForCheck();
            return;
          }
          this.load(true);
        }, 5000);
        this.cdr.markForCheck();
      },
      error: (e) => { this.filming = null; this.fail(e); },
    });
  }

  clipOf(e: JEvent): Clip | undefined {
    return this.status?.videos?.find(v => v.eventUid === e.uid);
  }

  play(v: Clip): void {
    this.closeVideo();
    this.playing = v;
    this.videoLoading = true;
    this.http.get(`${this.api}/videos/${v.uid}`, { responseType: 'blob' }).subscribe({
      next: (b) => {
        if (this.playing !== v) return;
        this.videoUrl = URL.createObjectURL(b);
        this.videoLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { if (this.playing === v) this.closeVideo(); this.message = 'JICHO.FAILED'; this.cdr.markForCheck(); },
    });
    this.cdr.markForCheck();
  }

  closeVideo(): void {
    if (this.videoUrl) URL.revokeObjectURL(this.videoUrl);
    this.videoUrl = null;
    this.playing = null;
    this.videoLoading = false;
  }

  removeVideo(v: Clip): void {
    this.http.post(`${this.api}/videos/${v.uid}/remove`, {}).subscribe({
      next: () => { if (this.playing?.uid === v.uid) this.closeVideo(); this.load(true); },
      error: (e) => this.fail(e),
    });
  }

  private loadSnapshot(c: Camera): void {
    this.http.get(`${this.api}/cameras/${c.uid}/snapshot`, { responseType: 'blob' }).subscribe({
      next: (b) => {
        if (this.snapshots[c.uid]) URL.revokeObjectURL(this.snapshots[c.uid]);
        this.snapshots[c.uid] = URL.createObjectURL(b);
        this.shown[c.uid] = c.snapshot;
        this.cdr.markForCheck();
      },
      error: () => {},
    });
  }

  private loadCaseImage(e: JEvent): void {
    this.http.get(`${this.api}/events/${e.uid}/image`, { responseType: 'blob' }).subscribe({
      next: (b) => { this.caseImages[e.uid] = URL.createObjectURL(b); this.cdr.markForCheck(); },
      error: () => {},
    });
  }

  edit(c: Camera): void {
    this.editing = c;
    this.draft = JSON.parse(JSON.stringify(c.modules || {}));
    if (!c.hasSnapshot) this.askSnapshot(c);
    this.cdr.markForCheck();
  }

  /** "Huyu ni ...": person n on this picture is that staff today (null = si mhudumu). */
  who(n: number, staffUid: string | null): void {
    const c = this.editing;
    if (!c) return;
    this.http.post<{ data: Camera & { face: string | null } }>(`${this.api}/cameras/${c.uid}/who`, { person: n, snapshot: c.snapshot, staffUid }).subscribe({
      next: (r) => { c.people = r.data.people; this.message = !staffUid ? 'JICHO.SAVED' : r.data.face === 'YES' ? 'JICHO.FACE_YES' : r.data.face === 'OTHER' ? 'JICHO.FACE_OTHER' : 'JICHO.WHO_SAVED'; this.cdr.markForCheck(); },
      error: (e) => { this.fail(e); this.load(true); },
    });
  }

  /** The huduma menu Jicho sent; each is a tick on every camera. */
  get huduma(): Huduma[] {
    return this.status?.huduma ?? [];
  }

  on(key: string): boolean {
    return !!this.draft[key];
  }

  toggle(key: string, on: boolean): void {
    if (!on) { delete this.draft[key]; return; }
    this.draft[key] = JSON.parse(JSON.stringify(DEFAULTS[key] ?? {}));
  }

  /** "gari, lori" <-> ["gari","lori"] for the things/animals a huduma counts or watches. */
  list(key: string, field: string): string {
    return (this.draft[key]?.[field] ?? []).join(', ');
  }
  setList(key: string, field: string, text: string): void {
    if (this.draft[key]) this.draft[key][field] = text.split(',').map(s => s.trim()).filter(Boolean);
  }

  saveCamera(): void {
    if (!this.editing) return;
    this.http.post<{ data: Camera }>(`${this.api}/cameras`, {
      uid: this.editing.uid, name: this.editing.name, channel: this.editing.channel, modules: this.draft,
    }).subscribe({
      next: (r) => { this.editing = null; this.message = 'JICHO.SAVED'; this.load(); this.cdr.markForCheck(); void r; },
      error: (e) => this.fail(e),
    });
  }

  // ------------------------------------------------------------- cases
  verdict(e: JEvent, v: 'KWELI' | 'SI_KWELI'): void {
    this.http.post<{ data: JEvent }>(`${this.api}/events/${e.uid}/verdict`, { verdict: v }).subscribe({
      next: (r) => { e.verdict = r.data.verdict; this.cdr.markForCheck(); },
      error: (er) => this.fail(er),
    });
  }

  camStatus(c: Camera): { ok: boolean | null; error: string; people: number | null } | null {
    for (const d of this.status?.devices ?? []) {
      const s = d.cameras?.find(x => x.id === c.uid);
      if (s) return s;
    }
    return null;
  }

  staffName(uid: string | null): string {
    return this.status?.staff.find(s => s.uid === uid)?.name ?? '';
  }

  private fail(e: { error?: { message?: string } }): void {
    this.message = e?.error?.message ?? 'JICHO.FAILED';
    this.cdr.markForCheck();
  }
}
