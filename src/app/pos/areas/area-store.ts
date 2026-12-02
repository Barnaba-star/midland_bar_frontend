import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../Utils/enviroments/environment';
import { silent } from '../../Utils/inteceptor/silent-request';

/** A part of the branch with its own prices: VIP, Garden... (owner, 2026-12-03). Kawaida is not a row. */
export interface BarArea { uid: string; name: string; sortOrder?: number; }

/** serviceUid -> {areaUid: price} */
export type AreaPrices = Record<string, Record<string, number>>;

export interface AreaSales { area: string; amount: number; bills: number; }

export const KAWAIDA = 'Kawaida';

/**
 * The branch's areas and their prices, kept once for the whole POS: the till
 * asks "Mteja yuko wapi?" only when the branch has areas, and shows a VIP
 * bill's items at VIP prices.
 */
@Injectable({ providedIn: 'root' })
export class AreaStore {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.baseApiUrl}/bar`;

  readonly areas = signal<BarArea[]>([]);
  readonly prices = signal<AreaPrices>({});
  readonly loaded = signal(false);

  /** Areas and prices, quietly (a role that cannot see them just gets none). */
  load(): void {
    this.http.get<{ data?: BarArea[] }>(`${this.url}/areas`, { context: silent() }).subscribe({
      next: (res) => { this.areas.set(res?.data ?? []); this.loaded.set(true); },
      error: () => this.loaded.set(true),
    });
    this.loadPrices();
  }

  loadPrices(): void {
    this.http.get<{ data?: AreaPrices }>(`${this.url}/areas/prices`, { context: silent() })
      .subscribe({ next: (res) => this.prices.set(res?.data ?? {}), error: () => {} });
  }

  /** The menu price of a service in an area: the area's own, else the service's (Kawaida). */
  priceOf(serviceUid: string | undefined | null, kawaida: number | undefined | null, areaUid?: string | null): number {
    const own = Number(kawaida) || 0;
    if (!areaUid || !serviceUid) return own;
    const p = this.prices()[serviceUid]?.[areaUid];
    return p && p > 0 ? p : own;
  }

  nameOf(areaUid?: string | null): string {
    if (!areaUid) return KAWAIDA;
    return this.areas().find((a) => a.uid === areaUid)?.name ?? '';
  }

  save(name: string, uid?: string): Observable<{ data?: BarArea; message?: string }> {
    return this.http.post<{ data?: BarArea; message?: string }>(uid ? `${this.url}/areas/${uid}` : `${this.url}/areas`, { name })
      .pipe(tap((res) => { if (res?.data) this.load(); }));
  }

  remove(uid: string): Observable<{ data?: boolean; message?: string }> {
    return this.http.post<{ data?: boolean; message?: string }>(`${this.url}/areas/${uid}/delete`, {})
      .pipe(tap((res) => { if (res?.data) this.load(); }));
  }

  setPrices(serviceUid: string, byArea: Record<string, number | null>): Observable<{ data?: Record<string, number>; message?: string }> {
    return this.http.post<{ data?: Record<string, number>; message?: string }>(`${this.url}/areas/prices/${serviceUid}`, byArea)
      .pipe(tap((res) => {
        if (res?.data) this.prices.set({ ...this.prices(), [serviceUid]: res.data });
      }));
  }

  /** The customer moved: blank = Kawaida. Items added after this take the new area's prices. */
  moveBill(billUid: string, areaUid: string | null): Observable<{ data?: any; message?: string }> {
    return this.http.post<{ data?: any; message?: string }>(`${this.url}/bills/${billUid}/area`, { areaUid: areaUid ?? '' });
  }

  setTableArea(tableUid: string, areaUid: string | null): Observable<{ data?: any; message?: string }> {
    return this.http.post<{ data?: any; message?: string }>(`${this.url}/tables/${tableUid}/area`, { areaUid: areaUid ?? '' });
  }

  report(filter: string): Observable<{ data?: AreaSales[] }> {
    return this.http.get<{ data?: AreaSales[] }>(`${this.url}/areas/report/${filter}`);
  }
}
