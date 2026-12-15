import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { environment } from '../Utils/enviroments/environment';
import { BrandWord } from '../Utils/component/brand-word/brand-word';

interface MenuItem { uid: string; name: string; price: number; category?: string | null; description?: string | null; available?: boolean; offerPrice?: number | null; offerName?: string | null; }
interface Info { wifiName?: string; wifiPassword?: string; hours?: string; phone?: string; note?: string; payMpesa?: string; payTigo?: string; payAirtel?: string; payHalo?: string; payBank?: string; }
/** A waiter the customer can call by photo (owner, 2026-11-12). */
interface Waiter { uid: string; name: string; photo?: string | null; photos?: string[] | null; nickname?: string | null; instagram?: string | null; tiktok?: string | null; facebook?: string | null; }
interface TableView { tableName: string; tableNumber: number; branchName?: string; areaName?: string | null; menu: MenuItem[]; info?: Info; bill?: { code: string; staffName?: string | null; staffOnDuty?: boolean | null; open: boolean } | null; waiters?: Waiter[] | null; }
interface BillCopy { code: string; staffName?: string; status: 'PENDING' | 'PAID' | string; lines: { name: string; qty: number; price: number; total: number; offer?: string | null }[]; total: number; paid: number; toPay: number; }
interface Card { name?: string; lines: { label: string; value: string }[]; }
interface OrderLine { name: string; qty: number; price: number; serving?: Serving | null; }
type Serving = 'COLD' | 'WARM';
/** Asked baridi / moto like the waiters' picker: everything but food, shisha, pool and juice. */
const NO_SERVING = ['FOOD', 'SHISHA', 'POOL', 'JUICE'];
interface TableOrder { uid: string; status: 'PENDING' | 'ACCEPTED' | 'REJECTED'; total: number; lines: OrderLine[]; staffName?: string; rejectReason?: string; }

interface QuizView {
  game: { title: string; prize?: string | null; status: 'READY' | 'LIVE' | 'ENDED'; total: number; index: number; seconds: number; winnerName?: string | null; winnerTable?: string | null } | null;
  question?: { uid: string; text: string; options: string[]; category?: string; endsInMs: number; open: boolean; correct?: number | null; answered: number; myChoice?: number; myPoints?: number };
  leaders?: { name: string; table: string; points: number; right: number }[];
  me?: { name?: string; points?: number; rank?: number };
}

type Lang = 'sw' | 'en';
/** The window's own words in Swahili and English (owner, 2026-11-09: visitors and tourists). */
const T: Record<string, [string, string]> = {
  loading: ['Inafungua menyu…', 'Opening the menu…'],
  deadTitle: ['Kadi hii haifanyi kazi', 'This card no longer works'],
  deadText: ['QR hii imebadilishwa au meza imeondolewa. Mwombe mhudumu akusaidie.', 'This QR was replaced or the table removed. Please ask a waiter.'],
  offTitle: ['Hakuna mtandao', 'No connection'],
  offText: ['Hatukuweza kufungua menyu. Hakikisha una internet kisha jaribu tena.', 'Could not open the menu. Check your internet and try again.'],
  retry: ['Jaribu tena', 'Try again'],
  welcome: ['Karibu', 'Welcome'],
  youAt: ['Uko', 'You are at'],
  sub: ['Angalia menyu, agiza, au mwite mhudumu.', 'See the menu, order, or call a waiter.'],
  yourWaiter: ['Mhudumu wako', 'Your waiter'],
  onDuty: ['Yupo kazini', 'On duty'],
  offDuty: ['Yuko nje ya zamu', 'Off duty'],
  callWaiter: ['Mwite mhudumu', 'Call waiter'], called: ['Ameitwa', 'Called'],
  askBill: ['Omba bill', 'Ask for bill'], billAsked: ['Imeombwa', 'Requested'],
  billTitle: ['Bill yako', 'Your bill'], free: ['Bure', 'Free'],
  yourBill: ['Bill yako', 'Your bill'], billSub: ['Agiza zaidi hapa - inaingia kwenye bill yako na kwa mhudumu wako.', 'Order more here - it goes on your bill and to your waiter.'],
  billClosed: ['Bill hii imelipwa - asante! Kuagiza tena, mwombe mhudumu bill mpya.', 'This bill is paid - thank you! To order again, ask for a new bill.'],
  seeMyBill: ['Angalia bill', 'See bill'],
  services: ['Huduma', 'Services'], addServices: ['Ongeza huduma', 'Add services'],
  billOrderSent: ['Oda imetumwa - mhudumu wako ameiona na inaandaliwa.', 'Order sent - your waiter has it and it is being prepared.'], billText: ['Andika namba ya bill yako (iko kwenye bill au muulize mhudumu), mfano MK-1.', 'Type your bill number (on the bill, or ask your waiter), e.g. MK-1.'],
  billNo: ['Namba ya bill, mfano MK-1', 'Bill number, e.g. MK-1'], seeBill: ['Angalia bill', 'See bill'],
  noBillNo: ['Sijui namba - mwite mhudumu', "I don't know it - call the waiter"], billNotFound: ['Bill hiyo haipo. Hakikisha namba, au mwite mhudumu.', 'No such bill. Check the number, or call the waiter.'],
  billWaiter: ['Mhudumu', 'Waiter'], billPaidAll: ['Imelipwa yote - asante!', 'Fully paid - thank you!'], billPaidSoFar: ['Umelipa', 'Paid'],
  billToPay: ['Kiasi cha kulipa', 'To pay'], billWaiterTold: ['Mhudumu wako amejulishwa unataka bill.', 'Your waiter has been told you want the bill.'],
  billEmpty: ['Bado hakuna kilichowekwa kwenye bill hii.', 'Nothing is on this bill yet.'], payNow: ['Lipa sasa', 'Pay now'], otherBill: ['Angalia bill nyingine', 'Another bill'],
  pay: ['Lipa', 'Pay'], feedback: ['Toa maoni', 'Feedback'], points: ['Pointi zangu', 'My points'],
  search: ['Tafuta kinywaji au chakula', 'Search drinks or food'], all: ['Zote', 'All'],
  soldOut: ['Kimeisha', 'Sold out'], offer: ['Ofa', 'Offer'], add: ['Ongeza', 'Add'],
  none: ['Menyu bado haijawekwa.', 'The menu is not set up yet.'], noMatch: ['Hakuna kinacholingana.', 'Nothing matches.'],
  cart: ['Agiza', 'Order'], cartTitle: ['Oda yako', 'Your order'], note: ['Maelezo (si lazima), mfano "baridi sana"', 'Note (optional), e.g. "very cold"'],
  cold: ['Baridi', 'Cold'], warm: ['Moto', 'Warm'],
  sendOrder: ['Tuma oda', 'Send order'], sending: ['Inatuma…', 'Sending…'], total: ['Jumla', 'Total'],
  myOrders: ['Oda zako', 'Your orders'], stPending: ['Inasubiri kupokelewa', 'Waiting to be taken'],
  stAccepted: ['Imepokelewa', 'Taken'], stRejected: ['Imekataliwa', 'Declined'], by: ['na', 'by'],
  orderSent: ['Oda imetumwa - mhudumu ataipokea sasa hivi.', 'Order sent - a waiter will take it now.'],
  waiterOk: ['Mhudumu amejulishwa - anakuja.', 'A waiter is on the way.'],
  billOk: ['Bill yako inaandaliwa - mhudumu ataileta.', 'Your bill is being prepared.'],
  tooSoon: ['Tayari umeita - subiri kidogo.', 'Already called - please wait a moment.'],
  failed: ['Haikufanikiwa, jaribu tena.', 'That did not work, try again.'], offline: ['Hakuna mtandao - jaribu tena.', 'No connection - try again.'],
  tooMany: ['Umetuma mara nyingi - jaribu baadaye.', 'Too many tries - try later.'],
  info: ['Taarifa', 'Info'], wifi: ['WiFi', 'WiFi'], password: ['Password', 'Password'], hours: ['Saa', 'Hours'], phone: ['Simu', 'Phone'],
  payTitle: ['Lipa bar moja kwa moja', 'Pay the bar directly'],
  payText: ['Lipa kwa namba hizi, kisha bonyeza "Nimelipa" ili cashier ahakiki.', 'Pay to these numbers, then tap "I have paid" so the cashier can check.'],
  noPay: ['Bar hii bado haijaweka namba za malipo - mwombe mhudumu.', 'This bar has not set payment numbers yet - ask a waiter.'],
  method: ['Njia', 'Method'], name: ['Jina', 'Name'], ref: ['Kumbukumbu ya muamala (ref)', 'Transaction reference'], amount: ['Kiasi (Tsh)', 'Amount (Tsh)'],
  refNeeded: ['Andika kumbukumbu ya muamala (ref) kutoka kwenye SMS ya malipo.', 'Write the transaction reference from the payment SMS.'],
  refUsed: ['Kumbukumbu hii (ref) imeshatumika. Angalia SMS yako tena.', 'This reference was already used. Check your SMS again.'],
  billAlreadyPaid: ['Bill hii imeshalipwa - asante!', 'This bill is already paid - thank you!'],
  claimPending: ['Tumepokea - cashier anahakiki malipo yako...', 'Received - the cashier is checking your payment...'],
  claimOk: ['Malipo yamethibitishwa. Asante!', 'Payment confirmed. Thank you!'],
  claimNo: ['Malipo hayajathibitishwa', 'Payment not confirmed'],
  // Asante (owner, 2026-12-15): a thank-you for the waiter, to the bar's Lipa Namba.
  asanteDoor: ['Mpe {name} asante', 'Thank {name}'], asanteDoorSub: ['Kwa simu, kupitia Lipa Namba ya bar', 'By phone, to the bar\'s pay number'],
  asanteTitle: ['Mpe {name} asante 🙏', 'Thank {name} 🙏'],
  asanteText: ['Umefurahia huduma? Tuma asante kwa Lipa Namba ya bar, kisha bonyeza "Nimetuma asante". Cashier akihakiki, {name} anaipata yote.', 'Enjoyed the service? Send a thank-you to the bar\'s pay number, then tap "I sent it". Once the cashier checks, {name} gets all of it.'],
  asanteOther: ['Kiasi kingine', 'Other amount'], asanteSend: ['Nimetuma asante', 'I sent it'],
  asanteOk: ['Asante! Cashier anahakiki, kisha {name} ataipata.', 'Thank you! The cashier will check, then {name} gets it.'],
  asanteAmount: ['Chagua kiasi (kuanzia Tsh 500)', 'Pick an amount (from Tsh 500)'], noWaiter: ['Bado hakuna mhudumu wa meza hii.', 'This table has no waiter yet.'],
  asantePending: ['Tumepokea - cashier anahakiki asante yako...', 'Received - the cashier is checking your thank-you...'],
  asanteDone: ['Asante imemfikia {name}. Asante sana!', 'Your thank-you reached {name}. Thank you!'],
  asanteNo: ['Asante haijathibitishwa', 'Thank-you not confirmed'],
  forBill: ['Kwa bill', 'For bill'],
  iPaid: ['Nimelipa', 'I have paid'], paidOk: ['Asante! Cashier atahakiki malipo yako.', 'Thank you! The cashier will check your payment.'],
  fbTitle: ['Toa maoni', 'Feedback'], fbText: ['Ujumbe wako unamfikia meneja moja kwa moja.', 'Your message goes straight to the manager.'],
  praise: ['Pongezi', 'Praise'], complaint: ['Malalamiko', 'Complaint'], question: ['Swali', 'Question'], advice: ['Ushauri', 'Advice'],
  service: ['Huduma', 'Service'], rateWaiter: ['Mpime', 'Rate'], write: ['Andika hapa…', 'Write here…'],
  nameOpt: ['Jina (si lazima)', 'Name (optional)'], phoneOpt: ['Simu (si lazima)', 'Phone (optional)'], send: ['Tuma', 'Send'],
  fbOk: ['Asante! Ujumbe wako umemfikia meneja.', 'Thank you! Your message reached the manager.'],
  cardTitle: ['Pointi zangu', 'My points'], cardText: ['Weka namba ya simu na PIN uliyosajiliwa nayo bar hii.', 'Enter the phone number and PIN you registered with this bar.'],
  phoneNo: ['Namba ya simu', 'Phone number'], check: ['Angalia', 'Check'], checking: ['Inaangalia…', 'Checking…'],
  hello: ['Karibu', 'Hello'], other: ['Angalia namba nyingine', 'Check another number'],
  badPin: ['Namba au PIN si sahihi.', 'Wrong number or PIN.'], locked: ['Umekosea mara nyingi - jaribu baada ya dakika 15.', 'Too many wrong tries - try again in 15 minutes.'],
  close: ['Funga', 'Close'],
  sendBig: ['Tuma oda', 'Send order'], toYourWaiter: ['kwa mhudumu wako', 'to your waiter'],
  moveBill: ['Hamisha bill kwa mhudumu mwingine', 'Move the bill to another waiter'],
  moveHandover: ['Bill hii iko kwenye makabidhiano - mwambie mhudumu wako aitoe kwanza.', 'This bill is in a handover - ask your waiter to take it back first.'],
  moveSame: ['Huyo ndiye mhudumu wako tayari.', 'That is already your waiter.'], moveBusyTag: ['Amekabidhi', 'Handed over'],
  moveShort: ['Hamisha bill', 'Move bill'],
  moveTitle: ['Hamisha bill', 'Move the bill'], moveText: ['Gusa picha ya mhudumu unayemtaka ahudumie bill yako.', 'Tap the waiter you want to serve your bill.'],
  moveAsk: ['Hamisha bill yako kwa', 'Move your bill to'], moveYes: ['Ndiyo, hamisha', 'Yes, move it'], moveBack: ['Chagua mwingine', 'Pick another'],
  moveDone: ['Bill imehamishiwa kwa', 'The bill now goes to'], moveTooSoon: ['Umehamisha sasa hivi - subiri dakika 2.', 'Just moved - wait 2 minutes.'],
  moveBusy: ['Mhudumu huyo hawezi kupokea bill sasa - chagua mwingine.', 'That waiter cannot take a bill now - pick another.'],
  moveNone: ['Hakuna mhudumu mwingine kazini sasa hivi.', 'No other waiter on duty right now.'],
  notSentYet: ['Bado haijatumwa', 'Not sent yet'],
  chooseServing: ['Unataka baridi au moto?', 'Cold or warm?'], howMany: ['Ngapi?', 'How many?'],
  putOnBill: ['Weka kwenye bill', 'Add to bill'], added: ['Imewekwa - endelea kuchagua, au tuma oda.', 'Added - keep choosing, or send the order.'],
  sendToWaiter: ['Tuma oda kwa mhudumu wako', 'Send the order to your waiter'], tapToChoose: ['Gusa kinywaji au chakula kuchagua', 'Tap a drink or dish to choose'],
  myBill: ['Bill yangu', 'My bill'], myBillSub: ['Angalia ulichoagiza na kiasi', 'See what you ordered and the amount'],
  addSub: ['Vinywaji, chakula na zaidi', 'Drinks, food and more'],
  quizDoor: ['Burudani', 'Fun & games'], quizDoorSub: ['Chemsha bongo - jibu ushinde zawadi', 'Quiz - answer and win a prize'],
  quizLive: ['LIVE', 'LIVE'], quizName: ['Jina lako (litaonekana kwenye TV)', 'Your name (shown on the TV)'],
  quizJoin: ['Ingia kwenye mchezo', 'Join the game'], quizWait: ['Subiri swali linalofuata…', 'Wait for the next question…'],
  quizQ: ['Swali', 'Question'], quizSent: ['Jibu limepokelewa - subiri muda uishe', 'Answer received - wait for the time to end'],
  quizRight: ['Sahihi! +{p} pt', 'Correct! +{p} pt'], quizWrong: ['Si sahihi', 'Wrong'], quizNoAnswer: ['Hukujibu swali hili', 'You did not answer this one'],
  quizTimeUp: ['Muda umekwisha', 'Time is up'], quizLeaders: ['Wanaoongoza', 'Leaderboard'], quizYou: ['Wewe', 'You'],
  quizEnded: ['Mchezo umeisha', 'Game over'], quizWinner: ['Mshindi', 'Winner'], quizPrize: ['Zawadi', 'Prize'],
  quizNotYet: ['Mchezo utaanza punde', 'The game starts soon'], quizNameErr: ['Andika jina la herufi 2 hadi 20', 'Type a name of 2 to 20 letters'],
  callWaiterShort: ['Mhudumu', 'Waiter'], feedbackShort: ['Maoni', 'Feedback'], pointsShort: ['Pointi', 'Points'],
  back: ['Rudi', 'Back'], pickGroup: ['Chagua unachotaka:', 'What would you like?'], kinds: ['aina', 'kinds'],
  pickWaiter: ['Mwite nani?', 'Call whom?'], pickWaiterText: ['Gusa picha ya mhudumu unayemtaka, au Yeyote.', "Tap the waiter you want, or Anyone."],
  anyone: ['Yeyote', 'Anyone'], profileTitle: ['Mhudumu wako', 'Your waiter'], profileCall: ['Mwite', 'Call'], profileBack: ['Rudi', 'Back'], profileNoPhotos: ['Hajaweka picha bado.', 'No pictures yet.'], followMe: ['Mfuate', 'Follow'], followIg: ['Mfuate kwenye Instagram', 'Follow on Instagram'], openingIg: ['Inafungua Instagram ya mhudumu wako...', 'Opening your waiter\'s Instagram...'], seeProfile: ['Gusa picha kuona wasifu wake.', 'Tap the picture to see their profile.'], waiterNamedOk: ['amejulishwa - anakuja.', 'has been told - on the way.'],
};
const CATEGORY: Record<string, [string, string]> = { DRINK: ['Vinywaji', 'Drinks'], FOOD: ['Chakula', 'Food'], SHISHA: ['Shisha', 'Shisha'], POOL: ['Pool', 'Pool'], JUICE: ['Juisi', 'Juice'] };

/**
 * The customers' window (owner, 2026-11-09): what a phone opens after
 * scanning a table's QR card - no app, no login, the table token is the key.
 * Menu with prices, sold-out and offers; order (a waiter takes it); call the
 * waiter or ask for the bill; pay the bar's own numbers and say so; feedback;
 * points; the bar's info; Swahili or English.
 */
@Component({
  selector: 'app-customer-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, FormsModule, BrandWord],
  templateUrl: './customer-table.html',
  styleUrl: './customer-table.css',
})
export class CustomerTable {
  /** No interceptors: no login token, no sign-in redirect, no loader - and quicker. */
  private readonly http = new HttpClient(inject(HttpBackend));
  private readonly token = inject(ActivatedRoute).snapshot.paramMap.get('token') ?? '';

  readonly lang = signal<Lang>(this.savedLang());
  readonly view = signal<TableView | null>(null);
  readonly state = signal<'loading' | 'ready' | 'missing' | 'offline'>('loading');
  readonly search = signal('');
  readonly category = signal<string>('ALL');
  readonly called = signal<Record<string, boolean>>({});
  readonly sheet = signal<'none' | 'feedback' | 'card' | 'cart' | 'pay' | 'bill' | 'waiter' | 'item' | 'move' | 'quiz' | 'profile' | 'asante'>('none');
  /** The waiter whose profile is open (bill QR, owner 2026-12-07). */
  readonly profileOf = signal<Waiter | null>(null);
  /** The bill the customer looked up by its number (owner, 2026-11-10). */
  readonly bill = signal<BillCopy | null>(null);
  readonly billError = signal('');
  billCode = '';
  readonly sending = signal(false);
  readonly notice = signal('');
  readonly cart = signal<Record<string, number>>({});
  readonly orders = signal<TableOrder[]>([]);
  readonly waiter = signal<string | null>(null);
  /** Zamu as the waiter set it: true at work, false off, null never set (owner, 2026-12-05). */
  readonly waiterOnDuty = signal<boolean | null>(null);
  readonly card = signal<Card | null>(null);
  readonly cardError = signal('');
  orderNote = '';
  fbKind = 'PRAISE';
  fbRating = 0;
  fbMessage = '';
  fbName = '';
  fbPhone = '';
  cardPhone = '';
  cardPin = '';
  payMethod = '';
  payName = '';
  payRef = '';
  payAmount = '';
  /** The customer's last "Nimelipa", watched until the cashier answers (owner, 2026-11-11). */
  readonly claim = signal<{ uid: string; status: 'PENDING' | 'CONFIRMED' | 'REJECTED'; reason?: string | null; amount?: number | null; billCode?: string | null; kind?: string | null; staffName?: string | null } | null>(null);
  readonly asanteChips = [1000, 2000, 5000, 10000];
  readonly asanteErr = signal('');
  private claimTimer: ReturnType<typeof setInterval> | null = null;
  readonly kinds = ['PRAISE', 'COMPLAINT', 'QUESTION', 'ADVICE'];
  private ordersTimer: ReturnType<typeof setInterval> | null = null;

  readonly categories = computed(() => {
    const seen = new Set((this.view()?.menu ?? []).map((m) => m.category || 'OTHER'));
    return ['DRINK', 'FOOD', 'JUICE', 'SHISHA', 'POOL', 'OTHER'].filter((c) => seen.has(c));
  });

  readonly groups = computed(() => {
    const q = this.search().trim().toLowerCase();
    const cat = this.category();
    const items = (this.view()?.menu ?? []).filter((m) =>
      (cat === 'ALL' || (m.category || 'OTHER') === cat) &&
      (!q || m.name.toLowerCase().includes(q) || (m.description ?? '').toLowerCase().includes(q)));
    return this.categories()
      .map((c) => ({ key: c, items: items.filter((m) => (m.category || 'OTHER') === c) }))
      .filter((g) => g.items.length > 0);
  });

  readonly cartLines = computed(() => {
    const menu = new Map((this.view()?.menu ?? []).map((m) => [m.uid, m]));
    return Object.entries(this.cart()).filter(([, q]) => q > 0)
      .map(([key, qty]) => {
        const [uid, s] = key.split('|');
        return { key, item: menu.get(uid)!, qty, serving: (s || null) as Serving | null };
      }).filter((l) => !!l.item);
  });
  readonly cartCount = computed(() => this.cartLines().reduce((n, l) => n + l.qty, 0));
  readonly cartTotal = computed(() => this.cartLines().reduce((n, l) => n + l.qty * this.unit(l.item), 0));

  readonly payNumbers = computed(() => {
    const i = this.view()?.info ?? {};
    return ([['M-Pesa', i.payMpesa], ['Tigo Pesa', i.payTigo], ['Airtel Money', i.payAirtel], ['HaloPesa', i.payHalo], ['Benki', i.payBank]] as [string, string | undefined][])
      .filter(([, v]) => !!v && v.trim()).map(([k, v]) => ({ method: k, number: v! }));
  });

  constructor() {
    this.load();
    this.loadOrders();
    this.ordersTimer = setInterval(() => this.loadOrders(), 20_000);
    // Burudani: every 15 s on the home (the door shows a game is on), every 2 s while it is open.
    this.loadQuiz();
    let tick = 0;
    this.quizTimer = setInterval(() => {
      tick++;
      if (this.sheet() === 'quiz' || tick % 8 === 0) this.loadQuiz();
      this.quizLeft.set(Math.max(0, Math.ceil((this.quizDeadline - Date.now()) / 1000)));
    }, 2000);
    const countdown = setInterval(() => this.quizLeft.set(Math.max(0, Math.ceil((this.quizDeadline - Date.now()) / 1000))), 500);
    inject(DestroyRef).onDestroy(() => {
      if (this.quizTimer) clearInterval(this.quizTimer);
      clearInterval(countdown);
      if (this.ordersTimer) clearInterval(this.ordersTimer);
      if (this.claimTimer) clearInterval(this.claimTimer);
    });
    try {
      const last = localStorage.getItem('meza.claim.' + this.token);
      if (last) this.watchClaim(last);
    } catch { /* private mode */ }
  }

  t(key: string): string {
    const pair = T[key];
    return pair ? pair[this.lang() === 'en' ? 1 : 0] : key;
  }

  catIcon(c: string): string {
    return ({ DRINK: '🍺', FOOD: '🍗', JUICE: '🧃', SHISHA: '💨', POOL: '🎱' } as Record<string, string>)[c] ?? '✨';
  }

  countIn(c: string): number {
    return (this.view()?.menu ?? []).filter((m) => (m.category || 'OTHER') === c && m.available !== false).length;
  }

  /** The menu starts with its groups as big tiles, not every drink at once (owner, 2026-11-21). */
  readonly pickingGroup = computed(() => this.category() === 'ALL' && !this.search().trim() && this.categories().length > 1);

  pickCategory(c: string): void {
    this.category.set(c);
    this.search.set('');
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 30);
  }

  closeMenu(): void {
    this.showMenu.set(false);
    this.category.set('ALL');
    this.search.set('');
    setTimeout(() => window.scrollTo({ top: 0 }), 30);
  }

  /** The bill's lines with the same item put together: 5 × Safari, not five rows (owner, 2026-11-21). */
  readonly billLines = computed(() => {
    const out = new Map<string, { name: string; qty: number; total: number; offer?: string | null }>();
    for (const l of this.bill()?.lines ?? []) {
      const k = l.name + '|' + l.price + '|' + (l.offer ?? '');
      const g = out.get(k);
      if (g) { g.qty += l.qty; g.total += l.total; } else out.set(k, { name: l.name, qty: l.qty, total: l.total, offer: l.offer });
    }
    return [...out.values()];
  });

  label(c: string): string {
    const pair = CATEGORY[c];
    return pair ? pair[this.lang() === 'en' ? 1 : 0] : (this.lang() === 'en' ? 'Other' : 'Mengineyo');
  }

  kindLabel(k: string): string {
    return this.t(k.toLowerCase());
  }

  setLang(l: Lang): void {
    this.lang.set(l);
    try { localStorage.setItem('meza.lang', l); } catch { /* private mode */ }
  }

  private savedLang(): Lang {
    try { return localStorage.getItem('meza.lang') === 'en' ? 'en' : 'sw'; } catch { return 'sw'; }
  }

  private url(path = ''): string {
    return `${environment.baseApiUrl}/public/table/${encodeURIComponent(this.token)}${path}`;
  }

  load(): void {
    this.state.set('loading');
    this.http.get<{ data?: TableView }>(this.url()).subscribe({
      next: (res) => {
        if (res?.data) {
          this.view.set(res.data);
          this.state.set('ready');
          if (res.data.bill) this.loadMyBill(false);
          this.openIgOnce();
        } else {
          this.state.set('missing');
        }
      },
      error: () => this.state.set('offline'),
    });
  }

  /** A bill's own window (its QR): the bill, always at hand (owner, 2026-11-10). */
  readonly billMode = computed(() => !!this.view()?.bill);
  readonly billOpen = computed(() => {
    const b = this.bill();
    return this.billMode() && (b ? b.status === 'PENDING' : !!this.view()?.bill?.open);
  });

  /** A bill's window: the menu is shown once "Huduma" is tapped. */
  readonly showMenu = signal(false);

  openMenu(): void {
    this.sheet.set('none');
    this.showMenu.set(true);
    this.category.set('ALL');
    this.search.set('');
    setTimeout(() => window.scrollTo({ top: 0 }), 30);
  }

  /** The bill's copy; with ask, its waiter is told the customer wants it. */
  loadMyBill(ask = false): void {
    this.http.get<{ data?: BillCopy }>(this.url('/myBill'), { params: { ask } }).subscribe({
      next: (res) => { if (res?.data) this.bill.set(res.data); },
      error: () => {},
    });
  }

  private loadOrders(): void {
    if (this.billMode()) this.loadMyBill(false);
    this.http.get<{ data?: { orders: TableOrder[]; waiter?: string; waiterOnDuty?: boolean | null } }>(this.url('/orders')).subscribe({
      next: (res) => {
        if (!res?.data) return;
        this.orders.set(res.data.orders ?? []);
        this.waiter.set(res.data.waiter ?? null);
        this.waiterOnDuty.set(res.data.waiterOnDuty ?? null);
      },
      error: () => {},
    });
  }

  unit(m: MenuItem): number {
    return m.offerPrice ?? m.price;
  }

  readonly servings: Serving[] = ['COLD', 'WARM'];

  /** A drink: the customer says baridi or moto right on it (owner, 2026-11-09). */
  asksServing(m: MenuItem): boolean {
    return !NO_SERVING.includes((m.category || '').toUpperCase());
  }

  /** Cart key: the item, and baridi / moto for a drink - 2 cold and 1 warm stay apart. */
  key(m: MenuItem, s: Serving | null = null): string {
    return m.uid + '|' + (s ?? '');
  }

  servingLabel(s?: Serving | null): string {
    return s === 'COLD' ? this.t('cold') : s === 'WARM' ? this.t('warm') : '';
  }

  qty(key: string): number {
    return this.cart()[key] ?? 0;
  }

  change(key: string, by: number): void {
    const next = Math.max(0, Math.min(20, this.qty(key) + by));
    this.cart.set({ ...this.cart(), [key]: next });
  }

  /** Tap an item: a sheet rises to pick baridi / moto and how many, then onto the bill (owner, 2026-11-21). */
  readonly picked = signal<MenuItem | null>(null);
  readonly pickServing = signal<Serving | null>(null);
  readonly pickQty = signal(1);

  /** The waiter the order goes to: the bill's own, or the table's. */
  readonly myWaiter = computed(() => this.view()?.bill?.staffName || this.waiter() || '');

  /** Bill yangu → another waiter on duty, picked by photo (owner, 2026-11-21). */
  readonly moveTo = signal<Waiter | null>(null);
  /** Who the bill can go to, from the server: the branch's waiters, busy ones (handover sent) shown faint. */
  readonly moveList = signal<(Waiter & { busy?: boolean })[] | null>(null);

  /** Read-only until touched, so the browser does not fill saved logins into the points form. */
  unlock(e: Event): void {
    const el = e.target as HTMLInputElement;
    if (!el.readOnly) return;
    el.readOnly = false;
    // Phones open the keyboard only for an editable box: focus it again now that it is.
    el.blur();
    setTimeout(() => el.focus(), 0);
  }

  openMove(): void {
    this.moveTo.set(null);
    this.moveList.set(null);
    this.notice.set('');
    this.sheet.set('move');
    this.http.get<{ data?: (Waiter & { busy?: boolean })[] }>(this.url('/moveTargets')).subscribe({
      next: (res) => this.moveList.set(res?.data ?? []),
      error: () => { this.moveList.set([]); this.flash('offline'); },
    });
  }

  private moveMessage(code?: string): string {
    switch (code) {
      case 'TOO_SOON': return 'moveTooSoon';
      case 'WAITER_BUSY': case 'NOT_A_WAITER': return 'moveBusy';
      case 'BILL_IN_HANDOVER': return 'moveHandover';
      case 'BILL_PAID': return 'billAlreadyPaid';
      case 'SAME_WAITER': return 'moveSame';
      default: return 'failed';
    }
  }

  confirmMove(): void {
    const w = this.moveTo();
    if (!w || this.sending()) return;
    this.sending.set(true);
    this.http.post<{ data?: { code: string; staffName: string }; message?: string }>(this.url('/moveBill'), { staffUid: w.uid }).subscribe({
      next: (res) => {
        this.sending.set(false);
        if (res?.data) {
          this.sheet.set('none');
          this.notice.set(this.t('moveDone') + ' ' + res.data.staffName);
          setTimeout(() => this.notice.set(''), 5000);
          this.load();
        } else {
          this.moveTo.set(null);
          this.sheet.set('none');
          this.flash(this.moveMessage(res?.message));
        }
      },
      error: () => { this.sending.set(false); this.flash('offline'); },
    });
  }

  canOrder(m: MenuItem): boolean {
    return m.available !== false && (!this.billMode() || this.billOpen());
  }

  openItem(m: MenuItem): void {
    if (!this.canOrder(m)) return;
    this.picked.set(m);
    this.pickServing.set(null);
    this.pickQty.set(1);
    this.sheet.set('item');
  }

  bumpQty(by: number): void {
    this.pickQty.set(Math.max(1, Math.min(20, this.pickQty() + by)));
  }

  get pickReady(): boolean {
    const m = this.picked();
    return !!m && (!this.asksServing(m) || !!this.pickServing());
  }

  addPicked(): void {
    const m = this.picked();
    if (!m || !this.pickReady) return;
    const k = this.key(m, this.asksServing(m) ? this.pickServing() : null);
    this.cart.set({ ...this.cart(), [k]: Math.min(20, this.qty(k) + this.pickQty()) });
    this.sheet.set('none');
    this.picked.set(null);
    this.flash('added');
  }

  /** How many of an item are in the order already (cold and warm together). */
  inCart(m: MenuItem): number {
    return Object.entries(this.cart()).filter(([k]) => k.startsWith(m.uid + '|')).reduce((n, [, q]) => n + q, 0);
  }

  private flash(key: string): void {
    this.notice.set(this.t(key));
    setTimeout(() => this.notice.set(''), 4000);
  }

  /** The waiters on duty the customer can pick by photo; none (or an older server) = no picker. */
  readonly waiters = computed(() => this.view()?.waiters ?? []);

  /** "Mwite mhudumu": pick which one when the bar sends its waiters, else call straight away. */
  callWaiter(): void {
    if (this.called()['WAITER']) return;
    if (this.waiters().length) this.sheet.set('waiter');
    else this.call('WAITER');
  }

  /** A tile in the picker: that waiter, or null for Yeyote. On a bill's QR: their profile first (owner, 2026-12-07). */
  pickWaiter(w: Waiter | null): void {
    if (w && this.view()?.bill) {
      this.profileOf.set(w);
      this.sheet.set('profile');
      return;
    }
    this.sheet.set('none');
    this.call('WAITER', w);
  }

  /** From the profile: call them. */
  callFromProfile(): void {
    const w = this.profileOf();
    this.sheet.set('none');
    if (w) this.call('WAITER', w);
  }

  /** The bill's waiter's Instagram (bill QR only), for the big Follow button (owner, 2026-12-09). */
  readonly billIg = computed(() => {
    if (!this.billMode()) return null;
    const w = this.waiters()[0];
    if (!w) return null;
    const ig = this.socials(w).find((s) => s.key === 'ig');
    return ig ? { url: ig.url, name: w.nickname || w.name } : null;
  });
  readonly openingIg = signal(false);

  /**
   * The first scan of a bill on this phone opens the waiter's Instagram by itself
   * (owner, 2026-12-09); the customer taps Follow there - no site can follow for them.
   * Once per bill per phone, so coming back to order does not throw them out again.
   */
  private openIgOnce(): void {
    const ig = this.billIg();
    if (!ig) return;
    const key = 'meza.ig.' + this.token;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch { return; }
    this.openingIg.set(true);
    setTimeout(() => {
      this.openingIg.set(false);
      location.href = ig.url;
    }, 1800);
  }

  /** Their Instagram / TikTok / Facebook - only the platforms' own links (the server checks). */
  socials(w: Waiter): { key: string; label: string; url: string }[] {
    const ok = (u: string | null | undefined, host: string) => {
      try { const h = new URL(u ?? '').hostname.toLowerCase(); return h === host || h.endsWith('.' + host); } catch { return false; }
    };
    return [
      { key: 'ig', label: 'Instagram', url: w.instagram ?? '', host: 'instagram.com' },
      { key: 'tt', label: 'TikTok', url: w.tiktok ?? '', host: 'tiktok.com' },
      { key: 'fb', label: 'Facebook', url: w.facebook ?? '', host: 'facebook.com' },
    ].filter((s) => ok(s.url, s.host)).map(({ key, label, url }) => ({ key, label, url }));
  }

  /** Their pictures (up to five), as full addresses. */
  profilePhotos(w: Waiter): string[] {
    const list = w.photos?.length ? w.photos : w.photo ? [w.photo] : [];
    return list.map((p) => this.photoUrl({ ...w, photo: p })!).filter(Boolean);
  }

  photoUrl(w: Waiter): string | null {
    if (!w.photo) return null;
    return /^https?:/i.test(w.photo) ? w.photo : environment.baseApiUrl + (w.photo.startsWith('/') ? '' : '/') + w.photo;
  }

  initials(name: string): string {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
  }

  /** A photo that will not load falls back to the initials. */
  readonly brokenPhotos = signal<Record<string, boolean>>({});
  photoFailed(uid: string): void {
    this.brokenPhotos.set({ ...this.brokenPhotos(), [uid]: true });
  }

  call(kind: 'WAITER' | 'BILL', waiter: Waiter | null = null): void {
    if (this.called()[kind]) return;
    const body: { kind: string; staffUid?: string } = { kind };
    if (kind === 'WAITER' && waiter) body.staffUid = waiter.uid;
    this.http.post<{ data?: unknown; message?: string }>(this.url('/call'), body).subscribe({
      next: (res) => {
        if (res?.data) {
          this.called.set({ ...this.called(), [kind]: true });
          setTimeout(() => this.called.set({ ...this.called(), [kind]: false }), 60_000);
          if (kind === 'WAITER' && waiter) {
            this.notice.set(waiter.name + ' ' + this.t('waiterNamedOk'));
            setTimeout(() => this.notice.set(''), 4000);
          } else {
            this.flash(kind === 'WAITER' ? 'waiterOk' : 'billOk');
          }
        } else {
          this.flash(res?.message === 'TOO_SOON' ? 'tooSoon' : 'failed');
        }
      },
      error: () => this.flash('offline'),
    });
  }

  // ------------------------------------------------ Burudani (owner, 2026-11-28)

  readonly quiz = signal<QuizView | null>(null);
  readonly quizLeft = signal(0);
  /** A countdown: 45s, 4:05 (questions can last up to an hour). */
  quizClock(s: number): string {
    return s < 60 ? s + 's' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  readonly quizErr = signal('');
  readonly quizBusy = signal(false);
  quizName = '';
  private quizDeadline = 0;
  private quizTimer: ReturnType<typeof setInterval> | null = null;
  readonly letters = 'ABCDEFGHIJKLMNO'.split('');

  private loadQuiz(): void {
    this.http.get<{ data?: QuizView }>(this.url('/burudani')).subscribe({
      next: (res) => res?.data && this.takeQuiz(res.data),
      error: () => {},
    });
  }

  private takeQuiz(q: QuizView): void {
    this.quiz.set(q);
    if (q.question) this.quizDeadline = Date.now() + q.question.endsInMs;
    this.quizLeft.set(Math.max(0, Math.ceil((this.quizDeadline - Date.now()) / 1000)));
    if (!this.quizName && q.me?.name) this.quizName = q.me.name;
  }

  joinQuiz(): void {
    const name = this.quizName.trim();
    if (name.length < 2 || name.length > 20) { this.quizErr.set(this.t('quizNameErr')); return; }
    this.quizErr.set('');
    this.quizBusy.set(true);
    this.http.post<{ data?: QuizView; message?: string }>(this.url('/burudani/join'), { name }).subscribe({
      next: (res) => { this.quizBusy.set(false); if (res?.data) this.takeQuiz(res.data); else this.quizErr.set(res?.message || ''); },
      error: () => this.quizBusy.set(false),
    });
  }

  answerQuiz(choice: number): void {
    const q = this.quiz()?.question;
    if (!q || this.quizBusy() || q.myChoice != null) return;
    this.quizBusy.set(true);
    this.http.post<{ data?: QuizView; message?: string }>(this.url('/burudani/answer'), { questionUid: q.uid, choice }).subscribe({
      next: (res) => {
        this.quizBusy.set(false);
        if (res?.data) this.takeQuiz(res.data);
        else { if (res?.message === 'TIME_UP') this.quizErr.set(this.t('quizTimeUp')); this.loadQuiz(); }
      },
      error: () => this.quizBusy.set(false),
    });
  }

  quizRight(points: number): string {
    return this.t('quizRight').replace('{p}', String(points));
  }

  /** Who the thank-you is for: the bill's waiter, or who took this table's order. */
  readonly asanteName = computed(() => (this.billMode() ? this.view()?.bill?.staffName : this.waiter()) || null);

  /** A text with the waiter's name in it. */
  tn(key: string, name?: string | null): string {
    return this.t(key).replace(/\{name\}/g, name || this.asanteName() || (this.lang() === 'en' ? 'the waiter' : 'mhudumu'));
  }

  openAsante(): void {
    this.payAmount = '';
    this.payRef = '';
    this.asanteErr.set('');
    this.openSheet('asante');
  }

  sendAsante(): void {
    const amount = Number(String(this.payAmount).replace(/[^0-9]/g, ''));
    this.asanteErr.set('');
    if (!amount || amount < 500) { this.asanteErr.set(this.t('asanteAmount')); return; }
    if (!this.payRef.trim()) { this.flash('refNeeded'); return; }
    if (this.sending()) return;
    this.sending.set(true);
    this.http.post<{ data?: { claim?: string }; message?: string }>(this.url('/asante'), {
      method: this.payMethod, name: this.payName.trim() || null, ref: this.payRef.trim(), amount: String(amount),
    }).subscribe({
      next: (res) => {
        this.sending.set(false);
        if (res?.data) {
          this.sheet.set('none');
          this.payRef = '';
          this.payAmount = '';
          this.notice.set(this.tn('asanteOk'));
          setTimeout(() => this.notice.set(''), 4000);
          if (res.data.claim) this.watchClaim(res.data.claim);
        } else {
          const m = res?.message;
          if (m === 'AMOUNT') this.asanteErr.set(this.t('asanteAmount'));
          else if (m === 'NO_WAITER') this.asanteErr.set(this.t('noWaiter'));
          else this.flash(m === 'TOO_SOON' ? 'tooSoon' : m === 'REF_REQUIRED' ? 'refNeeded' : m === 'REF_USED' ? 'refUsed' : 'failed');
        }
      },
      error: () => { this.sending.set(false); this.flash('offline'); },
    });
  }

  openSheet(which: 'feedback' | 'card' | 'cart' | 'pay' | 'bill' | 'quiz' | 'asante'): void {
    if (which === 'quiz') this.loadQuiz();
    if ((which === 'pay' || which === 'asante') && !this.payMethod) this.payMethod = this.payNumbers()[0]?.method ?? 'M-Pesa';
    // The amount left on the bill the customer is looking at.
    if (which === 'pay' && !this.payAmount && this.bill()?.status === 'PENDING' && (this.bill()?.toPay ?? 0) > 0) {
      this.payAmount = String(this.bill()!.toPay);
    }
    if (which === 'bill' && this.billMode()) {
      // Its own bill: no number to type - just the copy (the waiter is called with "Mwite mhudumu").
      this.loadMyBill(false);
    } else if (which === 'bill' && !this.billCode) {
      try { this.billCode = localStorage.getItem('meza.bill.' + this.token) ?? ''; } catch { /* private mode */ }
    }
    this.billError.set('');
    this.notice.set('');
    this.sheet.set(which);
  }

  /** The customer's bill by its number: a copy of it, and their waiter is told. */
  findBill(): void {
    const code = this.billCode.trim().toUpperCase();
    if (!code || this.sending()) return;
    this.sending.set(true);
    this.billError.set('');
    this.http.post<{ data?: BillCopy; message?: string }>(this.url('/bill'), { code }).subscribe({
      next: (res) => {
        this.sending.set(false);
        if (res?.data) {
          this.bill.set(res.data);
          try { localStorage.setItem('meza.bill.' + this.token, res.data.code); } catch { /* private mode */ }
        } else {
          this.billError.set(this.t(res?.message === 'TOO_MANY' ? 'tooMany' : res?.message === 'BILL_NOT_FOUND' ? 'billNotFound' : 'failed'));
        }
      },
      error: () => { this.sending.set(false); this.billError.set(this.t('offline')); },
    });
  }

  /** From the bill copy to paying it: the amount left is filled in. */
  payBill(): void {
    const b = this.bill();
    if (b && b.toPay > 0) this.payAmount = String(b.toPay);
    this.openSheet('pay');
  }

  sendOrder(): void {
    const items = this.cartLines().map((l) => ({ uid: l.item.uid, qty: l.qty, serving: l.serving }));
    if (!items.length || this.sending()) return;
    this.sending.set(true);
    this.http.post<{ data?: unknown; message?: string }>(this.url('/order'), { items, note: this.orderNote.trim() || null }).subscribe({
      next: (res) => {
        this.sending.set(false);
        if (res?.data) {
          this.cart.set({});
          this.orderNote = '';
          this.sheet.set('none');
          this.flash(this.billMode() ? 'billOrderSent' : 'orderSent');
          this.loadOrders();
        } else {
          this.flash(res?.message === 'TOO_MANY' ? 'tooMany' : 'failed');
        }
      },
      error: () => { this.sending.set(false); this.flash('offline'); },
    });
  }

  /** The bill this payment is for: the bill's own QR, or the one looked up by its number here. */
  readonly payBillCode = computed(() => {
    const b = this.bill();
    return b && b.status === 'PENDING' ? b.code : null;
  });

  sendPaid(): void {
    if (!this.payRef.trim()) { this.flash('refNeeded'); return; }
    if (this.sending()) return;
    this.sending.set(true);
    this.http.post<{ data?: { claim?: string }; message?: string }>(this.url('/paid'), {
      method: this.payMethod, name: this.payName.trim() || null, ref: this.payRef.trim(), amount: this.payAmount ? String(this.payAmount).trim() : null,
      billCode: this.billMode() ? null : this.payBillCode(),
    }).subscribe({
      next: (res) => {
        this.sending.set(false);
        if (res?.data) {
          this.sheet.set('none');
          this.payRef = '';
          this.payAmount = '';
          this.flash('paidOk');
          if (res.data.claim) this.watchClaim(res.data.claim);
        } else {
          const m = res?.message;
          this.flash(m === 'TOO_SOON' ? 'tooSoon' : m === 'REF_REQUIRED' ? 'refNeeded' : m === 'REF_USED' ? 'refUsed' : m === 'BILL_PAID' ? 'billAlreadyPaid' : 'failed');
        }
      },
      error: () => { this.sending.set(false); this.flash('offline'); },
    });
  }

  /** Asks every 10 s until the cashier confirms or turns it down. */
  private watchClaim(uid: string): void {
    this.claim.set({ uid, status: 'PENDING' });
    try { localStorage.setItem('meza.claim.' + this.token, uid); } catch { /* private mode */ }
    if (this.claimTimer) clearInterval(this.claimTimer);
    const ask = () => this.http.get<{ data?: { status: 'PENDING' | 'CONFIRMED' | 'REJECTED'; reason?: string; amount?: number; billCode?: string; kind?: string; staffName?: string } }>(this.url('/paid/' + uid)).subscribe({
      next: (res) => {
        const d = res?.data;
        if (!d) { this.stopClaim(); return; }
        this.claim.set({ uid, ...d });
        if (d.status !== 'PENDING') {
          if (this.claimTimer) clearInterval(this.claimTimer);
          this.claimTimer = null;
          if (d.status === 'CONFIRMED' && this.billMode()) this.loadMyBill(false);
        }
      },
      error: () => {},
    });
    ask();
    this.claimTimer = setInterval(ask, 10_000);
  }

  stopClaim(): void {
    if (this.claimTimer) clearInterval(this.claimTimer);
    this.claimTimer = null;
    this.claim.set(null);
    try { localStorage.removeItem('meza.claim.' + this.token); } catch { /* private mode */ }
  }

  sendFeedback(): void {
    const message = this.fbMessage.trim();
    if (message.length < 2 || this.sending()) return;
    this.sending.set(true);
    this.http.post<{ data?: unknown; message?: string }>(this.url('/feedback'), {
      kind: this.fbKind, message, rating: this.fbRating || null,
      name: this.fbName.trim() || null, phone: this.fbPhone.trim() || null,
    }).subscribe({
      next: (res) => {
        this.sending.set(false);
        if (res?.data) {
          this.sheet.set('none');
          this.fbMessage = '';
          this.fbRating = 0;
          this.flash('fbOk');
        } else {
          this.flash(res?.message === 'TOO_MANY' ? 'tooMany' : 'failed');
        }
      },
      error: () => { this.sending.set(false); this.flash('offline'); },
    });
  }

  checkCard(): void {
    if (!this.cardPhone.trim() || !this.cardPin.trim() || this.sending()) return;
    this.sending.set(true);
    this.cardError.set('');
    this.http.post<{ data?: Card; message?: string }>(this.url('/card'), { phone: this.cardPhone.trim(), pin: this.cardPin.trim() }).subscribe({
      next: (res) => {
        this.sending.set(false);
        this.cardPin = '';
        if (res?.data) this.card.set(res.data);
        else this.cardError.set(this.t(res?.message === 'TOO_MANY_ATTEMPTS' ? 'locked' : 'badPin'));
      },
      error: () => { this.sending.set(false); this.cardError.set(this.t('offline')); },
    });
  }

  onSearch(e: Event): void {
    this.search.set((e.target as HTMLInputElement).value);
  }
}
