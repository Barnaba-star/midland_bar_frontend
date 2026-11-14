import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { DOCUMENT, DecimalPipe, DatePipe, isPlatformBrowser } from '@angular/common';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../Utils/enviroments/environment';

interface Day { date: string; earned: number; paid: number; remaining: number; loss: number; bonus: number; status: string; }
interface Bill { code: string; amount: number; paid: number; }
interface Page {
  name: string; firstName: string; initials: string; shortName: string; photo: string | null; branchName: string | null;
  today: number; month: { earned: number; paid: number; loss: number; bonus: number };
  owed: number; days: Day[]; openBills: Bill[]; openBillsTotal: number;
}

/**
 * A staff member's own app (owner, 2026-11-14): opened from the QR their
 * manager shows in POS > Watumishi, no sign-in. Their commission (today, this
 * month, still owed), day by day, and their open bills. The phone can keep
 * it as an app under their own name and initials (see server.ts for the
 * manifest), so it is not mixed up with BaronixTZ itself.
 */
@Component({
  selector: 'app-staff-app',
  imports: [DecimalPipe, DatePipe],
  templateUrl: './staff-app.html',
  styleUrl: './staff-app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaffApp implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  // Straight to the server: no sign-in, and no error pop-ups from the interceptors.
  private readonly http = new HttpClient(inject(HttpBackend));
  private readonly destroyRef = inject(DestroyRef);

  readonly token = this.route.snapshot.paramMap.get('token') || '';
  readonly page = signal<Page | null>(null);
  readonly error = signal('');
  readonly loading = signal(true);
  readonly canInstall = signal(false);
  readonly installed = signal(false);
  readonly ios = signal(false);
  readonly showIosHelp = signal(false);
  readonly photoUrl = computed(() => {
    const p = this.page()?.photo;
    return p ? `${environment.baseApiUrl}${p}` : '';
  });

  ngOnInit(): void {
    this.useOwnManifest();
    if (!this.browser) return;
    const w = window as any;
    this.installed.set(matchMedia('(display-mode: standalone)').matches || w.navigator?.standalone === true);
    this.ios.set(/iphone|ipad|ipod/i.test(navigator.userAgent));
    this.canInstall.set(!!w.__staffInstall);
    const onPrompt = () => this.canInstall.set(true);
    const onInstalled = () => { this.installed.set(true); this.canInstall.set(false); };
    window.addEventListener('staff-install-ready', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    const onVisible = () => { if (document.visibilityState === 'visible') this.load(); };
    document.addEventListener('visibilitychange', onVisible);
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('staff-install-ready', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      document.removeEventListener('visibilitychange', onVisible);
    });
    this.load();
  }

  load(): void {
    this.http.get<{ data: Page | null; message?: string }>(`${environment.baseApiUrl}/public/staffApp/${this.token}`).subscribe({
      next: (r) => {
        this.loading.set(false);
        if (r?.data) {
          this.page.set(r.data);
          this.error.set('');
          this.doc.title = r.data.name;
        } else {
          this.error.set(r?.message || 'QR hii haifanyi kazi');
        }
      },
      error: () => {
        this.loading.set(false);
        if (!this.page()) this.error.set('Hakuna mtandao - jaribu tena');
      },
    });
  }

  async install(): Promise<void> {
    const w = window as any;
    const prompt = w.__staffInstall;
    if (!prompt) {
      if (this.ios()) this.showIosHelp.set(true);
      return;
    }
    prompt.prompt();
    const choice = await prompt.userChoice.catch(() => null);
    w.__staffInstall = null;
    this.canInstall.set(false);
    if (choice?.outcome === 'accepted') this.installed.set(true);
  }

  /** Their app, not BaronixTZ: the manifest, icon and colour of this person's page. */
  private useOwnManifest(): void {
    const head = this.doc.head;
    if (!head || !this.token) return;
    const set = (sel: string, make: () => HTMLElement, attr: string, value: string) => {
      let el = head.querySelector(sel) as HTMLElement | null;
      if (!el) { el = make(); head.appendChild(el); }
      el.setAttribute(attr, value);
    };
    const link = (rel: string) => () => { const l = this.doc.createElement('link'); l.setAttribute('rel', rel); return l; };
    set('link[rel="manifest"]', link('manifest'), 'href', `/m/${this.token}/manifest.webmanifest`);
    set('link[rel="apple-touch-icon"]', link('apple-touch-icon'), 'href', `${environment.baseApiUrl}/public/staffApp/${this.token}/icon/192`);
    set('link[rel="icon"]', link('icon'), 'href', `${environment.baseApiUrl}/public/staffApp/${this.token}/icon/96`);
  }
}
