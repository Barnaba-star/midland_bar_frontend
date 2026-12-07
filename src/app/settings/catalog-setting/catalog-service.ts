import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../Utils/enviroments/environment';
import { Response, ResponseList } from '../../Utils/models/responces';
import { silent } from '../../Utils/inteceptor/silent-request';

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
  /** Mgawanyo (owner, 2026-12-03): the Huduma this piece goes to. */
  serviceCatalogUid?: string | null;
}

/** Huduma na Malighafi > Huduma: a group (Vinywaji, Chakula...) on one base kind. */
export interface CatalogGroup {
  uid?: string;
  name: string;
  baseCategory: string;
  sortOrder?: number | null;
}

/** Huduma na Malighafi > Vipimo: a scale (Kilo, Portion, Mshikaki). */
export interface CatalogScale {
  uid?: string;
  name: string;
}

/** One kipimo a dish takes per sale: 3 x Mshikaki of Nyama (owner, 2026-11-15). */
export interface RecipePart {
  kipimoUid: string;
  unit: string;
  count: number | null;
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
  /** Drinks (owner, 2026-12-04): the maker's brand, aina ndogo, maelezo ya ladha. */
  brand?: string | null;
  drinkType?: string | null;
  taste?: string | null;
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
  /** MAPISHI only: the vipimo one sale takes, the main one first. */
  recipe?: RecipePart[] | null;
  /** Huduma: its group. */
  groupUid?: string | null;
}

/** The same drink as one branch sees it, with its prices there if it sells it. */
export interface BranchCatalogItem extends CatalogItem {
  uid: string;
  displayName: string;
  added: boolean;
  serviceUid?: string | null;
  price?: number | null;
  buyingPrice?: number | null;
  /** MAPISHI: "3 x Mshikaki (Nyama) + 1 x Sahani (Mchele)". */
  recipeText?: string | null;
  /** MAPISHI: the vipimo this branch has not taken yet. */
  missing?: string[] | null;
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

/** What a dish may take of a Kipimo: its rungs, or its pieces and the raw weight. */
export function kipimoMeasures(c: CatalogItem): string[] {
  if (c.method === 'LADDER') return (c.ladder || []).map((r) => r.name);
  const unit = (c.unit || 'Kilo').trim();
  const l = unit.toLowerCase();
  const raw = ['kilo', 'kg', 'kilogramu', 'kilogram'].includes(l) ? ['Gramu', unit]
    : ['lita', 'litre', 'liter'].includes(l) ? ['Mililita', unit] : [unit];
  return [...(c.cutPieces || []).map((p) => p.name), ...raw];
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
  /** The branch service the drink became - its area prices are saved against it. */
  serviceUid?: string | null;
}

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly url = `${environment.baseApiUrl}/catalog`;

  constructor(private http: HttpClient) {}

  items(): Observable<ResponseList<CatalogItem>> {
    return this.http.get<ResponseList<CatalogItem>>(`${this.url}/items`);
  }

  /** A drinks catalog Excel (.xlsx) into Huduma; already-there drinks are skipped. */
  importExcel(file: File): Observable<Response<{ rows: number; added: number; skipped: number }>> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<Response<{ rows: number; added: number; skipped: number }>>(`${this.url}/import`, form);
  }

  save(item: CatalogItem): Observable<Response<CatalogItem>> {
    return this.http.post<Response<CatalogItem>>(`${this.url}/save`, item);
  }

  remove(uid: string): Observable<Response<CatalogItem>> {
    return this.http.post<Response<CatalogItem>>(`${this.url}/delete/${uid}`, {});
  }

  groups(quiet = false): Observable<ResponseList<CatalogGroup>> {
    return this.http.get<ResponseList<CatalogGroup>>(`${this.url}/groups`, quiet ? { context: silent() } : {});
  }

  saveGroup(g: CatalogGroup): Observable<Response<CatalogGroup>> {
    return this.http.post<Response<CatalogGroup>>(`${this.url}/groups/save`, g);
  }

  removeGroup(uid: string): Observable<Response<CatalogGroup>> {
    return this.http.post<Response<CatalogGroup>>(`${this.url}/groups/delete/${uid}`, {});
  }

  scales(): Observable<ResponseList<CatalogScale>> {
    return this.http.get<ResponseList<CatalogScale>>(`${this.url}/scales`);
  }

  saveScale(x: CatalogScale): Observable<Response<CatalogScale>> {
    return this.http.post<Response<CatalogScale>>(`${this.url}/scales/save`, x);
  }

  removeScale(uid: string): Observable<Response<CatalogScale>> {
    return this.http.post<Response<CatalogScale>>(`${this.url}/scales/delete/${uid}`, {});
  }

  forBranch(): Observable<ResponseList<BranchCatalogItem>> {
    return this.http.get<ResponseList<BranchCatalogItem>>(`${this.url}/forBranch`);
  }

  addToBranch(items: CatalogPick[]): Observable<ResponseList<CatalogPickResult>> {
    return this.http.post<ResponseList<CatalogPickResult>>(`${this.url}/addToBranch`, { items });
  }
}
