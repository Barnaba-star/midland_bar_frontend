import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { environment } from '../Utils/enviroments/environment';
import { BrandWord } from '../Utils/component/brand-word/brand-word';

interface AgentBill { code: string; waiter?: string | null; day?: string | null; paid: boolean; share: number; branchName?: string; }
const SAVED = 'agent.token';
interface AgentBranch { branchName: string; owed: number; earned: number; paid: number; }
interface AgentView {
  name: string; code: string; branchName?: string;
  today: number; week: number; month: number; earned: number; paid: number; owed: number;
  bills: AgentBill[];
  branches?: AgentBranch[];
}

/**
 * An agent's own page (owner, 2026-12-09): the link in his SMS / WhatsApp, no
 * password. The bills his code is on, open or paid, his share of each, what he
 * earned, what the accountant paid him and what he is still owed.
 */
@Component({
  selector: 'app-agent-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, BrandWord, FormsModule],
  templateUrl: './agent-page.html',
  styleUrl: './agent-page.css',
})
export class AgentPage {
  // No login here: skip the app's interceptors (token, redirects).
  private readonly http = new HttpClient(inject(HttpBackend));
  private readonly token = inject(ActivatedRoute).snapshot.paramMap.get('token') ?? '';
  private readonly router = inject(Router);
  readonly state = signal<'loading' | 'ready' | 'missing' | 'offline' | 'login'>('loading');
  readonly view = signal<AgentView | null>(null);

  // Sign-in with code + phone (owner, 2026-12-10).
  code = '';
  phone = '';
  readonly busy = signal(false);
  readonly loginError = signal<string | null>(null);

  // "Weka kwenye simu yako": the browser's install prompt when it offers one, else the steps.
  private installEvent: any = null;
  readonly canPrompt = signal(false);
  readonly showSteps = signal(false);
  readonly installed = signal(false);

  constructor() {
    const onPrompt = (e: Event) => { e.preventDefault(); this.installEvent = e; this.canPrompt.set(true); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('beforeinstallprompt', onPrompt));
    this.installed.set(window.matchMedia?.('(display-mode: standalone)').matches ?? false);
    if (!this.token) {
      let saved: string | null = null;
      try { saved = localStorage.getItem(SAVED); } catch { /* private mode */ }
      if (saved) { this.router.navigate(['/agent', saved], { replaceUrl: true }); return; }
      this.state.set('login');
      return;
    }
    this.useOwnIcon();
    this.load();
  }

  /** His home-screen icon opens his page, not the bar's sign-in. */
  private useOwnIcon(): void {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (link) link.href = `${environment.baseApiUrl}/public/agent/${encodeURIComponent(this.token)}/manifest.webmanifest`;
  }

  login(): void {
    this.loginError.set(null);
    this.busy.set(true);
    this.http.post<{ data?: { token: string }; message?: string }>(`${environment.baseApiUrl}/public/agent/login`, { code: this.code, phone: this.phone }).subscribe({
      next: (res) => {
        this.busy.set(false);
        if (res?.data?.token) {
          try { localStorage.setItem(SAVED, res.data.token); } catch { /* private mode */ }
          location.href = `/agent/${res.data.token}`;
        } else this.loginError.set(res?.message || 'Code au namba ya simu si sahihi.');
      },
      error: () => { this.busy.set(false); this.loginError.set('Hakuna mtandao sasa hivi. Jaribu tena.'); },
    });
  }

  async install(): Promise<void> {
    if (this.installEvent) {
      this.installEvent.prompt();
      try { const c = await this.installEvent.userChoice; if (c?.outcome === 'accepted') this.installed.set(true); } catch { /* ignore */ }
      this.installEvent = null;
      this.canPrompt.set(false);
    } else {
      this.showSteps.set(!this.showSteps());
    }
  }

  signOut(): void {
    try { localStorage.removeItem(SAVED); } catch { /* ignore */ }
    location.href = '/agent';
  }

  load(): void {
    this.state.set('loading');
    this.http.get<{ data?: AgentView }>(`${environment.baseApiUrl}/public/agent/${encodeURIComponent(this.token)}`).subscribe({
      next: (res) => {
        if (res?.data) {
          this.view.set(res.data);
          this.state.set('ready');
          try { localStorage.setItem(SAVED, this.token); } catch { /* private mode */ }
        } else this.state.set('missing');
      },
      error: () => this.state.set('offline'),
    });
  }

  day(d?: string | null): string {
    if (!d) return '';
    const t = new Date(d);
    if (isNaN(t.getTime())) return d;
    const date = t.toLocaleDateString('sw-TZ', { day: 'numeric', month: 'short' });
    return d.includes('T') ? date + ' ' + t.toTimeString().slice(0, 5) : date;
  }

  openCount(v: AgentView): number {
    return v.bills.filter((b) => !b.paid).length;
  }
}
