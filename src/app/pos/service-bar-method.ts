import { silent } from '../Utils/inteceptor/silent-request';
import { AS_TOKEN } from '../Utils/inteceptor/auth-interceptor';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { environment } from '../Utils/enviroments/environment';
import { CommissionDTO, PayStockAndPurchaseDTO, SaleOpenedDTO, BarBookingDTO, BarSalesDTO, BarServiceDTO, BarStaffDTO, SpendDTO, StaffCommissionDTO, StoreDTO, StockReceiptDTO, SalesOpened, StaffSellStaff, StaffSalesRow, StaffColleague, JackPoint, JackPointAward, JackPointProgress, StaffOrder, PaymentNoteRow, StaffHandover, DebtCustomer, LoyaltyRule, LoyaltyCard } from './BarModel';
import { PageableParam, Response, ResponseList, ResponsePage } from '../Utils/models/responces';

@Injectable({
  providedIn: 'root',
})
export class ServiceBarMethod {
    constructor(private http:HttpClient){}
      private api = environment.baseApiUrl
      private barURL: string = `${this.api}/bar`;
      private roleURL: string = `${this.api}/role`;

  refreshPage(): void {
    window.location.reload();
  }

/***
 * BAR-SERVICES-METHODS
 */

saveBarEntity(barServiceDTO:BarServiceDTO):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/saveBarEntity`, barServiceDTO);
}
findBarServiceByUID(barServiceUID:string):Observable<Response<any>>{
  return this.http.get<Response<any>>(`${this.barURL}/findBarServiceByUID/${barServiceUID}`);
}
findBarServiceList():Observable<ResponseList<any>>{
  return this.http.get<ResponseList<any>>(`${this.barURL}/findBarServiceList`)
}
findBarServicePage(params: PageableParam): Observable<ResponsePage<any>> {
    return this.http.post<ResponsePage<any>>(`${this.barURL}/findBarServicePage`, params);
}
deleteServiceBarByUID(barServiceUID:string):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/deleteServiceBarByUID/${barServiceUID}`, null)
}

/***
 * BAR-COMMISSIONS-METHODS
 */
saveCommissions(commissionsDTO:CommissionDTO):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/saveCommissions`, commissionsDTO);
}
findCommissionByUID(commissionUID:string):Observable<Response<any>>{
  return this.http.get<Response<any>>(`${this.barURL}/findCommissionByUID/${commissionUID}`);
}
findCommissionList():Observable<ResponseList<any>>{
  return this.http.get<ResponseList<any>>(`${this.barURL}/findCommissionList`)
}
/** Every service with its commission split, or empty fields where none is set. */
findServiceCommissionPage(params: PageableParam): Observable<ResponsePage<any>> {
  return this.http.post<ResponsePage<any>>(`${this.barURL}/findServiceCommissionPage`, params);
}
/** Services on sale with no commission split yet. */
countServicesWithoutCommission(): Observable<Response<number>> {
  return this.http.get<Response<number>>(`${this.barURL}/countServicesWithoutCommission`);
}
findCommissionPage(params: PageableParam): Observable<ResponsePage<any>> {
    return this.http.post<ResponsePage<any>>(`${this.barURL}/findCommissionPage`, params);
}
deleteCommission(commissionUID:string):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/deleteCommission/${commissionUID}`, null)
}

/***
 * BAR-STAFF-METHODS
 */
saveBarStaff(barStaffDTO:BarStaffDTO):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/saveBarStaff`, barStaffDTO);
}
findBarStaffByUID(barStaffUID:string):Observable<Response<any>>{
  return this.http.get<Response<any>>(`${this.barURL}/findBarStaffByUID/${barStaffUID}`);
}
findBarStaffList():Observable<ResponseList<any>>{
  return this.http.get<ResponseList<any>>(`${this.barURL}/findBarStaffList`);
}
findBarStaffPage(params: PageableParam): Observable<ResponsePage<any>> {
    return this.http.post<ResponsePage<any>>(`${this.barURL}/findBarStaffPage`, params);
}
deleteBarStaff(barStaffUID:string):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/deleteBarStaff/${barStaffUID}`, null);
}

/***
 * BAR-BOOKING-METHODS
 */
saveServiceBooking(barBookingDTO:BarBookingDTO):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/saveServiceBooking`, barBookingDTO);
}
findBarBookingByUID(barBookingUID:string):Observable<Response<any>>{
  return this.http.get<Response<any>>(`${this.barURL}/findBarBookingByUID/${barBookingUID}`);
}
findBarBooking():Observable<ResponseList<any>>{
  return this.http.get<ResponseList<any>>(`${this.barURL}/findBarBooking`);
}
findBarBookingPage(params: PageableParam): Observable<ResponsePage<any>> {
    return this.http.post<ResponsePage<any>>(`${this.barURL}/findBarBookingPage`, params);
}
deleteBarBooking(barBookingUID:string):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/deleteBarBooking/${barBookingUID}`, null);
}

/***
 * BAR-SALES-METHODS
 */
saveBarSales(barSalesDTO:BarSalesDTO):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/saveBarSales`, barSalesDTO);
}
findBarSalesByUID(barSalesUID:string):Observable<Response<any>>{
  return this.http.get<Response<any>>(`${this.barURL}/findBarSalesByUID/${barSalesUID}`);
}
findBarSalesList(barOpenUID: string): Observable<ResponseList<any>> {
  return this.http.get<ResponseList<any>>( `${this.barURL}/findBarSalesList/${barOpenUID}`);
}

findBarSalesListActiveTrue(): Observable<ResponseList<any>> {
  return this.http.get<ResponseList<any>>( `${this.barURL}/findBarSalesListActiveTrue`);
}

/** quiet: a live refresh - no spinner, no popups. */
salesOpenedList(quiet = false): Observable<ResponseList<any>> {
  return this.http.get<ResponseList<any>>( `${this.barURL}/salesOpenedList`, quiet ? { context: silent() } : {});
}

findBarSalesPage(params: PageableParam): Observable<ResponsePage<any>> {
    return this.http.post<ResponsePage<any>>(`${this.barURL}/findBarSalesPage`, params);
}
deleteBarSales(barSalesUID:string):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/deleteBarSales/${barSalesUID}`, null);
}

saveOpenSale(saleOpenedDTO: SaleOpenedDTO ):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/saveOpenSale`, saleOpenedDTO);
}

/** Takes away a bill with nothing on it; the backend refuses one that has items. */
deleteEmptyBill(billUid: string): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/deleteEmptyBill/${billUid}`, {});
}

salesOpenedListByStatus(filter: string): Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/salesOpenedListByStatus/${filter}`);
}

findStaffCommissionPage(params: PageableParam): Observable<ResponsePage<any>> {
  return this.http.post<ResponsePage<any>>(`${this.barURL}/findStaffCommissionPage`, params);
}

/***
 * BAR-REPORTS-METHODS
 */

findBarReportByUID(barReportsUID:string):Observable<Response<any>>{
  return this.http.get<Response<any>>(`${this.barURL}/findBarReportByUID/${barReportsUID}`);
}
findBarReportsPage(params: PageableParam): Observable<ResponsePage<any>> {
    return this.http.post<ResponsePage<any>>(`${this.barURL}/findBarReportsPage`, params);
}



findBarRevenueReport(date: string): Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/findBarRevenueReport/${date}`);
}

findBarRevenueByService(date: string): Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/findBarRevenueByService/${date}`);
}

/** Week/month/year: one row per staff member, the days added together. */
findStaffCommissionTotals(params: PageableParam): Observable<ResponseList<any>> {
  return this.http.post<ResponseList<any>>(`${this.barURL}/findStaffCommissionTotals`, params);
}

/** Owner 2026-12-09: an agent's bills over the range and his share of each. */
agentBills(uid: string, filter: string): Observable<Response<any[]>> {
  return this.http.get<Response<any[]>>(`${this.barURL}/bodaboda/${uid}/bills`, { params: { filter } });
}

/** Owner 2026-12-10: the branch's Mfumo % (BaronixTZ's share) and splits still without it. */
mfumoMine(): Observable<Response<{ percent: number; needResplit: number }>> {
  return this.http.get<Response<any>>(`${this.api}/mfumo/mine`);
}

/** Owner 2026-12-10: every branch's Mfumo % and amount (main office). */
mfumoBranches(from?: string, to?: string): Observable<Response<any[]>> {
  const params: any = {};
  if (from) params.from = from;
  if (to) params.to = to;
  return this.http.get<Response<any[]>>(`${this.api}/mfumo/branches`, { params });
}

/** Owner 2026-12-10: how a branch pays - monthly, or the Mfumo gathered every N days. */
mfumoBilling(branchUid: string, mode: 'SUBSCRIPTION' | 'COMMISSION', payDays?: number): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.api}/mfumo/billing/${branchUid}`, { mode, payDays });
}

/** The signed-in branch's bill: mode, owed, due. */
mfumoBill(): Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.api}/mfumo/bill`);
}

mfumoSet(branchUid: string, percent: number): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.api}/mfumo/branch/${branchUid}`, { percent });
}

/** Owner 2026-12-09: an agent's own page link and phone, to WhatsApp him. */
agentLink(uid: string): Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/bodaboda/${uid}/link`);
}

/** Pays a staff member's total over the filter's range, oldest owed day first. */
payStaffCommissionTotal(staffCommissionDTO: StaffCommissionDTO): Observable<Response<number>> {
  return this.http.post<Response<number>>(`${this.barURL}/payStaffCommissionTotal`, staffCommissionDTO);
}

payStaffCommission(staffCommissionDTO:StaffCommissionDTO):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/payStaffCommission`, staffCommissionDTO);
}

findCurrentBarRevenueByService(filter: string): Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/findCurrentBarRevenueByService/${filter}`);
}

findCurrentBarReportsPage(params: PageableParam): Observable<ResponsePage<any>> {
    return this.http.post<ResponsePage<any>>(`${this.barURL}/findCurrentBarReportsPage`, params);
}

findCurrentBarRevenueReport(filter: string): Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/findCurrentBarRevenueReport/${filter}`);
}



/***
 * BAR-STORE-METHODS
 */
saveStore(storeDTO:StoreDTO):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/saveStore`, storeDTO);
}

addQuantityToStore(storeDTO:StoreDTO):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/addQuantityToStore`, storeDTO);
}

findBarStoreList():Observable<ResponseList<any>>{
  return this.http.get<ResponseList<any>>(`${this.barURL}/findBarStoreList`);
}
findBarStorePage(params: PageableParam): Observable<ResponsePage<any>> {
    return this.http.post<ResponsePage<any>>(`${this.barURL}/findBarStorePage`, params);
}
findOpenStorePage(params: PageableParam): Observable<ResponsePage<any>> {
    return this.http.post<ResponsePage<any>>(`${this.barURL}/findOpenStorePage`, params);
}
deleteStore(storeUID:string):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/deleteStore/${storeUID}`, null);
}
openStore(storeDTO:StoreDTO):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/openStore`, storeDTO);
}
closeOpenStore(storeDTO:StoreDTO):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/closeOpenStore`, storeDTO);
}

findServiceEntityUIDList(status:string):Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/findServiceEntityUIDList/${status}`);
}

findServiceAndStoreReportPage(params: PageableParam): Observable<ResponsePage<any>> {
    return this.http.post<ResponsePage<any>>(`${this.barURL}/findServiceAndStoreReportPage`, params);
}

/***
 * BAR-USERS-METHODS
 */
/**
 * Takes a branch user's way into the system away, or gives it back.
 * Blocked rather than deleted: their uid is what the commission report and
 * every payment record point at.
 */
setUserBlocked(userUID: string, blocked: boolean): Observable<Response<string>> {
  return this.http.post<Response<string>>(`${this.barURL}/setUserBlocked/${userUID}/${blocked}`, {});
}

findUserPageByBranch(params: PageableParam): Observable<ResponsePage<any>> {
    return this.http.post<ResponsePage<any>>(`${this.barURL}/findUserPageByBranch`, params);
}

/***
 * BAR-INCOME-EXPENSES
 */
findIncomeExpenses(filter:string):Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/findIncomeExpenses/${filter}`);
}
addSpend(spendDTO:SpendDTO):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/addSpend`, spendDTO);
}
findIncomeExpensesAndDescription(incomeUID:string):Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/findIncomeExpensesAndDescription/${incomeUID}`);
}

/***
 * BAR-STOCK-AND-PURCHASE
 */
getStockAndPurchaseByFilter(weekFilter:string):Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/getStockAndPurchaseByFilter/${weekFilter}`);
}
/** What was paid out of Manunuzi in the period, on the days it was paid. */
findStockPurchaseSpends(filter: string): Observable<ResponseList<any>> { return this.http.get<ResponseList<any>>(`${this.barURL}/stockPurchaseSpends/${filter}`); }
/** Below the CEO: Tumia / Lipa Manunuzi become a request for the CEO (owner, 2026-12-07). */
requestSpend(body: { kind: 'SPEND' | 'PURCHASE'; uid: string; amount: number; description: string; method?: string; weekDate?: any }): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/spendRequests`, body);
}
spendRequests(): Observable<Response<any[]>> {
  return this.http.get<Response<any[]>>(`${this.barURL}/spendRequests`);
}
payStockAndPurchase(payStockAndPurchaseDTO:PayStockAndPurchaseDTO):Observable<Response<any>>{
  return this.http.post<Response<any>>(`${this.barURL}/payStockAndPurchase`, payStockAndPurchaseDTO);
}

findStockPurchaseByUid(stockUID:string):Observable<ResponseList<any>> {
  return this.http.get<ResponseList<any>>(`${this.barURL}/findStockPurchaseByUid/${stockUID}`);
}

findRoleByBranch():Observable<ResponseList<any>> {
  return this.http.get<ResponseList<any>>(`${this.roleURL}/findRoleByBranch`);
}

/***
 * POS-HOME-DASHBOARD
 */

findBranchDashboard(): Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/findBranchDashboard`);
}

findRevenueTrend(days: number): Observable<ResponseList<any>> {
  return this.http.get<ResponseList<any>>(`${this.barURL}/findRevenueTrend/${days}`);
}

findStaffEarnings(): Observable<ResponseList<any>> {
  return this.http.get<ResponseList<any>>(`${this.barURL}/findStaffEarnings`);
}

/***
 * STOCK - deliveries into the store
 */

addStock(dto: StockReceiptDTO): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/addStock`, dto);
}

/** Bought vs used per service between fromDate and toDate (inclusive). */
findStockMovementPage(params: PageableParam): Observable<ResponsePage<any>> {
  return this.http.post<ResponsePage<any>>(`${this.barURL}/findStockMovementPage`, params);
}

findStockReceipts(serviceUID: string, params: PageableParam): Observable<ResponsePage<any>> {
  return this.http.post<ResponsePage<any>>(`${this.barURL}/findStockReceipts/${serviceUID}`, params);
}

/***
 * BILL CODES - the names bills are opened under (POS Setting)
 */

saveBillCode(code: string): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/saveBillCode`, { code });
}

deleteBillCode(uid: string): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/deleteBillCode/${uid}`, null);
}

/** Every code, each flagged inUse while an unpaid bill holds it. */
findBillCodes(): Observable<ResponseList<any>> {
  return this.http.get<ResponseList<any>>(`${this.barURL}/findBillCodes`);
}

/** Codes a new bill may be opened under right now. */
findAvailableBillCodes(): Observable<ResponseList<string>> {
  return this.http.get<ResponseList<string>>(`${this.barURL}/findAvailableBillCodes`);
}

/** Staff Sell: who a staff code belongs to, and their unpaid bills. */
findStaffSell(staffCode: string, quiet = false): Observable<Response<{ staff: StaffSellStaff; bills: SalesOpened[]; orders: StaffOrder[]; handoverSent?: boolean }>> {
  return this.http.get<Response<{ staff: StaffSellStaff; bills: SalesOpened[]; orders: StaffOrder[]; handoverSent?: boolean }>>(`${this.barURL}/staffSell/${encodeURIComponent(staffCode)}`, quiet ? { context: silent() } : {});
}

/** Staff Sell: write an item onto the bill's order for the supervisor - not onto the bill. */
addStaffOrderItem(dto: { salesOpenedUID: string; barServiceUID: string; quantity: number; serving?: string | null; storeUid?: string | null }): Observable<Response<StaffOrder>> {
  return this.http.post<Response<StaffOrder>>(`${this.barURL}/staffOrders/addItem`, dto);
}

/** Staff Sell > Ongeza huduma: the counters / stores an item can come from, with what each holds of it (owner, 2026-12-07). */
staffSellStores(serviceUid?: string): Observable<Response<{ uid: string; name: string; mainStore?: boolean; keepers?: number; quantity?: number }[]>> {
  const q = serviceUid ? `?service=${encodeURIComponent(serviceUid)}` : '';
  return this.http.get<Response<{ uid: string; name: string; mainStore?: boolean; keepers?: number; quantity?: number }[]>>(`${this.barURL}/staffSell/stores${q}`, { context: silent() });
}

/** Staff Sell: a change on a received line - what goes back and what comes instead, straight to the station(s). */
exchangeStaffOrder(dto: { barSalesUID: string; returnQuantity: number | null; barServiceUID?: string | null; quantity?: number | null; serving?: string | null }): Observable<Response<StaffOrder[]>> {
  return this.http.post<Response<StaffOrder[]>>(`${this.barURL}/staffOrders/exchange`, dto);
}

/** Staff Sell: take a line off an order not yet sent. */
removeStaffOrderLine(orderUid: string, lineUid: string): Observable<Response<StaffOrder>> {
  return this.http.post<Response<StaffOrder>>(`${this.barURL}/staffOrders/${orderUid}/removeLine/${lineUid}`, {});
}

/** Staff Sell: send what the staff member has written to the supervisor. Returns how many orders went. */
/** Staff Sell, Ondoka: the staff member's empty bills go with them. Quiet - leaving never waits on a popup. */
leaveStaffSell(staffCode: string): Observable<Response<number>> {
  return this.http.post<Response<number>>(`${this.barURL}/staffSell/${encodeURIComponent(staffCode)}/leave`, {}, { context: silent() });
}

sendStaffOrders(staffCode: string): Observable<Response<number>> {
  return this.http.post<Response<number>>(`${this.barURL}/staffOrders/send/${encodeURIComponent(staffCode)}`, {});
}

/** Supervisor: orders waiting to be received, oldest first. */
/** The orders queue as the counter's own login, from its Staff Sell. */
pendingStaffOrdersAs(token: string): Observable<Response<StaffOrder[]>> {
  return this.http.get<Response<StaffOrder[]>>(`${this.barURL}/staffOrders/pending`, { context: silent().set(AS_TOKEN, token) });
}

pendingStaffOrders(): Observable<Response<StaffOrder[]>> {
  // Polled every few seconds: no spinner, no popups.
  return this.http.get<Response<StaffOrder[]>>(`${this.barURL}/staffOrders/pending`, { context: silent() });
}

/** Supervisor: receive - the order goes on the bill and the drinks may leave. */
receiveStaffOrder(orderUid: string): Observable<Response<StaffOrder>> {
  return this.http.post<Response<StaffOrder>>(`${this.barURL}/staffOrders/${orderUid}/receive`, {});
}

/** Supervisor: reject, with the reason the staff member will see. */
rejectStaffOrder(orderUid: string, reason: string): Observable<Response<StaffOrder>> {
  return this.http.post<Response<StaffOrder>>(`${this.barURL}/staffOrders/${orderUid}/reject`, { reason });
}

/** Staff Sell: a manager's login, to hand the screen back to POS. */
/** Mauzo ya Wahudumu by username: a login with no waiter code gets its own staff row (owner, 2026-12-05). */
staffSellLogin(dto: { username: string; password: string }): Observable<Response<StaffSellStaff>> {
  return this.http.post<Response<StaffSellStaff>>(`${this.barURL}/staffSell/login`, dto);
}

unlockStaffSell(dto: { username: string; password: string }): Observable<Response<boolean>> {
  return this.http.post<Response<boolean>>(`${this.barURL}/staffSell/unlock`, dto);
}

/** Manage Staff: a new one-time code + PIN for a staff member who forgot theirs (issuedPin shown once). */
resetStaffAccess(staffUid: string): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/resetStaffAccess/${staffUid}`, {});
}

/** Staff Sell: a staff member who forgot their PIN sets a new one, with a manager's login as approval. */
resetStaffPin(dto: { staffCode: string; newPin: string; username: string; password: string }): Observable<Response<boolean>> {
  return this.http.post<Response<boolean>>(`${this.barURL}/staffSell/resetPin`, dto);
}

/** Oda za wahudumu > Ripoti: what the station gave out in a period and what of its items is left in the store. */
stationReport(filter: string, station: string): Observable<Response<StationReport>> {
  return this.http.get<Response<StationReport>>(`${this.barURL}/staffOrders/report/${filter}`, { params: { station } });
}

/** Oda za wahudumu > Ripoti > Kila store: each store given, sold, left (owner, 2026-12-07). */
storeLocationReport(filter: string): Observable<Response<StoreLocationReport>> {
  return this.http.get<Response<StoreLocationReport>>(`${this.barURL}/storeLocations/report/${filter}`);
}

/** Staff Sell keypad: forgot the code - picked by name, a manager approving; a one-time code + PIN comes back to show once. */
resetStaffCode(dto: { staffUid: string; username: string; password: string }): Observable<Response<{ name: string; staffCode: string; issuedPin: string }>> {
  return this.http.post<Response<{ name: string; staffCode: string; issuedPin: string }>>(`${this.barURL}/staffSell/resetCode`, dto);
}

/** Sales page: each staff member's takings for a day (yyyy-MM-dd) by payment method, and their unpaid bills. */
staffSalesSummary(date: string): Observable<Response<StaffSalesRow[]>> {
  return this.http.get<Response<StaffSalesRow[]>>(`${this.barURL}/staffSell/summary/${date}`);
}

/** Staff Sell: the staff member's cash and phone money to hand over, and what is paid this shift. */
staffHandover(staffCode: string): Observable<Response<StaffHandover>> {
  return this.http.get<Response<StaffHandover>>(`${this.barURL}/staffSell/handover/${encodeURIComponent(staffCode)}`);
}

/** Staff Sell: the staff member is ready to hand over; their unpaid bills are marked for the cashier. */
sendStaffHandover(staffCode: string): Observable<Response<number>> {
  return this.http.post<Response<number>>(`${this.barURL}/staffSell/handover/${encodeURIComponent(staffCode)}/send`, {});
}

/** Takes a sent handover back: the staff member's bills open up again. */
recallStaffHandover(staffCode: string): Observable<Response<number>> {
  return this.http.post<Response<number>>(`${this.barURL}/staffSell/handover/${encodeURIComponent(staffCode)}/recall`, {});
}

/** Sales: the cashier took one method's money - every listed bill in it is paid, or none if any changed. */
receiveStaffHandover(dto: { staffCode: string; method: string; bills: { uid: string; amount: number }[]; handedAmount?: number; note?: string }): Observable<Response<{ method: string; bills: number; amount: number; shortage?: number }>> {
  return this.http.post<Response<{ method: string; bills: number; amount: number; shortage?: number }>>(`${this.barURL}/staffSell/handover/receive`, dto);
}

/** Who a staff bill can be handed to: the branch's other staff, by name. [except] = the bill's staff (a staff session is left out by itself). */
staffColleagues(except?: string): Observable<Response<StaffColleague[]>> {
  return this.http.get<Response<StaffColleague[]>>(`${this.barURL}/staffSell/colleagues`, except ? { params: { except } } : {});
}

/** Hand an unpaid staff bill to another staff member - its commission goes with it. */
transferStaffBill(dto: { billUid: string; toStaffUid: string; reason?: string }): Observable<Response<SalesOpened>> {
  return this.http.post<Response<SalesOpened>>(`${this.barURL}/staffSell/transfer`, dto);
}

/** Jack Point: the games with each staff member's run, and the winners. */
jackPoints(): Observable<Response<{ jackPoints: import('./BarModel').JackPointGame[]; awards: JackPointAward[]; counts?: Record<string, number>; bonuses?: JackPointAward[]; bonusTotal?: number }>> {
  return this.http.get<Response<{ jackPoints: import('./BarModel').JackPointGame[]; awards: JackPointAward[]; counts?: Record<string, number>; bonuses?: JackPointAward[]; bonusTotal?: number }>>(`${this.barURL}/jackPoints`);
}

saveJackPoint(jp: JackPoint): Observable<Response<JackPoint>> {
  return this.http.post<Response<JackPoint>>(`${this.barURL}/jackPoints`, jp);
}

deleteJackPoint(uid: string): Observable<Response<boolean>> {
  return this.http.post<Response<boolean>>(`${this.barURL}/jackPoints/${uid}/delete`, {});
}

decideJackPointAward(uid: string, body: { approve: boolean; leaveFrom: string | null; note: string }): Observable<Response<JackPointAward>> {
  return this.http.post<Response<JackPointAward>>(`${this.barURL}/jackPoints/awards/${uid}/decide`, body);
}

/** Staff Sell: the staff member's own progress (code in the body - the logs mask it there). */
myJackPoint(staffCode: string): Observable<Response<{ games: JackPointProgress[]; awards: JackPointAward[] }>> {
  return this.http.post<Response<{ games: JackPointProgress[]; awards: JackPointAward[] }>>(`${this.barURL}/jackPoints/mine`, { staffCode }, { context: silent() });
}

/** Staff Sell: open a bill that belongs to the staff member, numbered from their code (K1-1, K1-2...). */
openStaffBill(dto: { staffCode: string; areaUid?: string }): Observable<Response<SalesOpened>> {
  return this.http.post<Response<SalesOpened>>(`${this.barURL}/staffSell/openBill`, dto);
}

/** The area a waiter serves (VIP...); blank = asked on every bill. */
setStaffArea(staffUid: string, areaUid: string): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/staff/${staffUid}/area`, { areaUid });
}

/** Ring lines up on an open bill; stock, buckets and the seller's commission move with it. */
addSaleItems(dto: { salesOpenedUID: string; items: { barServiceUID: string; quantity: number }[] }): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/addSaleItems`, dto);
}

/** Correct a store count: REMOVE for a reason, or COUNT to what was found. Units are in the smallest measure. */
adjustStock(dto: { barServiceUID: string; mode: 'REMOVE' | 'COUNT'; units: number; reason?: string; note?: string }): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/adjustStock`, dto);
}

findStockAdjustments(serviceUID: string, params: PageableParam): Observable<ResponsePage<any>> {
  return this.http.post<ResponsePage<any>>(`${this.barURL}/findStockAdjustments/${serviceUID}`, params);
}

/** Settle a bill in one or more payments; they must add up to the bill. A "deni" part names the credit customer. */
payBill(dto: { salesOpenedUID: string; payments: { method: string; amount: number; tendered?: number; customerUid?: string }[] }): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/payBill`, dto);
}

/* Suppliers, purchase orders, buying prices. */

findSuppliers(): Observable<ResponseList<any>> { return this.http.get<ResponseList<any>>(`${this.barURL}/suppliers`); }
findSupplierLedger(uid: string): Observable<Response<any>> { return this.http.get<Response<any>>(`${this.barURL}/suppliers/${uid}`); }
saveSupplier(body: any, uid?: string): Observable<Response<any>> { return this.http.post<Response<any>>(`${this.barURL}/suppliers${uid ? '/' + uid : ''}`, body); }
paySupplier(body: any): Observable<Response<any>> { return this.http.post<Response<any>>(`${this.barURL}/suppliers/pay`, body); }
findPurchaseOrders(): Observable<ResponseList<any>> { return this.http.get<ResponseList<any>>(`${this.barURL}/suppliers/orders/list`); }
findPurchaseOrder(uid: string): Observable<Response<any>> { return this.http.get<Response<any>>(`${this.barURL}/suppliers/orders/${uid}`); }
createPurchaseOrder(body: any): Observable<Response<any>> { return this.http.post<Response<any>>(`${this.barURL}/suppliers/orders`, body); }
receivePurchaseOrder(uid: string, body: any): Observable<Response<any>> { return this.http.post<Response<any>>(`${this.barURL}/suppliers/orders/${uid}/receive`, body); }
cancelPurchaseOrder(uid: string): Observable<Response<any>> { return this.http.post<Response<any>>(`${this.barURL}/suppliers/orders/${uid}/cancel`, {}); }
/** Each product's Manunuzi: saved, on order, delivered unpaid, free to spend. */
findManunuziBudget(): Observable<ResponseList<any>> { return this.http.get<ResponseList<any>>(`${this.barURL}/suppliers/budget`); }
findPurchasePrices(serviceUid: string): Observable<ResponseList<any>> { return this.http.get<ResponseList<any>>(`${this.barURL}/suppliers/prices/${serviceUid}`); }

/** Reports > Ofa na Punguzo for a period (DAY, WEEK, MONTH...). */
/** Ripoti > Asante (owner, 2026-12-15): thank-yous owed to each waiter. */
asanteSummary(days: number): Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/asante?days=${days}`);
}

asantePay(staffUid: string): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/asante/pay/${staffUid}`, {});
}

loyaltyReport(filter: string): Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/loyalty/report/${filter}`);
}

findGiveaways(filter: string): Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/reports/giveaways/${filter}`);
}

/* Offers (happy hour) and discounts. */

findPriceRules(): Observable<ResponseList<any>> {
  return this.http.get<ResponseList<any>>(`${this.barURL}/priceRules`);
}

/** The offers running right now - shown at the till. */
findPriceRulesNow(): Observable<ResponseList<any>> {
  return this.http.get<ResponseList<any>>(`${this.barURL}/priceRules/now`);
}

/** What a quantity of a product costs now, and why each offer does or does not apply. */
previewPriceRule(serviceUid: string, qty: number): Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/priceRules/preview`, { params: { serviceUid, qty } });
}

savePriceRule(body: any, uid?: string): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/priceRules${uid ? '/' + uid : ''}`, body);
}

deletePriceRule(uid: string): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/priceRules/${uid}/delete`, {});
}

/** A discount on an open bill: a percent or an amount, with the reason. */
discountBill(billUid: string, body: { percent?: number; amount?: number; reason: string }): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/bills/${billUid}/discount`, body);
}

/* Refunds - money back on a paid bill. */

requestRefund(body: { salesOpenedUID: string; lines: { barSalesUID: string; quantity: number }[]; method: string; reason: string }): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/refunds/request`, body);
}

findPendingRefunds(): Observable<ResponseList<any>> {
  return this.http.get<ResponseList<any>>(`${this.barURL}/refunds/pending`);
}

findRefunds(filter: string): Observable<ResponseList<any>> {
  return this.http.get<ResponseList<any>>(`${this.barURL}/refunds/list/${filter}`);
}

decideRefund(uid: string, approve: boolean, note?: string): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/refunds/${uid}/${approve ? 'approve' : 'reject'}`, approve ? {} : { note });
}

/** Registered customers with what is left of their offer - the Pay dialog's ofa row. */
findDebtCustomers(): Observable<ResponseList<DebtCustomer>> {
  return this.http.get<ResponseList<DebtCustomer>>(`${this.barURL}/debt/customers`);
}

/** Lines, payments, totals and who took the money - for the printed receipt. */
/** Bills noted "paid by phone" between two days (yyyy-MM-dd, inclusive). */
findPaymentNotes(from: string, to: string): Observable<ResponseList<PaymentNoteRow>> {
  return this.http.get<ResponseList<PaymentNoteRow>>(`${this.barURL}/paymentNotes`, { params: { from, to } });
}

/** "Paid by phone, from this name" on an unpaid bill; an empty method clears it. */
savePaymentNote(billUid: string, body: { method: string; payerName?: string; reference?: string; phone?: string; pin?: string }): Observable<Response<SalesOpened>> {
  return this.http.post<Response<SalesOpened>>(`${this.barURL}/bills/${billUid}/paymentNote`, body);
}

/** Customer loyalty: the branch rule (every till needs the bill amount). */
loyaltyRule(): Observable<Response<LoyaltyRule>> {
  return this.http.get<Response<LoyaltyRule>>(`${this.barURL}/loyalty/rule`, { context: silent() });
}

saveLoyaltyRule(rule: LoyaltyRule): Observable<Response<LoyaltyRule>> {
  return this.http.post<Response<LoyaltyRule>>(`${this.barURL}/loyalty/rule`, rule);
}

/** Whether this bill asks for the customer's code: the server adds up its lines against the rule. */
loyaltyWinners(): Observable<Response<{ customers: { customerUid: string; name: string; phone?: string; earned: number; used: number; left: number; grantedAt?: string; expiresAt?: string }[]; withOffer: number; totalLeft: number }>> {
  return this.http.get<Response<any>>(`${this.barURL}/loyalty/winners`, { context: silent() });
}

loyaltyAsk(billUid: string): Observable<Response<{ ask: boolean; enabled: boolean; minBill: number; total: number; customerName?: string | null; customerUid?: string | null; offerLeft?: number; offerNow?: number; toPay?: number; loyalty?: import('./BarModel').LoyaltyProgress }>> {
  return this.http.get<Response<{ ask: boolean; enabled: boolean; minBill: number; total: number; customerName?: string | null; customerUid?: string | null; offerLeft?: number; offerNow?: number; toPay?: number; loyalty?: import('./BarModel').LoyaltyProgress }>>(`${this.barURL}/loyalty/bills/${billUid}/ask`, { context: silent() });
}

/** The customer names themselves (phone + own PIN) - on a bill when billUid is given. Silent: the form words each refusal. */
loyaltyIdentify(body: { phone: string; pin: string }, billUid?: string): Observable<Response<LoyaltyCard>> {
  const url = billUid ? `${this.barURL}/loyalty/bills/${billUid}` : `${this.barURL}/loyalty/identify`;
  return this.http.post<Response<LoyaltyCard>>(url, body, { context: silent() });
}

loyaltyRegister(body: { name?: string; phone: string; pin: string }): Observable<Response<LoyaltyCard>> {
  return this.http.post<Response<LoyaltyCard>>(`${this.barURL}/loyalty/register`, body, { context: silent() });
}

resetCustomerPin(customerUid: string): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/loyalty/customers/${customerUid}/resetPin`, {});
}

/** Customers a bill can be noted to as ofa: names and what is left. */
noteCustomers(method: string): Observable<ResponseList<{ uid: string; name: string; left: number }>> {
  return this.http.get<ResponseList<{ uid: string; name: string; left: number }>>(`${this.barURL}/bills/noteCustomers`, { params: { method } });
}

findBillReceipt(billUid: string): Observable<Response<any>> {
  return this.http.get<Response<any>>(`${this.barURL}/findBillReceipt/${billUid}`);
}

/** Take some or all of one line off an unpaid bill - undone everywhere, recorded with the reason. */
removeBillLine(dto: { barSalesUID: string; quantity?: number; reason: string }): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/removeBillLine`, dto);
}

/** What was taken off bills in a period. */
billLineVoids(filter: string): Observable<ResponseList<any>> {
  return this.http.get<ResponseList<any>>(`${this.barURL}/billLineVoids/${filter}`);
}

/** A staff member's handover shortage - off their commission and the cashier's expected cash. */
recordStaffLoss(dto: { staffCode: string; expectedAmount: number; handedAmount: number; note?: string }): Observable<Response<any>> {
  return this.http.post<Response<any>>(`${this.barURL}/staffLoss`, dto);
}

/** Staff Sell orders that went onto bills offline and still need the supervisor to look them over. */
offlineUnreviewedOrders(): Observable<Response<StaffOrder[]>> {
  return this.http.get<Response<StaffOrder[]>>(`${this.barURL}/staffOrders/offlineUnreviewed`, { context: silent() });
}

reviewStaffOrder(orderUid: string): Observable<Response<StaffOrder>> {
  return this.http.post<Response<StaffOrder>>(`${this.barURL}/staffOrders/${orderUid}/review`, {});
}

/** COUNTER: a staff session as itself, for selling to customers at the counter on its own bills. */
counterSession(): Observable<{ token: string }> {
  return this.http.post<{ token: string }>(`${this.barURL}/staffSell/mySession`, {});
}
}

export interface StationReport {
  stations: string[];
  shown: string[];
  from: string;
  to: string;
  given: { orders: number; qty: number; value: number; lines: { name: string; qty: number; value: number }[] };
  /** stores: a keeper's own stores - then the lines are what is left there (owner, 2026-12-05). */
  store: { qty: number; costValue: number; sellValue: number; stores?: string[];
    lines: { name: string; qty: number; costValue: number; sellValue: number; canMake?: string; unitsPerPack?: number; packUnit?: string | null }[] };
}

export interface StoreLocationReportLine {
  serviceUid: string; name: string; opening: number; given: number; back: number; sold: number;
  counted: number; left: number; soldValue: number; unitsPerPack?: number; packUnit?: string | null;
}
export interface StoreLocationReportStore {
  uid: string; name: string; place?: string | null; keepers: string[];
  given: number; sold: number; left: number; soldValue: number; leftValue: number; lines: StoreLocationReportLine[];
}
export interface StoreLocationReport { from: string; to: string; mine: boolean; stores: StoreLocationReportStore[]; }
