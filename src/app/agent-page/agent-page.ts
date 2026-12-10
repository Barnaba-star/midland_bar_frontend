import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { environment } from '../Utils/enviroments/environment';
import { BrandWord } from '../Utils/component/brand-word/brand-word';

interface AgentBill { code: string; waiter?: string | null; day?: string | null; paid: boolean; share: number; branchName?: string; }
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
  imports: [DecimalPipe, BrandWord],
  templateUrl: './agent-page.html',
  styleUrl: './agent-page.css',
})
export class AgentPage {
  // No login here: skip the app's interceptors (token, redirects).
  private readonly http = new HttpClient(inject(HttpBackend));
  private readonly token = inject(ActivatedRoute).snapshot.paramMap.get('token') ?? '';
  readonly state = signal<'loading' | 'ready' | 'missing' | 'offline'>('loading');
  readonly view = signal<AgentView | null>(null);

  constructor() {
    this.load();
  }

  load(): void {
    this.state.set('loading');
    this.http.get<{ data?: AgentView }>(`${environment.baseApiUrl}/public/agent/${encodeURIComponent(this.token)}`).subscribe({
      next: (res) => {
        if (res?.data) { this.view.set(res.data); this.state.set('ready'); } else this.state.set('missing');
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
