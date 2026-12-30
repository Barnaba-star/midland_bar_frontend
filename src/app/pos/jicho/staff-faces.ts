import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { environment } from '../../Utils/enviroments/environment';
import { DatePipe } from '@angular/common';

interface Face { uid: string; at: string; camera?: boolean; }
interface Person { box: number[]; staffUid: string | null; face?: number[] | null; }
interface Cam { uid: string; name: string; snapshot: string | null; people?: Person[]; }
interface StaffRow {
  staffUid: string; name: string; category: string | null; agreed: boolean;
  agreedAt: string | null; agreedBy: string | null; faces: Face[]; ready: boolean;
}
interface FacesData { staff: StaffRow[]; ready: number; total: number; maxFaces: number; goodFaces: number; }

/**
 * Nyuso za wahudumu (owner, 2026-11-19): the team's faces, so the camera
 * counts customers only. Consent first, then 3-5 pictures. The pictures are
 * private - fetched with the signed-in token, never a public link.
 */
@Component({
  selector: 'app-staff-faces',
  imports: [MatIconModule, TranslatePipe, DatePipe],
  templateUrl: './staff-faces.html',
  styleUrl: './staff-faces.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaffFaces implements OnInit, OnDestroy {
  @Input() canManage = true;

  data: FacesData | null = null;
  open: StaffRow | null = null;
  confirm: 'yes' | 'no' | null = null;
  busy = false;
  failed = false;
  message = '';
  /** face uid -> object URL of the picture (fetched with the token). */
  pics: Record<string, string> = {};

  private readonly api = `${environment.baseApiUrl}/bar/jicho/faces`;

  /** "Kamera ipige picha" (owner, 2026-12-29): the branch camera takes the face as it sees it. */
  cams: Cam[] | null = null;
  cam: Cam | null = null;
  camPic = '';
  waiting = false;
  private camTimer: ReturnType<typeof setInterval> | null = null;
  private readonly jicho = `${environment.baseApiUrl}/bar/jicho`;

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void { this.load(); }

  ngOnDestroy(): void {
    Object.values(this.pics).forEach(u => URL.revokeObjectURL(u));
    this.closeCamera();
  }

  phoneFaces(s: StaffRow): number { return s.faces.filter(f => !f.camera).length; }
  cameraFaces(s: StaffRow): number { return s.faces.length - this.phoneFaces(s); }

  openCamera(): void {
    this.message = '';
    this.http.get<{ data: { cameras: Cam[] } }>(`${this.jicho}/status`).subscribe({
      next: (r) => {
        this.cams = r.data.cameras;
        if (!this.cams.length) this.message = 'FACES.NO_CAMERA';
        else this.useCamera(this.cams[0].uid);
        this.cdr.markForCheck();
      },
      error: (e) => this.fail(e),
    });
  }

  closeCamera(): void {
    this.stopWaiting();
    if (this.camPic) URL.revokeObjectURL(this.camPic);
    this.camPic = '';
    this.cam = null;
    this.cams = null;
  }

  useCamera(uid: string): void {
    this.stopWaiting();
    this.cam = this.cams?.find(c => c.uid === uid) ?? null;
    this.newPicture();
  }

  private stopWaiting(): void {
    if (this.camTimer) clearInterval(this.camTimer);
    this.camTimer = null;
    this.waiting = false;
  }

  /** The old picture leaves the screen at once; the new one comes within seconds. */
  newPicture(): void {
    const c = this.cam;
    if (!c || this.waiting) return;
    if (this.camPic) URL.revokeObjectURL(this.camPic);
    this.camPic = '';
    this.message = '';
    this.waiting = true;
    this.http.post(`${this.jicho}/cameras/${c.uid}/snapshot`, {}).subscribe({
      next: () => {
        if (this.cam !== c) return;
        let n = 0;
        this.camTimer = setInterval(() => {
          if (++n > 30) { this.stopWaiting(); this.message = 'JICHO.NO_PICTURE'; this.cdr.markForCheck(); return; }
          this.http.get<{ data: { cameras: Cam[] } }>(`${this.jicho}/status`).subscribe({
            next: (r) => {
              const now = r.data.cameras.find(x => x.uid === c.uid);
              if (this.cam !== c || !this.waiting || !now?.snapshot || now.snapshot === c.snapshot) return;
              this.stopWaiting();
              c.snapshot = now.snapshot;
              c.people = now.people;
              this.http.get(`${this.jicho}/cameras/${c.uid}/snapshot`, { responseType: 'blob' }).subscribe({
                next: (b) => { if (this.cam === c) this.camPic = URL.createObjectURL(b); this.cdr.markForCheck(); },
                error: (e) => this.fail(e),
              });
            },
            error: () => {},
          });
        }, 3000);
      },
      error: (e) => { this.stopWaiting(); this.fail(e); },
    });
  }

  /** The boss points at the person being registered. */
  thisIs(n: number): void {
    const c = this.cam;
    if (!c || !this.open) return;
    this.busy = true;
    this.http.post<{ data: { face: string } }>(`${this.jicho}/cameras/${c.uid}/who`, { person: n, snapshot: c.snapshot, staffUid: this.open.staffUid }).subscribe({
      next: (r) => {
        this.busy = false;
        const f = r.data.face;
        this.message = f === 'YES' ? 'JICHO.FACE_YES' : f === 'FULL' ? 'FACES.CAMERA_FULL' : f === 'OTHER' ? 'JICHO.FACE_OTHER' : 'FACES.FACE_NOT_CLEAR';
        this.load();
      },
      error: (e) => this.fail(e),
    });
  }

  load(): void {
    this.http.get<{ data: FacesData }>(this.api).subscribe({
      next: (r) => this.take(r.data),
      error: () => { this.failed = true; this.cdr.markForCheck(); },
    });
  }

  private take(d: FacesData): void {
    this.data = d;
    this.failed = false;
    if (this.open) this.open = d.staff.find(s => s.staffUid === this.open!.staffUid) ?? null;
    const keep = new Set(d.staff.flatMap(s => s.faces.map(f => f.uid)));
    for (const uid of Object.keys(this.pics)) {
      if (!keep.has(uid)) { URL.revokeObjectURL(this.pics[uid]); delete this.pics[uid]; }
    }
    if (this.open) this.fetchPics(this.open);
    this.cdr.markForCheck();
  }

  private fetchPics(s: StaffRow): void {
    for (const f of s.faces) {
      if (this.pics[f.uid]) continue;
      this.http.get(`${this.api}/photos/${f.uid}`, { responseType: 'blob' }).subscribe({
        next: (b) => { this.pics = { ...this.pics, [f.uid]: URL.createObjectURL(b) }; this.cdr.markForCheck(); },
        error: () => {},
      });
    }
  }

  pick(s: StaffRow): void {
    this.open = this.open?.staffUid === s.staffUid ? null : s;
    this.confirm = null;
    this.closeCamera();
    this.message = '';
    if (this.open) this.fetchPics(this.open);
    this.cdr.markForCheck();
  }

  consent(agreed: boolean): void {
    if (!this.open) return;
    this.busy = true;
    this.http.post<{ data: FacesData }>(`${this.api}/${this.open.staffUid}/consent`, { agreed }).subscribe({
      next: (r) => { this.busy = false; this.confirm = null; this.take(r.data); },
      error: (e) => this.fail(e),
    });
  }

  upload(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.open) return;
    const form = new FormData();
    form.append('file', file);
    this.busy = true;
    this.message = '';
    this.http.post<{ data: FacesData }>(`${this.api}/${this.open.staffUid}/photos`, form).subscribe({
      next: (r) => { this.busy = false; this.message = 'FACES.SAVED'; this.take(r.data); },
      error: (e) => this.fail(e),
    });
  }

  remove(f: Face): void {
    this.busy = true;
    this.http.post<{ data: FacesData }>(`${this.api}/photos/${f.uid}/remove`, {}).subscribe({
      next: (r) => { this.busy = false; this.take(r.data); },
      error: (e) => this.fail(e),
    });
  }

  private fail(e: { error?: { message?: string } }): void {
    this.busy = false;
    this.message = e?.error?.message ?? 'FACES.FAILED';
    this.cdr.markForCheck();
  }
}
