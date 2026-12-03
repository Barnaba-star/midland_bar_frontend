import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { TranslatePipe } from '@ngx-translate/core';
import { PermissionService } from '../permission-setting/permission-service';
import { Permission } from '../permission-setting/permission-model';
import { Authentication } from '../../Utils/services/authentication';

interface RoleRow { uid: string; name: string; }
interface ScreenGroup { id: string; title: string; items: Permission[]; }
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

/**
 * Settings > Screen Access (owner, 2026-12-04, as in CRFS): pick a role, then
 * switch each menu, tab and button on or off. Every click saves at once.
 *
 * The switches are the MUONEKANO permissions (MENU_/TAB_/BTN_, seeded from
 * UiPermission.csv) - the same ticks Ruhusa shows, which the web and the app
 * already obey through /role/myAccess. ROOT always sees everything, so it is
 * not in the list.
 */
@Component({
  selector: 'app-screen-access',
  imports: [TranslatePipe],
  templateUrl: './screen-access.html',
  styleUrl: './screen-access.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScreenAccess {
  private readonly api = inject(PermissionService);
  private readonly auth = inject(Authentication);

  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly roles = signal<RoleRow[]>([]);
  /** Every MUONEKANO switch, grouped as the seed groups them. */
  readonly groups = signal<ScreenGroup[]>([]);
  private readonly uiNames = signal<Set<string>>(new Set());
  /** Each role's full permission list (all modules - saving sends it whole). */
  readonly perms = signal<Record<string, Permission[]>>({});
  readonly roleUid = signal('');
  readonly role = computed(() => this.roles().find((r) => r.uid === this.roleUid()) ?? null);
  readonly state = signal<SaveState>('idle');
  private savedTimer?: ReturnType<typeof setTimeout>;

  /** What the chosen role sees now. */
  private readonly seen = computed(() => new Set((this.perms()[this.roleUid()] ?? []).map((p) => p.name)));

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(false);
    forkJoin({ roles: this.api.findRoles(), ui: this.api.findPermissionByModuleName('MUONEKANO') }).subscribe({
      next: ({ roles, ui }) => {
        const list: RoleRow[] = (roles?.data ?? [])
          .filter((r: any) => r?.uid && (r.name || '').toUpperCase() !== 'ROOT')
          .map((r: any) => ({ uid: r.uid, name: r.name }));
        this.roles.set(list);
        const items: Permission[] = ui?.data ?? [];
        this.uiNames.set(new Set(items.map((p) => p.name || '')));
        const byGroup = new Map<string, Permission[]>();
        for (const p of items) {
          const g = p.group || 'MENGINE';
          if (!byGroup.has(g)) byGroup.set(g, []);
          byGroup.get(g)!.push(p);
        }
        this.groups.set([...byGroup.entries()].map(([id, its]) => ({ id, title: this.groupTitle(id), items: its })));
        this.loading.set(false);
        if (list.length) this.pick(list[0].uid);
      },
      error: () => {
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
  }

  pick(uid: string): void {
    this.roleUid.set(uid);
    this.state.set('idle');
    if (this.perms()[uid]) return;
    this.api.findPermissionByRoleUID(uid).subscribe({
      next: (res) => this.perms.update((m) => ({ ...m, [uid]: res?.data ?? [] })),
      error: () => this.state.set('error'),
    });
  }

  /** "VICHUPO: RIPOTI" -> "Vichupo: Ripoti". */
  private groupTitle(id: string): string {
    return id.toLowerCase().replace(/(^|[:\s]\s*)(\p{L})/gu, (m) => m.toUpperCase());
  }

  /** "Menyu: Muhtasari wa leo (Nyumbani)" -> "Muhtasari wa leo (Nyumbani)" - the group already says Menyu. */
  label(p: Permission): string {
    const l = p.label || p.name || '';
    const i = l.indexOf(':');
    return i > 0 && i < 30 ? l.slice(i + 1).trim() : l;
  }

  hiddenCount(uid: string): number | null {
    const mine = this.perms()[uid];
    if (!mine) return null;
    const names = this.uiNames();
    const has = mine.filter((p) => names.has(p.name || '')).length;
    return names.size - has;
  }

  visible(p: Permission): boolean {
    return this.seen().has(p.name);
  }

  groupVisibleCount(g: ScreenGroup): number {
    return g.items.filter((i) => this.visible(i)).length;
  }

  toggle(p: Permission): void {
    this.setMany([p], !this.visible(p));
  }

  setGroup(g: ScreenGroup, show: boolean): void {
    this.setMany(g.items, show);
  }

  private setMany(items: Permission[], show: boolean): void {
    const uid = this.roleUid();
    const before = this.perms()[uid];
    if (!uid || !before || this.state() === 'saving') return;
    const names = new Set(items.map((i) => i.name));
    const next = show
      ? [...before, ...items.filter((i) => !before.some((b) => b.name === i.name))]
      : before.filter((b) => !names.has(b.name));
    // Show the change at once; undo it if saving fails.
    this.perms.update((m) => ({ ...m, [uid]: next }));
    this.state.set('saving');
    clearTimeout(this.savedTimer);
    this.api.assignPermissionToRole({ roleUID: uid, permissions: next }).subscribe({
      next: (res) => {
        if (!res?.data) {
          this.perms.update((m) => ({ ...m, [uid]: before }));
          this.state.set('error');
          return;
        }
        this.state.set('saved');
        this.savedTimer = setTimeout(() => this.state.set('idle'), 1800);
        // Signed in with this role: the menus follow at once.
        this.auth.refreshAccess(true);
      },
      error: () => {
        this.perms.update((m) => ({ ...m, [uid]: before }));
        this.state.set('error');
      },
    });
  }
}
