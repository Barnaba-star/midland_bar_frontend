import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../Utils/enviroments/environment';
import { Response, ResponseList, ResponsePage } from '../../Utils/models/responces';
import { silent } from '../../Utils/inteceptor/silent-request';

/** One kind of piece on hand: Mshikaki (Nyama ya Ngombe), with how many usually come from one kilo. */
export interface CutPieceStock {
  uid: string;
  name: string;
  serviceName?: string;
  stock: number;
  min?: number | null;
  max?: number | null;
  cost?: number | null;
  /** The Huduma selling from this piece (Uji wa Ulezi). */
  services?: { uid: string; name: string }[];
}

/** A branch stock item that is cut and counted - stock in its smallest rung (grams for Kilo). */
export interface CutItem {
  uid: string;
  name: string;
  code?: string;
  ladder?: { name: string; per: number; base?: number | null }[];
  unit?: string | null;
  packUnit?: string | null;
  /** Smallest rungs in one buying unit: 1000 grams to the kilo. */
  unitsPerPack: number;
  stock: number;
  stockText: string;
  buyingPrice?: number | null;
  /** False: a store malighafi with no pieces picked yet (owner, 2026-12-03). */
  cutSource?: boolean;
  pieces: CutPieceStock[];
}

export interface StockCutLine {
  uid: string;
  name: string;
  count: number;
  before: number;
  after: number;
  cost: number;
  min?: number | null;
  max?: number | null;
}

/** One cut as recorded: the weight that left the raw stock and the pieces counted into theirs. */
export interface StockCut {
  uid: string;
  rawUid?: string;
  rawName: string;
  usedText: string;
  unitsUsed: number;
  rawBefore: number;
  rawAfter: number;
  costValue?: number;
  /** The pieces at their usual per-kilo numbers would need usualLow-usualHigh kilo, not what was used. */
  offRange?: boolean;
  usualLow?: number | null;
  usualHigh?: number | null;
  note?: string | null;
  cutByName?: string;
  cutAt: string;
  pieces: StockCutLine[];
}

export interface CutRequest {
  rawUid: string;
  /** In the smallest rung: kilo typed x unitsPerPack. */
  unitsUsed: number;
  pieces: { uid: string; count: number }[];
  note?: string;
}

/** Kugawanya nyama (owner, 2026-11-14): cut the meat bought by the kilo and count what came out. */
@Injectable({ providedIn: 'root' })
export class StockCutService {
  private readonly url = `${environment.baseApiUrl}/stockCut`;

  constructor(private http: HttpClient) {}

  items(): Observable<ResponseList<CutItem>> {
    return this.http.get<ResponseList<CutItem>>(`${this.url}/items`);
  }

  cut(body: CutRequest): Observable<Response<StockCut>> {
    return this.http.post<Response<StockCut>>(`${this.url}/cut`, body);
  }

  history(q: { rawUid?: string; from?: string; to?: string; page?: number; size?: number } = {}): Observable<ResponsePage<StockCut>> {
    let params = new HttpParams();
    Object.entries(q).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    });
    return this.http.get<ResponsePage<StockCut>>(`${this.url}/history`, { params });
  }

  /** Make a branch stock item a cut item, or change its pieces (SAVE_SERVICE). */
  setPieces(rawUid: string, pieces: { uid?: string | null; name: string; min?: number | null; max?: number | null; serviceUid?: string | null }[]): Observable<Response<any>> {
    return this.http.post<Response<any>>(`${this.url}/pieces`, { rawUid, pieces });
  }

  /** The main office's malighafi to pick from in Ongeza malighafi. */
  catalog(quiet = false): Observable<ResponseList<{ uid: string; name: string; unit: string; added: boolean }>> {
    return this.http.get<ResponseList<{ uid: string; name: string; unit: string; added: boolean }>>(`${this.url}/catalog`, quiet ? { context: silent() } : {});
  }

  /** Kugawanya > Ongeza malighafi: a raw material and its pieces in one step (SAVE_SERVICE or SAVE_STORE). */
  create(body: { name: string; unit: string; buyingPrice?: number | null; category?: string; pieces: { name: string; min?: number | null; max?: number | null; serviceUid?: string | null }[]; catalogUid?: string | null }): Observable<Response<CutItem>> {
    return this.http.post<Response<CutItem>>(`${this.url}/new`, body);
  }

  /**
   * Huduma > Andika mwenyewe (owner, 2026-12-07): a food huduma from a
   * malighafi in several vipimo, each priced. Answers the raw item with its
   * pieces, each piece with the huduma it sells as.
   */
  food(body: { name: string; category: string; malighafiCatalogUid: string; vipimo: { name: string; price: number }[] }): Observable<Response<CutItem>> {
    return this.http.post<Response<CutItem>>(`${this.url}/food`, body);
  }

  /** Back to an ordinary stock item; the pieces stay as stock items of their own. */
  stop(rawUid: string): Observable<Response<any>> {
    return this.http.post<Response<any>>(`${this.url}/stop/${rawUid}`, {});
  }
}
