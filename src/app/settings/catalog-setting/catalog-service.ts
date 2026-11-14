import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../Utils/enviroments/environment';
import { Response, ResponseList } from '../../Utils/models/responces';

/** One rung of a fixed ladder, smallest first: per = how many of the rung below make one. */
export interface CatalogRung {
  name: string;
  per: number;
  base?: number | null;
}

/** One kind of piece a cut item gives; min/max = how many usually come from ONE buying unit. */
export interface CatalogCutPiece {
  uid?: string | null;
  name: string;
  min?: number | null;
  max?: number | null;
}

/**
 * A drink the main office describes once for every branch (owner, 2026-11-14).
 * Category KIPIMO is a stock item (meat, rice) - cut and counted (CUT) or on
 * a fixed ladder (LADDER) - ticked by branches the same way.
 */
export interface CatalogItem {
  uid?: string;
  name: string;
  flavour?: string | null;
  size?: string | null;
  category?: string;
  unit?: string | null;
  packUnit?: string | null;
  unitsPerPack?: number | null;
  barcode?: string | null;
  packBarcode?: string | null;
  /** The QR code on the label, when it has one beside the barcode. */
  qrCode?: string | null;
  /** KIPIMO only: CUT (kukata na kuhesabu) or LADDER (uwiano maalum). */
  method?: 'CUT' | 'LADDER' | null;
  ladder?: CatalogRung[] | null;
  cutPieces?: CatalogCutPiece[] | null;
}

/** The same drink as one branch sees it, with its prices there if it sells it. */
export interface BranchCatalogItem extends CatalogItem {
  uid: string;
  displayName: string;
  added: boolean;
  serviceUid?: string | null;
  price?: number | null;
  buyingPrice?: number | null;
}

export interface CatalogPick {
  catalogUid: string;
  /** Null for a KIPIMO - it is not sold itself. */
  price: number | null;
  buyingPrice: number;
}

/** "Kukata: Mshikaki, Portion" or "Sahani → Kilo (4)" - a Kipimo in one line (owner, 2026-11-14). */
export function kipimoSummary(c: CatalogItem, cutWord: string): string {
  if (c.method === 'LADDER') {
    const rungs = c.ladder || [];
    return rungs.map((r, i) => (i === 0 ? r.name : `${r.name} (${r.per})`)).join(' → ');
  }
  return `${cutWord}: ${(c.cutPieces || []).map((p) => p.name).join(', ')}`;
}

/** The unit a Kipimo is bought by: the cut unit, or the ladder's top rung. */
export function kipimoBuyUnit(c: CatalogItem): string {
  if (c.method === 'LADDER') {
    const rungs = c.ladder || [];
    return rungs.length ? rungs[rungs.length - 1].name : (c.unit || '');
  }
  return c.unit || 'Kilo';
}

export interface CatalogPickResult {
  catalogUid: string;
  name?: string;
  ok: boolean;
  updated?: boolean;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly url = `${environment.baseApiUrl}/catalog`;

  constructor(private http: HttpClient) {}

  items(): Observable<ResponseList<CatalogItem>> {
    return this.http.get<ResponseList<CatalogItem>>(`${this.url}/items`);
  }

  save(item: CatalogItem): Observable<Response<CatalogItem>> {
    return this.http.post<Response<CatalogItem>>(`${this.url}/save`, item);
  }

  remove(uid: string): Observable<Response<CatalogItem>> {
    return this.http.post<Response<CatalogItem>>(`${this.url}/delete/${uid}`, {});
  }

  forBranch(): Observable<ResponseList<BranchCatalogItem>> {
    return this.http.get<ResponseList<BranchCatalogItem>>(`${this.url}/forBranch`);
  }

  addToBranch(items: CatalogPick[]): Observable<ResponseList<CatalogPickResult>> {
    return this.http.post<ResponseList<CatalogPickResult>>(`${this.url}/addToBranch`, { items });
  }
}
