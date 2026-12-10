
export interface BarStaffDTO{
  uid?: string;
  /** 4 digits, unique across all branches; left out on a new staff member, the system chooses one. On an edit only when changing it. */
  staffCode?: string;
  /** 4 digits, for signing in with the code; left out on a new staff member, the system gives a temporary one. On an edit only when changing it. */
  pin?: string;
  firstName?: string;
  middleName?:string;
  lastName?:string;
  dateOfBirth?:Date;
  phoneNumber?: string;
  barServiceUID?:string[];
  barCategory?:string;
  description?:string;
  gender?:string;
}
export interface BarStaffEntity{
  uid?: string;
  /** The area they serve (VIP...): their bills open there without asking. */
  areaUid?: string | null;
  /** Typed at Staff Sell and at sign-in: 4 digits (older staff: 3). Never shown; Manage Staff rows send only hasCode. */
  staffCode?: string;
  /** Whether they have a code (Manage Staff rows - the code itself is their secret). */
  hasCode?: boolean;
  /** Added without a code or PIN: they choose their own at their first sign-in. */
  mustSetCode?: boolean;
  /** The temporary PIN the system gave, only in the reply to adding them. */
  issuedPin?: string;
  firstName?: string;
  middleName?:string;
  lastName?:string;
  dateOfBirth?:Date;
  phoneNumber?: string;
  barCategory?:string;
  description?:string;
  gender?:string;
  /** Roles of the staff member's login (Manage Staff only); empty = plain staff. */
  roles?: string[];
}
export interface BarServiceDTO{
  uid? : string;
  serviceName?:string;
  serviceCode?: string;
  status?: string;
  description?:string;
  commissionType?:string;
  commissionValue?:number;
  category?: string;
  unit?: string;
  packUnit?: string;
  unitsPerPack?: number;
  kind?: string;
  stockSource?: string;
  stockSourceUid?: string;
  stockSourceName?: string;
  unitsPerSale?: number;
  sourceStockQuantity?: number;
  unitLadder?: any;
  saleUnitName?: string;
  saleUnitCount?: number;
  /** With a stock item as source: the other stock items one sale takes too (rice beside the fish). [] clears them. */
  extraIngredients?: { stockItemUid: string; saleUnitName?: string; saleUnitCount?: number; unitsPerSale?: number }[];
  buyingPrice?: number;
  stockQuantity?: number;
  lowStock?: boolean;
  trackStock?: boolean;
  price?:number;
  usageType?:string;
}

export interface BarServiceData{
  uid? : string;
  serviceName?:string;
  serviceCode?: string;
  status?: string;
  description?:string;
  commissionType?:string;
  commissionValue?:number;
  category?: string;
  unit?: string;
  packUnit?: string;
  unitsPerPack?: number;
  kind?: string;
  stockSource?: string;
  stockSourceUid?: string;
  stockSourceName?: string;
  unitsPerSale?: number;
  sourceStockQuantity?: number;
  unitLadder?: any;
  saleUnitName?: string;
  saleUnitCount?: number;
  buyingPrice?: number;
  stockQuantity?: number;
  lowStock?: boolean;
  trackStock?: boolean;
  price?:number;
  usageType?:string;
}
export interface CommissionDTO{
    uid?: number;
    barServiceUID?: string;
    staffPercent?:number;
    ownerPercent?:number;
    traPercent?:number;
    emergencyPercent?:number;
    totalPercent?:number;
    maintenancePercent?:number;
    otherPercent?:number;
    rentPercent?:number;
    loanPercent?:number;
    waterPercent?:number;
    lukuPercent?:number;
    stockPurchasePercent?:number;
    /** Mfumo, read-only (owner, 2026-12-10). */
    systemPercent?:number;
}
/**
 * One row of Setting > Commission: a service and its split (bucket fields
 * null/0 until set), with what one sold unit costs to buy, so the Stock
 * Purchase share can be filled in from the buying price.
 */
export interface ServiceCommissionRow extends CommissionDTO {
    serviceUid: string;
    serviceName: string;
    serviceCode?: string;
    commissionUid?: number | null;
    price?: number | null;
    /** Cost of one pack (a carton: 48000). */
    buyingPrice?: number | null;
    unitsPerPack?: number | null;
    /** Katoni, crate... may be null. */
    packUnit?: string | null;
    /** Bottle... */
    unit?: string | null;
    /** 1 unless the product draws from a stock item. */
    unitsPerSale?: number | null;
    /** Null unless drawn from a stock item. */
    stockSourceName?: string | null;
    /** buyingPrice * unitsPerSale / unitsPerPack, rounded; null without a buying price. */
    unitCost?: number | null;
    /** ceil(unitCost * 100 / price), at most 100; null when unknown. */
    suggestedStockPercent?: number | null;
}
export interface BarBookingDTO{
   uid?:string;
   customerName?:string;
   bookingDate?:Date;
   totalAmount?:number;
   amountPaid?:number;
   status?:string;
   servicesUID?:string[];
}

export interface BarSalesDTO{
  uid?:string;
  barStaffUID?:string;
  barServiceUID?:string[];
  paymentMethod?:string;
  salesOpenedUID?:string;
}

export interface BarServiceEntity{
  uid?: string;
  serviceName?: string;
  serviceCode?: string;
  status?: string;
  description?: string;
  commissionType?: string;
  commissionValue?: number;
  category?: string;
  unit?: string;
  packUnit?: string;
  unitsPerPack?: number;
  kind?: string;
  stockSource?: string;
  stockSourceUid?: string;
  stockSourceName?: string;
  unitsPerSale?: number;
  sourceStockQuantity?: number;
  unitLadder?: any;
  saleUnitName?: string;
  saleUnitCount?: number;
  buyingPrice?: number;
  stockQuantity?: number;
  lowStock?: boolean;
  trackStock?: boolean;
  price?: number;
  /** Kukata na kuhesabu: a raw item cut into pieces, and on a piece, the raw item it comes from. */
  cutSource?: boolean | null;
  cutFromUid?: string | null;
  cutMin?: number | null;
  cutMax?: number | null;
}
export interface SaleOpenedDTO {
     uid?: string;
    salesCode?: string;
    /** Where the customer sits (VIP, Garden...); blank = Kawaida. */
    areaUid?: string;
    paymentMethod?: string;
    paidAmount?:number;
    paymentStatus?:string;
    bill?:number;
}
export interface SalesOpened{
    uid?: string;
    /** The bodaboda who brought the customer: half the waiter's commission is his (owner, 2026-12-07). */
    referrerCode?: string | null;
    referrerName?: string | null;
    salesCode?: string;
    /** The area the bill is in (VIP...) and its name; none = Kawaida. */
    areaUid?: string | null;
    areaName?: string | null;
    /** Set on bills opened at Staff Sell - whose bill it is. */
    staffUid?: string;
    staffName?: string;
    staffCode?: string;
    /** Who opened it at the till (sign-in name, full name) - whose a bill with no staff member is. */
    openedBy?: string;
    openedByName?: string;
    /** "Paid by phone": how, from whose name, the reference - noted for the cashier, not a payment. */
    /** When the staff member sent this bill for handover from Staff Sell. */
    handoverSentAt?: string | null;
    paymentNoteMethod?: string | null;
    paymentNotePayer?: string | null;
    paymentNoteRef?: string | null;
    /** Ofa / deni note: the Madeni customer (their name is in paymentNotePayer). */
    paymentNoteCustomerUid?: string | null;
    /** The customer who typed their phone + PIN on this bill (it counts towards their reward). */
    loyaltyCustomerUid?: string | null;
    loyaltyCustomerName?: string | null;
    paymentMethod?: string;
    paidAmount?:number;
    paymentStatus?:string;
    bill?:number;
}

/** One bill noted "paid by phone" - Sales > Phone payments. */
export interface PaymentNoteRow {
    billUid: string;
    salesCode: string;
    method: string;
    payerName: string;
    reference?: string | null;
    notedAt: string;
    notedBy?: string;
    amount: number;
    owner?: string | null;
    paymentStatus: string;
    paidMethod?: string | null;
    paidAt?: string | null;
}

export interface StaffCommissionDTO {
   /** How it was paid out: cash, mpesa, tigopesa, airtelmoney, halopesa or bank. */
   method?: string;
     uid?:string;
     /** Paying a staff member's total over the filter's range instead of one day. */
     staffUid?: string;
     amount?: number;
     filterDate?:string;
     remainingAmount?:number;
     firstName?:string;
     middleName?:string;
     lastName?:string;
     filter?:string;
     weekDate?:string;
     descriptions?:string;
}

export interface StoreDTO {
    uid?: string;
    nameOfStore?:string;
    codeOfStore?:string;
    quantity?:number;
    barServiceEntityUID?:string;
    description?:string;
    openedDate?:string;
    closedDate?:string;
    status?:string;
    buyingPrice?:number;
    totalQuantityPrice?:number;
    usedQuantity?:number;
    notUsedQuantity?:number;
    openStoreUID?:string;
}
export interface Store {
    uid?: string;
    nameOfStore?:string;
    codeOfStore?:string;
    quantity?:number;
    description?:string;
    nameOfService?:string;
    codeOfService?:string;
    openedDate?:string;
    closedDate?:string;
    status?:string;
    buyingPrice?:number;
    totalQuantityPrice?:number;
    usedQuantity?:number;
    notUsedQuantity?:number;
    openedQuantity?:number;
    openStoreUID?:string;
}
export interface UserTableData {
  uid: string;
  username: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  roleName: string;
  branchName: string;
  /** True when their access has been revoked - they stay listed, they just
   *  cannot sign in. */
  isBlocked: boolean;
}

export interface SpendDTO {
   /** How it was paid out: cash, mpesa, tigopesa, airtelmoney, halopesa or bank. */
   method?: string;
   uid?: string;
   incomeExpensesUID?:string;
   amount?:number;
   description?:string;
}
/**
 * A recipe's Stock & Purchase pot (wali samaki = fish + rice), split by what
 * each stock item costs today: its part of the pot and of what is left.
 */
export interface IngredientShare {
   stockItemUid: string;
   name: string;
   percent: number;
   totalAmount: number;
   remainingAmount: number;
}
export interface PayStockAndPurchaseDTO {
   /** How it was paid out: cash, mpesa, tigopesa, airtelmoney, halopesa or bank. */
   method?: string;
   uid?: string;
   amount?:number;
   description?:string;
   weekDate:Date;
}

/** One delivery into the store. packs x unitsPerPack + looseUnits is what the count goes up by. */
export interface StockReceiptDTO {
  barServiceUID: string;
  packs?: number;
  looseUnits?: number;
  /** Price of one pack on this delivery (one unit, with no pack). */
  packPrice?: number;
  supplier?: string;
  note?: string;
}

/** The staff member behind a Staff Sell code. */
export interface StaffSellStaff {
    uid: string;
    staffCode: string;
    name: string;
    category?: string;
    /** /public/staffPhoto/... - the first is what customers see. */
    photo?: string | null;
    photos?: string[];
    /** The area they serve (VIP...): their bills open there without asking. */
    areaUid?: string | null;
    /** Zamu (owner, 2026-12-05): Naanza zamu / Namaliza zamu. */
    onDuty?: boolean;
}

/** Staff Sell summary: unpaid bills split cash / phone, and what is paid this shift. */
export interface StaffHandoverMethod {
    method: string;
    amount: number;
    bills: number;
}

export interface StaffHandover {
    staff: StaffSellStaff;
    since: string;
    /** When the staff member last sent their bills for handover; null = not sent. */
    sentAt?: string | null;
    open: {
        byMethod: StaffHandoverMethod[];
        total: number;
        bills: { uid: string; salesCode: string; amount: number; method: string; payer?: string | null; sentAt?: string | null; total?: number; offer?: number }[];
    };
    paid: { byMethod: StaffHandoverMethod[]; total: number };
}

/** One staff member's day on the Sales page. staff false = bills opened on the Sales page itself (no code is sent - it is secret). */
/** Someone a staff bill can be handed to (name only - codes are secret). */
export interface StaffColleague {
  uid: string;
  name: string;
  /** Already sent their handover - they cannot take a bill now. */
  handoverSent?: boolean;
}

export interface StaffSalesRow {
    staff: boolean;
    staffName: string | null;
    total: number;
    paidBills: number;
    byMethod: Record<string, number>;
    openBills: number;
    openAmount: number;
}

/** What a staff member wrote at Staff Sell, waiting on the supervisor. */
export interface StaffOrder {
    uid: string;
    salesOpenedUid: string;
    salesCode: string;
    staffUid: string;
    staffCode: string;
    staffName: string;
    /** DRAFT (still writing), SENT (with the supervisor), RECEIVED, REJECTED. */
    status: 'DRAFT' | 'SENT' | 'RECEIVED' | 'REJECTED';
    sentAt?: string;
    decidedAt?: string;
    decidedBy?: string;
    rejectReason?: string;
    /** COUNTER, CHEF, JUICE, BISS, SHISHER or POOL - who receives it; null = any. */
    station?: string | null;
    /** The counter / store the waiter chose - only its keepers see the order (owner, 2026-12-07). */
    storeLocationUid?: string | null;
    storeName?: string | null;
    /** A change (Badilisho): the waiter brings something back and takes something else. */
    exchange?: boolean;
    /** For a change, in words: "Castle Lite x1 -> Serengeti Lite x1". */
    exchangeNote?: string | null;
    lines: StaffOrderLine[];
}

export interface StaffOrderLine {
    uid: string;
    barServiceUid: string;
    serviceName: string;
    quantity: number;
    unitPrice: number;
    /** COLD / WARM as the customer asked; null = not said. */
    serving?: 'COLD' | 'WARM' | null;
    /** On a change: the bill line this one brings back. Null = an item to hand out. */
    returnOfSalesUid?: string | null;
}

/** A customer who drinks on credit, with what they owe (Madeni). */
export interface DebtCustomer {
  uid: string;
  name: string;
  phone: string;
  /** The customer set their own PIN (for ofa, deni and loyalty at the till). */
  hasPin?: boolean;
  /** Ofa earned by loyalty and not yet used. */
  rewardLeft?: number;
  note?: string | null;
  /** The most they may owe; 0 = not set yet, so nothing goes on credit. */
  creditLimit: number;
  balance: number;
  /** How much more can go on credit now. */
  available: number;
  owedSince?: string | null;
  daysOwed?: number | null;
  registeredAt?: string | null;
  /** Drinks given free each month (ofa); what is used and left of it this month. */
  monthlyOffer?: number;
  offerUsed?: number;
  offerLeft?: number;
}

/** One line of a customer's account. */
export interface DebtEntry {
  uid: string;
  kind: 'CHARGE' | 'PAYMENT' | 'WRITE_OFF';
  amount: number;
  billCode?: string | null;
  method?: string | null;
  note?: string | null;
  entryBy: string;
  entryByName?: string | null;
  entryAt: string;
}

export interface DebtReport {
  charged: number;
  paid: number;
  writtenOff: number;
  owedNow: number;
  lines: { uid: string; customerUid: string; customerName: string; kind: DebtEntry['kind']; amount: number; billCode?: string; method?: string; note?: string; by: string; at: string }[];
}

/** Jack Point: the waiters' game - commission over a weekly target for so many weeks in a row wins the reward. */
export type JackPeriod = 'DAY' | 'WEEK' | 'MONTH';

/** One game on the Jack Point page, with how it stands. */
export interface JackPointGame {
  jackPoint: JackPoint;
  progress: JackPointProgress[];
  /** RUNNING (on and started), UPCOMING (starts later) or OFF. */
  state?: 'RUNNING' | 'UPCOMING' | 'OFF';
  winners?: number;
  waiting?: number;
  currentFrom?: string;
  currentTo?: string;
}

export interface JackPoint {
  uid?: string;
  name: string;
  weeklyTarget: number;
  weeks: number;
  /** DAY, WEEK or MONTH: one round of the game (missing = WEEK). */
  period?: JackPeriod;
  /** yyyy-MM-dd; the backend moves it to the start of that round (Monday, the 1st). */
  startDate: string;
  leaveDays: number;
  bonusAmount: number;
  rewardNote?: string | null;
  enabled: boolean;
  /** Bonus straight onto the commission when they qualify (no approval for the money). */
  autoBonus?: boolean | null;
  /** How the game works, in the boss's words. */
  description?: string | null;
}

/** Where one staff member stands on a game. */
export interface JackPointProgress {
  jackPointUid: string;
  staffUid?: string;
  staffName?: string;
  name?: string;
  /** Finished weeks in a row at or over the target. */
  streak: number;
  weeks: number;
  weeklyTarget: number;
  thisWeek: number;
  period?: JackPeriod;
  started: boolean;
  leaveDays?: number;
  bonusAmount?: number;
  rewardNote?: string | null;
  description?: string | null;
}

/** A win: QUALIFIED (found, waiting), APPROVED or REJECTED. */
export interface JackPointAward {
  uid: string;
  jackPointUid: string;
  jackPointName: string;
  staffUid: string;
  staffName: string;
  weekFrom: string;
  weekTo: string;
  /** Last day of the run. */
  runEnd?: string;
  period?: JackPeriod | null;
  commissionTotal: number;
  status: 'QUALIFIED' | 'APPROVED' | 'REJECTED';
  leaveDays?: number | null;
  bonusAmount?: number | null;
  rewardNote?: string | null;
  leaveFrom?: string | null;
  decisionNote?: string | null;
  decidedByName?: string | null;
  decidedAt?: string | null;
  /** When the bonus went onto the commission. */
  bonusPaidAt?: string | null;
}

/** The branch's loyalty rule: bills of at least minBill, billsNeeded of them within periodDays, earn rewardAmount as ofa. */
export interface LoyaltyRule {
  enabled: boolean;
  minBill: number;
  billsNeeded: number;
  periodDays: number;
  rewardAmount: number;
  setAt?: string | null;
}

/** A customer once they typed their phone + PIN: no phone, no PIN. */
/** Bills counted for the customer this month, and their big unpaid ones (they count once paid). */
export interface LoyaltyProgress { enabled: boolean; visits: number; needed: number; rewardLeft: number; waiting?: number }

export interface LoyaltyCard {
  uid: string;
  name: string;
  offerLeft: number;
  creditLeft: number;
  loyalty: LoyaltyProgress;
  /** On a bill: the offer that comes off it by itself, and what is left to pay. */
  offerNow?: number;
  toPay?: number;
}
