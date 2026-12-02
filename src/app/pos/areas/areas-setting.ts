import { ChangeDetectionStrategy, ChangeDetectorRef, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { forkJoin } from 'rxjs';
import { AlertService } from '../../Utils/services/alert';
import { ServiceBarMethod } from '../service-bar-method';
import { AreaStore, BarArea, KAWAIDA } from './area-store';

interface PricedService { uid: string; serviceName: string; category?: string; price: number; }

/**
 * POS Setting > Maeneo (owner, 2026-12-03): the branch names its areas (VIP,
 * Garden...) and gives each service a price per area. Kawaida is the
 * service's own price; a blank area price sells at Kawaida.
 */
@Component({
  selector: 'app-areas-setting',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, MatIconModule, DecimalPipe],
  templateUrl: './areas-setting.html',
  styleUrl: './areas-setting.css',
})
export class AreasSetting {
  readonly store = inject(AreaStore);
  private readonly bar = inject(ServiceBarMethod);
  private readonly alerts = inject(AlertService);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly KAWAIDA = KAWAIDA;

  readonly services = signal<PricedService[]>([]);
  readonly busy = signal(false);
  newName = '';
  editing: string | null = null;
  editName = '';
  confirmDelete: string | null = null;
  search = '';
  /** The price inputs: serviceUid -> areaUid -> value typed (null = blank = Kawaida). */
  draft: Record<string, Record<string, number | null>> = {};
  /** "+ kiasi kwa zote": per area, the amount to add to Kawaida for blank prices. */
  bump: Record<string, number | null> = {};
  readonly areas = computed(() => this.store.areas());

  constructor() {
    this.store.load();
    this.bar.findBarServiceList().subscribe((res) => {
      const list = (res?.data ?? [])
        .filter((s: any) => s?.kind !== 'STOCK_ITEM' && Number(s?.price) > 0)
        .map((s: any) => ({ uid: s.uid, serviceName: s.serviceName, category: s.category, price: Number(s.price) }))
        .sort((a: PricedService, b: PricedService) => a.serviceName.localeCompare(b.serviceName));
      this.services.set(list);
      this.cdr.markForCheck();
    });
  }

  get visible(): PricedService[] {
    const q = this.search.trim().toLowerCase();
    return q ? this.services().filter((s) => s.serviceName.toLowerCase().includes(q)) : this.services();
  }

  value(s: PricedService, a: BarArea): number | null {
    const d = this.draft[s.uid]?.[a.uid];
    if (d !== undefined) return d;
    return this.store.prices()[s.uid]?.[a.uid] ?? null;
  }

  setValue(s: PricedService, a: BarArea, v: number | null): void {
    this.draft[s.uid] = { ...(this.draft[s.uid] ?? {}), [a.uid]: v === null || (v as any) === '' ? null : Number(v) };
  }

  dirty(s: PricedService): boolean {
    const d = this.draft[s.uid];
    if (!d) return false;
    return Object.entries(d).some(([a, v]) => (v ?? null) !== (this.store.prices()[s.uid]?.[a] ?? null));
  }

  saveRow(s: PricedService): void {
    const d = this.draft[s.uid];
    if (!d) return;
    const body: Record<string, number | null> = {};
    for (const a of this.areas()) body[a.uid] = d[a.uid] !== undefined ? d[a.uid] : (this.store.prices()[s.uid]?.[a.uid] ?? null);
    this.busy.set(true);
    this.store.setPrices(s.uid, body).subscribe({
      next: (res) => {
        this.busy.set(false);
        if (res?.data) {
          delete this.draft[s.uid];
          this.alerts.show('success', `${s.serviceName}: bei zimehifadhiwa`);
        } else if (res?.message) this.alerts.show('error', res.message);
        this.cdr.markForCheck();
      },
      error: () => { this.busy.set(false); this.cdr.markForCheck(); },
    });
  }

  /** Every service with no price in [a] gets Kawaida + the amount, saved at once. */
  fillBlank(a: BarArea): void {
    const add = Number(this.bump[a.uid]);
    if (!Number.isFinite(add) || add < 0) {
      this.alerts.show('error', 'Andika kiasi cha kuongeza (mfano 500)');
      return;
    }
    const todo = this.services().filter((s) => !(this.store.prices()[s.uid]?.[a.uid] > 0));
    if (!todo.length) {
      this.alerts.show('info', `Huduma zote tayari zina bei ya ${a.name}`);
      return;
    }
    this.busy.set(true);
    forkJoin(todo.map((s) => this.store.setPrices(s.uid, { ...(this.store.prices()[s.uid] ?? {}), [a.uid]: s.price + add })))
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.alerts.show('success', `${todo.length} zimewekewa bei ya ${a.name}`);
          this.cdr.markForCheck();
        },
        error: () => { this.busy.set(false); this.store.loadPrices(); this.cdr.markForCheck(); },
      });
  }

  addArea(): void {
    const name = this.newName.trim();
    if (!name) return;
    this.busy.set(true);
    this.store.save(name).subscribe({
      next: (res) => {
        this.busy.set(false);
        if (res?.data) { this.newName = ''; this.alerts.show('success', `Eneo ${res.data.name} limeongezwa`); }
        else if (res?.message) this.alerts.show('error', res.message);
        this.cdr.markForCheck();
      },
      error: () => { this.busy.set(false); this.cdr.markForCheck(); },
    });
  }

  startRename(a: BarArea): void { this.editing = a.uid; this.editName = a.name; }

  saveName(a: BarArea): void {
    const name = this.editName.trim();
    this.editing = null;
    if (!name || name === a.name) return;
    this.store.save(name, a.uid).subscribe((res) => {
      if (res?.message && !res?.data) this.alerts.show('error', res.message);
      this.cdr.markForCheck();
    });
  }

  remove(a: BarArea): void {
    if (this.confirmDelete !== a.uid) { this.confirmDelete = a.uid; return; }
    this.confirmDelete = null;
    this.store.remove(a.uid).subscribe((res) => {
      if (res?.data) this.alerts.show('success', `Eneo ${a.name} limeondolewa`);
      else if (res?.message) this.alerts.show('error', res.message);
      this.cdr.markForCheck();
    });
  }
}
