import { BranchRules } from '../branch-rules/branch-rules';
import { BarTables } from '../bar-tables/bar-tables';
import { AreasSetting } from '../areas/areas-setting';
import { StoreLocations } from '../store-locations/store-locations';
import { StoreKeeperDialog, HeldStore } from '../store-locations/keeper-dialog/keeper-dialog';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../Utils/enviroments/environment';
import { silent } from '../../Utils/inteceptor/silent-request';
import { AreaStore } from '../areas/area-store';
import { BurudaniSetting } from '../burudani-setting/burudani-setting';
import { OtherSplit } from '../other-split/other-split';
import { UnitLabelPipe, unitKey } from '../../Utils/pipes/stock-packs.pipe';
import { StockItemDialogComponent, StockItemResult } from '../../Utils/component/dialogs/stock-item-dialog-component/stock-item-dialog-component';
import { ExtraIngredientDTO, RecipeDialogComponent, parseExtraIngredients } from '../../Utils/component/dialogs/recipe-dialog-component/recipe-dialog-component';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { TitleAction, Title2 } from "../../Utils/component/title2/title2";
import { Authentication } from '../../Utils/services/authentication';
import { MatIconModule } from "@angular/material/icon";
import { FormField } from '../../Utils/models/form-field';
import { CommissionDTO, ServiceCommissionRow, BarServiceData, BarServiceDTO, UserTableData } from '../BarModel';
import { ServiceBarMethod } from '../service-bar-method';
import { AlertService } from '../../Utils/services/alert';
import { RecordtableComponent } from "../../Utils/component/recordtable/recordtable";
import { PageableParam, TableColumn } from '../../Utils/models/responces';
import { MatTableDataSource } from '@angular/material/table';
import { TableComponent } from "../../Utils/component/table/table";
import { MatDialog } from '@angular/material/dialog';
import { DialogComponent } from '../../Utils/component/dialog/dialog';
import { ServiceDetailsDialogComponent } from '../../Utils/component/dialogs/service-details-dialog-component/service-details-dialog-component';
import { error } from 'console';
import { DeleteConfirmationComponent } from '../../Utils/component/dialogs/delete-confirmation-component/delete-confirmation-component';
import { UserRoleDialogComponent } from '../../Utils/component/dialogs/user-role-dialog-component/user-role-dialog-component';
import { ActivationCodeDialogComponent } from '../../Utils/component/dialogs/activation-code-dialog-component/activation-code-dialog-component';
import { SelectStaffDialogComponent } from '../../Utils/component/dialogs/select-staff-dialog-component/select-staff-dialog-component';
import { UserService } from '../../settings/users-setting/user-service';
import { AssignUserRoleDTO, UserDTO } from '../../settings/users-setting/user-model';
import { CommonModule, DecimalPipe, UpperCasePipe } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { FormsModule } from '@angular/forms';
import { MatMenuModule } from "@angular/material/menu";
import { MatPaginator, PageEvent } from "@angular/material/paginator";
import { MatButtonModule } from "@angular/material/button";
import { EmptyStateComponent } from '../../Utils/component/empty-state/empty-state';
import { ComfirmDialogComponent } from '../../Utils/component/comfirm-dialog/comfirm-dialog';
import { CategoryLabelPipe } from '../../Utils/pipes/product-category.pipe';
import { CatalogPick } from '../catalog-pick/catalog-pick';
import { AddHudumaChoice, AddHudumaHow } from '../own-huduma/add-huduma-choice';
import { OwnHudumaDialog, OwnHudumaResult } from '../own-huduma/own-huduma-dialog';
import { BranchCatalogItem, CatalogGroup, CatalogService } from '../../settings/catalog-setting/catalog-service';
import { CutPiecesDialog } from '../stock-cut/cut-pieces-dialog/cut-pieces-dialog';

export interface BarServiceEntity {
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
  /** JSON of the other stock items it is made from: [{"uid","unit","count","units"}]. */
  extraIngredients?: string | null;
  buyingPrice?: number;
  stockQuantity?: number;
  lowStock?: boolean;
  trackStock?: boolean;
  price?: number;
  updatedAt?: string | null;
  usageType?:string;
  /** Kugawanya (owner, 2026-11-14): true on a raw item that is cut and counted. */
  cutSource?: boolean | null;
  /** On a piece (Mshikaki): the raw item it is cut from. */
  cutFromUid?: string | null;
}

/** Stored as DRINK / FOOD / SHISHA / POOL - the backend's ProductCategory. */
const PRODUCT_CATEGORY_OPTIONS = [
  { value: 'DRINK', label: 'SETTING_PAGE.CATEGORY_DRINK' },
  { value: 'FOOD', label: 'SETTING_PAGE.CATEGORY_FOOD' },
  { value: 'SHISHA', label: 'SETTING_PAGE.CATEGORY_SHISHA' },
  { value: 'POOL', label: 'SETTING_PAGE.CATEGORY_POOL' },
  { value: 'JUICE', label: 'SETTING_PAGE.CATEGORY_JUICE' }
];

/** How stock is bought. '' = one unit at a time, no pack. */
const PRODUCT_PACK_OPTIONS = [
  { value: '', label: 'PRODUCT_FORM.NO_PACK' },
  { value: 'Crate', label: 'PRODUCT_FORM.UNIT_CRATE' },
  { value: 'Carton', label: 'PRODUCT_FORM.UNIT_CARTON' },
  { value: 'Box', label: 'PRODUCT_FORM.UNIT_BOX' },
  { value: 'Bottle', label: 'PRODUCT_FORM.UNIT_BOTTLE' },
  { value: 'Kilo', label: 'PRODUCT_FORM.UNIT_KILO' },
  { value: 'Whole', label: 'PRODUCT_FORM.UNIT_WHOLE' }
];

/** What a stock item is counted in - the smallest thing a service takes of it. */
const STOCK_UNIT_OPTIONS = [
  { value: 'Stick', label: 'PRODUCT_FORM.UNIT_STICK' },
  { value: 'Piece', label: 'PRODUCT_FORM.UNIT_PIECE' },
  { value: 'Quarter', label: 'PRODUCT_FORM.UNIT_QUARTER' },
  { value: 'Bottle', label: 'PRODUCT_FORM.UNIT_BOTTLE' }
];

@Component({
  selector: 'app-bar-setting',
  imports: [CategoryLabelPipe, 
    OtherSplit, BranchRules, BarTables, AreasSetting, StoreLocations, BurudaniSetting, EmptyStateComponent,Title2, MatIconModule, RecordtableComponent, DecimalPipe, UpperCasePipe, CommonModule, FormsModule, MatMenuModule, MatPaginator, MatButtonModule, TranslatePipe, MatTooltipModule, UnitLabelPipe],
  templateUrl: './bar-setting.html',
  styleUrl: './bar-setting.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarSetting implements OnInit{
// Templates can't see the global `Math` object directly — expose it
// here so `Math.min(...)` in bar-setting.html resolves.
protected readonly Math = Math;

/** The Users table's pager (Next, Previous, a page number). */
changePage(page: number) {
  if (page < 0 || page >= this.totalPages || page === this.page) {
    return;
  }
  this.page = page;
  this.reloadPagedTab();
}

changePageSize(event: Event) {
  this.size = Number((event.target as HTMLSelectElement).value) || 5;
  this.page = 0;
  this.reloadPagedTab();
}

/** Users and Services share page/size/totalPages - reload whichever tab is open. */
private reloadPagedTab() {
  if (this.selectedSetting === 'SALON.SERVICE') {
    this.findBarServicePage();
  } else {
    this.findUserPageByBranch();
  }
}

  barServiceInfo:Boolean=false;
  barServiceAddForm:Boolean=false;
  constructor(
    private visibility: Authentication, private service: ServiceBarMethod, private alertService: AlertService, private cdr: ChangeDetectorRef, private catalogService: CatalogService,
    private dialog:MatDialog, private barService:ServiceBarMethod, private userService: UserService,
    private translate: TranslateService, private areaStore: AreaStore
  ) { }
  ngOnInit(): void {
    // VIP, Garden...: each huduma's price there, on its form (owner, 2026-12-04).
    this.areaStore.load();
    this.selectedSetting='SALON.SERVICE'
      this.barServiceInfo=false;
  this.barServiceAddForm=false;
  this.serviceDataSource.data=[];
  this.findBarServicePage();
  this.loadCatalogGroups();
  this.addCommission=false;
  }
  // ---- Kabidhi store (owner, 2026-12-05): which stores each user looks after ----
  private readonly http = inject(HttpClient);
  /** userUid -> the stores they hold. */
  storeKeepers: Record<string, HeldStore[]> = {};

  loadStoreKeepers(): void {
    this.http.get<{ data?: Record<string, HeldStore[]> }>(`${environment.baseApiUrl}/bar/storeLocations/keepers`, { context: silent() })
      .subscribe({ next: (res) => { this.storeKeepers = res?.data ?? {}; this.cdr.markForCheck(); }, error: () => {} });
  }

  heldStores(userUid: string): string {
    return (this.storeKeepers[userUid] ?? []).map((s) => s.name).join(', ');
  }

  get canGiveStore(): boolean {
    return this.can('SAVE_STORE') || ['CEO', 'DIRECTOR', 'ADMIN', 'MANAGER', 'ROOT'].some((r) => this.visibility.hasRole(r));
  }

  onGiveStore(user: any): void {
    this.dialog.open(StoreKeeperDialog, {
      width: '520px', maxWidth: '95vw', autoFocus: false,
      data: { user, held: this.storeKeepers[user.uid] ?? [] },
    }).afterClosed().subscribe((held?: HeldStore[]) => {
      if (held) {
        this.storeKeepers = { ...this.storeKeepers, [user.uid]: held };
        this.cdr.markForCheck();
      }
    });
  }

  /** Buttons follow the role's permissions (Settings > Role, owner 2026-11-20). */
  can(permission: string): boolean {
    return this.visibility.hasPermission(permission);
  }
  /** A button with its own tick (BTN_...). */
  see(ui: string): boolean {
    return this.visibility.canSee(ui, true);
  }
  selectedSetting = '';
  titleActions: TitleAction[] = [
    {
      icon: 'person2',
      title: 'SALON.STAFF', ui: 'TAB_SET_USERS',
      roles: ['ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER', 'CASHIER']
    },
    {
      icon: 'service',
      title: 'SALON.SERVICE', ui: 'TAB_SET_SERVICE',
      roles: ['ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER', 'CASHIER']
    },

    {
      icon: 'commission',
      title: 'SALON.COMMISSION', ui: 'TAB_SET_COMMISSION',
      roles: ['ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER', 'CASHIER']
    },
    {
      // Only the CEO decides what the Other commission pays for.
      icon: 'pay',
      title: 'SALON.OTHER_SPLIT', ui: 'TAB_SET_OTHER_SPLIT',
      roles: ['DIRECTOR', 'CEO']
    },
    {
      // The CEO's branch rules: TRA on receipts, cashier discount limit, theft alerts.
      icon: 'setting',
      title: 'SALON.BRANCH_RULES', ui: 'TAB_SET_BRANCH_RULES',
      roles: ['DIRECTOR', 'CEO']
    },
    {
      // Areas with their own prices - VIP, Garden... (owner, 2026-12-03).
      icon: 'more',
      title: 'SALON.AREAS',
      permissions: ['MANAGE_AREAS']
    },
    {
      // Where the branch keeps its goods - Main Store by default (owner, 2026-12-05).
      icon: 'more',
      title: 'SALON.STORES',
      permissions: ['VIEW_STORE']
    },
    {
      // Tables and their QR cards for the customers' window (owner, 2026-11-09).
      icon: 'more',
      title: 'SALON.TABLES', ui: 'TAB_SET_TABLES',
      roles: ['ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER', 'CASHIER']
    },
    {
      // Burudani TV: football, offers and a message on the bar's TV (owner, 2026-11-27).
      icon: 'more',
      title: 'SALON.BURUDANI', ui: 'TAB_SET_BURUDANI',
      roles: ['ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER']
    }
    // Maoni ya Wateja moved to Ripoti > Zaidi (owner, 2026-12-05).
  ];

  getTitled(title: TitleAction[]): TitleAction[] {
    return this.visibility.filteredTitleActions(title);
  }

  /** Shown as tabs; the rest wait under "Zaidi" (owner, 2026-12-05) - as in Ripoti. */
  private static readonly MAIN_TABS = ['SALON.STAFF', 'SALON.SERVICE', 'SALON.COMMISSION'];
  private splitFor?: TitleAction[];
  private split: { main: TitleAction[]; more: TitleAction[] } = { main: [], more: [] };

  private splitTabs() {
    const all = this.getTitled(this.titleActions);
    if (this.splitFor !== all) {
      this.splitFor = all;
      const main = BarSetting.MAIN_TABS.map((k) => all.find((a) => a.title === k)).filter((a): a is TitleAction => !!a);
      this.split = { main, more: all.filter((a) => !BarSetting.MAIN_TABS.includes(a.title)) };
    }
    return this.split;
  }
  get mainTabs(): TitleAction[] { return this.splitTabs().main; }
  get moreTabs(): TitleAction[] { return this.splitTabs().more; }

  onAction(action: string) {
  this.selectedSetting = action;
  // Users and Services share one pager: each tab starts on its first page.
  if (action === 'SALON.STAFF' || action === 'SALON.SERVICE') {
    this.page = 0;
  }
 if (action === 'SALON.SERVICE') {
  this.barServiceInfo=false;
  this.barServiceAddForm=false;
  this.serviceDataSource.data=[];
  this.findBarServicePage();
  this.addCommission=false;

 }
  if (action === 'SALON.COMMISSION') {
  this.addCommission=false;
  this.findCommissionPage();

 }
 if(action === 'SALON.STAFF'){
  this.findUserPageByBranch();

 }
}
/** Stock items (beef, goat meat) that services can be made from - loaded when a service form opens. */
stockItems: any[] = [];

/** A stock item's measures, smallest first (the unit alone for one saved before ladders). */
private ladderOf(item: any): string[] {
  try {
    const ladder = JSON.parse(item.unitLadder ?? '[]') as { name: string }[];
    if (ladder.length) {
      return ladder.map((l) => l.name);
    }
  } catch {
    // fall through
  }
  return [item.unit || this.translate.instant('PRODUCT_FORM.UNIT_PIECE')];
}

private loadStockItems(then: () => void) {
  this.service.findBarServiceList().subscribe({
    next: (res) => {
      this.stockItems = (res.data ?? []).filter((s: any) => s.kind === 'STOCK_ITEM');
      then();
    },
    error: (err) => {
      console.error('Error loading stock items:', err);
      this.stockItems = [];
      then();
    },
  });
}

/**
 * A service sold at the counter. "Stock" says how it is counted: itself
 * (a crate of Castle Lite), not at all (chips), or out of a stock item -
 * a mshikaki takes 1 unit of beef, a robo takes 5.
 */
private serviceFormFields(): FormField[] {
  // Chakula (owner, 2026-11-14): its kipimo first - where it comes from -
  // then only the prices that fit that choice; crates are for drinks.
  const food = (v: any) => v?.category === 'FOOD';
  const source = (v: any): string => (food(v) ? v?.foodSource : v?.stockSource) || '';
  const linked = (v: any) => source(v).includes('|');
  const bottled = (v: any) => source(v) === 'SELF' && (v?.category === 'DRINK' || v?.category === 'JUICE');
  const levelOptions = (items: any[]) => items.flatMap((item) => this.ladderOf(item).map((level) => ({
    value: `${item.uid}|${level}`,
    label: this.translate.instant('PRODUCT_FORM.SOURCE_FROM_LEVEL', { name: item.serviceName, level }),
  })));
  const foodItems = this.stockItems.filter((i) => (i.category || 'FOOD') === 'FOOD');
  return [
    { name: 'serviceName', type: 'text', label: 'PRODUCT_FORM.NAME', placeholder: 'PRODUCT_FORM.NAME_PH', required: true },
    { name: 'category', type: 'select', label: 'PRODUCT_FORM.CATEGORY', placeholder: 'PRODUCT_FORM.CATEGORY', required: true, options: PRODUCT_CATEGORY_OPTIONS },
    {
      // Chakula: chosen, never assumed - the meat it is cut from, or not counted.
      name: 'foodSource',
      type: 'select',
      searchable: true,
      label: 'PRODUCT_FORM.FOOD_SOURCE',
      placeholder: 'PRODUCT_FORM.FOOD_SOURCE_PH',
      hint: foodItems.length ? undefined : 'PRODUCT_FORM.FOOD_SOURCE_NONE_YET',
      required: true,
      visibleWhen: food,
      options: [
        ...levelOptions(foodItems),
        { value: 'NONE', label: 'PRODUCT_FORM.SOURCE_NONE' },
        { value: 'SELF', label: 'PRODUCT_FORM.SOURCE_SELF_ONE' },
      ],
    },
    {
      name: 'stockSource',
      type: 'select',
      searchable: true,
      label: 'PRODUCT_FORM.STOCK_SOURCE',
      placeholder: 'PRODUCT_FORM.STOCK_SOURCE',
      required: true,
      visibleWhen: (v: any) => !food(v),
      options: [
        { value: 'SELF', label: 'PRODUCT_FORM.SOURCE_SELF' },
        { value: 'NONE', label: 'PRODUCT_FORM.SOURCE_NONE' },
        // One choice per measure of each stock item: "Beef › Nusu".
        ...levelOptions(this.stockItems),
      ],
    },
    { name: 'saleUnitCount', type: 'number', label: 'PRODUCT_FORM.SALE_UNIT_COUNT', placeholder: 'PRODUCT_FORM.SALE_UNIT_COUNT_PH', visibleWhen: linked },
    { name: 'price', type: 'number', label: 'PRODUCT_FORM.SELLING_PRICE', placeholder: 'PRODUCT_FORM.SELLING_PRICE_PH', required: true },
    // One price per area (VIP, Garden...); blank = the price above (owner, 2026-12-04).
    ...this.areaStore.areas().map((a): FormField => ({
      name: 'area_' + a.uid, type: 'number',
      label: this.translate.instant('AREAS.PRICE_IN', { area: a.name }),
      placeholder: this.translate.instant('AREAS.PRICE_BLANK'),
    })),
    // Bought by the crate / carton: drinks and juice counted on their own.
    { name: 'packUnit', type: 'select', label: 'PRODUCT_FORM.PACK_UNIT', placeholder: 'PRODUCT_FORM.PACK_UNIT', options: PRODUCT_PACK_OPTIONS, visibleWhen: bottled },
    { name: 'unitsPerPack', type: 'number', label: 'PRODUCT_FORM.UNITS_PER_PACK', placeholder: 'PRODUCT_FORM.UNITS_PER_PACK_PH', visibleWhen: bottled },
    { name: 'buyingPrice', type: 'number', label: 'PRODUCT_FORM.BUYING_PRICE', placeholder: 'PRODUCT_FORM.BUYING_PRICE_PH', visibleWhen: bottled },
    // Counted on its own but not a drink: one at a time, no crate.
    { name: 'buyingOne', type: 'number', label: 'PRODUCT_FORM.BUYING_PRICE_ONE', placeholder: 'PRODUCT_FORM.BUYING_PRICE_PH', visibleWhen: (v: any) => source(v) === 'SELF' && !bottled(v) },
    // Not counted (chips): what one costs to make, if they know.
    { name: 'makeCost', type: 'number', label: 'PRODUCT_FORM.MAKE_COST', placeholder: 'PRODUCT_FORM.BUYING_PRICE_PH', visibleWhen: (v: any) => source(v) === 'NONE' },
    // Flavours go here: Staff Sell's drink search reads them ("tamu ndimu").
    { name: 'description', type: 'textarea', label: 'PRODUCT_FORM.DESCRIPTION_FLAVOUR', placeholder: 'PRODUCT_FORM.DESCRIPTION_FLAVOUR_PH' },
  ];
}

/**
 * Something kept in the store and never sold as-is - beef, bought by the
 * kilo and counted in mishikaki (1 kilo = 20, say).
 */
private stockItemFormFields(): FormField[] {
  return [
    { name: 'serviceName', type: 'text', label: 'PRODUCT_FORM.STOCK_ITEM_NAME', placeholder: 'PRODUCT_FORM.STOCK_ITEM_NAME_PH', required: true },
    { name: 'category', type: 'select', label: 'PRODUCT_FORM.CATEGORY', placeholder: 'PRODUCT_FORM.CATEGORY', required: true, options: PRODUCT_CATEGORY_OPTIONS },
    { name: 'unit', type: 'select', label: 'PRODUCT_FORM.COUNTED_IN', placeholder: 'PRODUCT_FORM.COUNTED_IN', required: true, options: STOCK_UNIT_OPTIONS },
    { name: 'packUnit', type: 'select', label: 'PRODUCT_FORM.PACK_UNIT', placeholder: 'PRODUCT_FORM.PACK_UNIT', options: PRODUCT_PACK_OPTIONS },
    { name: 'unitsPerPack', type: 'number', label: 'PRODUCT_FORM.UNITS_PER_PACK', placeholder: 'PRODUCT_FORM.UNITS_PER_PACK_STOCK_PH' },
    { name: 'buyingPrice', type: 'number', label: 'PRODUCT_FORM.BUYING_PRICE', placeholder: 'PRODUCT_FORM.BUYING_PRICE_PH', required: true },
    { name: 'description', type: 'textarea', label: 'PRODUCT_FORM.DESCRIPTION', placeholder: 'PRODUCT_FORM.DESCRIPTION_PH' },
  ];
}

barServiceEntity: BarServiceEntity = {};
barServiceList: BarServiceEntity[] = [];
serviceColumns: {
  field: string;
  header: string;
  icon?: string;
  iconPosition?: 'left' | 'right';
  iconColor?: string;
  cellColors?: {
    [value: string]: {
      background: string;
      color: string;
    };
  };
}[] = [
  {
    field: 'serviceName',
    header: 'Service',
    icon: 'more',
    iconPosition: 'left',
    iconColor: '#413e58'
  },
  {
    field: 'serviceCode',
    header: 'Code'
  },
  {
    field: 'price',
    header: 'Price',
    icon: 'more',
    iconPosition: 'left',
    iconColor: '#28a745'
  },
  {
    field: 'category',
    header: 'Category'
  },
  {
    field: 'buyingPrice',
    header: 'Buying Price'
  },

  {
    field: 'status',
    header: 'Status'
  }
];
/** System huduma this branch does not have yet - only for the Mapishi chip; the list shows the branch's own (owner, 2026-12-04). */
catalogMissing: BranchCatalogItem[] = [];

loadCatalogMissing(){
  this.catalogService.forBranch().subscribe({
    next: (r) => {
      this.catalogMissing = (r.data || []).filter((c) => !c.added);
      this.cdr.markForCheck();
    },
    error: () => {},
  });
}

private catalogKind(): 'SERVICE' | 'KIPIMO' {
  return this.serviceKindView === 'STOCK_ITEMS' ? 'KIPIMO' : 'SERVICE';
}

/** The main office's drinks: tick the ones this branch has, then set its prices. */
openCatalogPick(offerManual = false){
  this.barServiceInfo=false;
  // Ongeza Huduma first asks: Huduma za mfumo or Andika mwenyewe (owner, 2026-12-07, as the app).
  if (offerManual) {
    this.dialog.open(AddHudumaChoice, { width: '460px', maxWidth: '96vw', autoFocus: false })
      .afterClosed().subscribe((how?: AddHudumaHow) => {
        if (how === 'system') this.openSystemPick('SERVICE');
        else if (how === 'own') this.openOwnHuduma();
      });
    return;
  }
  this.openSystemPick(this.catalogKind());
}

private openSystemPick(kind: 'SERVICE' | 'KIPIMO'){
  this.dialog.open(CatalogPick, { width: '760px', maxWidth: '96vw', autoFocus: false, data: { offerManual: false, kind } })
    .afterClosed().subscribe((result?: number | 'manual') => {
      if (result === 'manual') this.loadStockItems(() => this.openServiceDialog('SERVICE'));
      else if (result) { this.findBarServicePage(); this.loadCatalogMissing(); }
    });
}

/** Andika mwenyewe: a food huduma in its vipimo; another kundi goes on to the full form. */
private openOwnHuduma(){
  this.dialog.open(OwnHudumaDialog, { width: '640px', maxWidth: '96vw', autoFocus: false })
    .afterClosed().subscribe((result?: OwnHudumaResult) => {
      if (result === 'full') this.loadStockItems(() => this.openServiceDialog('SERVICE'));
      else if (result) { this.findBarServicePage(); this.loadCatalogMissing(); }
    });
}

/**
 * Kipimo > Vipande vya kukata (owner, 2026-11-14): the pieces this stock item
 * is cut into (Mshikaki, Portion, Pande); counted at POS > Kugawanya nyama.
 */
openCutPieces(row: any){
  this.dialog.open(CutPiecesDialog, {
    width: '680px',
    maxWidth: '96vw',
    autoFocus: false,
    data: { rawUid: row.uid, rawName: row.serviceName, cutSource: !!row.cutSource },
  }).afterClosed().subscribe((changed?: boolean) => {
    if (changed) this.findBarServicePage();
  });
}

/** A piece's raw item, when it is on this page ("Nyama ya Ngombe"); otherwise just "Kipande". */
cutFromName(row: any): string {
  return this.serviceDataSource.data.find((s: any) => s.uid === row.cutFromUid)?.serviceName || '';
}

onAddStockItem(){
  this.barServiceInfo=false;
  this.openStockItemDialog();
}

/** Stock items have their own form: a ladder of measures is a list, not a fixed set of fields. */
private openStockItemDialog(row?: any) {
  const dialogRef = this.dialog.open(StockItemDialogComponent, {
    width: '760px',
    maxWidth: '95vw',
    autoFocus: false,
    data: { item: row },
  });
  dialogRef.afterClosed().subscribe((result?: StockItemResult) => {
    if (!result) {
      return;
    }
    const dto: BarServiceDTO = {
      uid: row?.uid,
      kind: 'STOCK_ITEM',
      serviceName: result.serviceName,
      category: result.category,
      unitLadder: result.unitLadder,
      buyingPrice: result.buyingPrice,
      description: result.description,
    };
    this.service.saveBarEntity(dto).subscribe({
      next: (response) => {
        if (response?.data) {
          this.alertService.show('success', this.translate.instant(row ? 'PRODUCT_FORM.UPDATED' : 'PRODUCT_FORM.SAVED'));
          this.findBarServicePage();
          this.cdr.markForCheck();
        }
      },
      error: (error) => console.error('Error saving stock item:', error),
    });
  });
}

/** The add/edit form for either kind; row is the record being edited, if any. */
private openServiceDialog(kind: 'SERVICE' | 'STOCK_ITEM', row?: any) {
  const isStockItem = kind === 'STOCK_ITEM';
  const title = row
    ? (isStockItem ? 'PRODUCT_FORM.EDIT_STOCK_ITEM_TITLE' : 'PRODUCT_FORM.EDIT_TITLE')
    : (isStockItem ? 'PRODUCT_FORM.ADD_STOCK_ITEM_TITLE' : 'PRODUCT_FORM.ADD_TITLE');
  const rowSource = row
    ? (row.stockSourceUid ? `${row.stockSourceUid}|${row.saleUnitName ?? ''}` : (row.trackStock ? 'SELF' : 'NONE'))
    : 'SELF';
  const formData = row
    ? {
        ...row,
        stockSource: rowSource,
        foodSource: row.category === 'FOOD' ? rowSource : '',
        buyingOne: row.buyingPrice,
        makeCost: row.buyingPrice,
        saleUnitCount: row.saleUnitCount ?? row.unitsPerSale ?? 1,
        ...Object.fromEntries(Object.entries(this.areaStore.prices()[row.uid] ?? {}).map(([k, v]) => ['area_' + k, v])),
      }
    : (isStockItem ? {} : { stockSource: 'SELF', foodSource: '', saleUnitCount: 1 });

  const dialogRef = this.dialog.open(DialogComponent, {
    width: '720px',
    maxWidth: '95vw',
    autoFocus: false,
    data: {
      formTitle: title,
      fields: isStockItem ? this.stockItemFormFields() : this.serviceFormFields(),
      formData,
    },
  });

  dialogRef.afterClosed().subscribe((data) => {
    if (!data) {
      return;
    }
    const dto: BarServiceDTO = {
      uid: row?.uid,
      kind,
      serviceName: data.serviceName,
      category: data.category,
      description: data.description,
      packUnit: data.packUnit || undefined,
      unitsPerPack: data.unitsPerPack === '' ? undefined : data.unitsPerPack,
      buyingPrice: data.buyingPrice === '' ? undefined : data.buyingPrice,
    };
    if (isStockItem) {
      dto.unit = data.unit;
    } else {
      // The source and prices that were on show for this group (owner, 2026-11-14).
      data.stockSource = (data.category === 'FOOD' ? data.foodSource : data.stockSource) || 'SELF';
      const bottled = data.stockSource === 'SELF' && (data.category === 'DRINK' || data.category === 'JUICE');
      const num = (v: any) => (v === '' || v === null || v === undefined ? undefined : v);
      dto.packUnit = bottled ? (data.packUnit || undefined) : undefined;
      dto.unitsPerPack = bottled ? num(data.unitsPerPack) : undefined;
      dto.buyingPrice = data.stockSource.includes('|') ? undefined
        : bottled ? num(data.buyingPrice)
        : data.stockSource === 'SELF' ? num(data.buyingOne)
        : num(data.makeCost);
      dto.price = data.price;
      const count = Number(data.saleUnitCount) || 1;
      if (typeof data.stockSource === 'string' && data.stockSource.includes('|')) {
        // "uid|Nusu": made from that stock item, one sale = count x Nusu.
        const [uid, level] = data.stockSource.split('|');
        dto.stockSource = uid;
        if (level) {
          dto.saleUnitName = level;
          dto.saleUnitCount = count;
        } else {
          dto.unitsPerSale = count;
        }
        // Then the other stock items it takes (the rice of a wali samaki).
        const primary = this.stockItems.find((s) => s.uid === uid);
        const recipe = this.dialog.open(RecipeDialogComponent, {
          width: '620px',
          maxWidth: '95vw',
          autoFocus: false,
          data: {
            serviceName: data.serviceName,
            primaryUid: uid,
            primaryLabel: `${primary?.serviceName ?? ''} · ${count} ${level || primary?.unit || ''}`.trim(),
            stockItems: this.stockItems,
            current: row?.extraIngredients,
          },
        });
        recipe.afterClosed().subscribe((extras?: ExtraIngredientDTO[]) => {
          // Closed without choosing: keep what is stored.
          dto.extraIngredients = extras ?? this.storedExtras(row, uid);
          this.saveService(dto, !!row, isStockItem ? undefined : this.areaPricesOf(data));
        });
        return;
      } else {
        dto.stockSource = data.stockSource;
      }
    }
    this.saveService(dto, !!row, isStockItem ? undefined : this.areaPricesOf(data));
  });
}

/** The extras stored on a service, in the form saving sends them. */
private storedExtras(row: any, primaryUid: string): ExtraIngredientDTO[] {
  return parseExtraIngredients(row?.extraIngredients)
    .filter((x) => x.uid !== primaryUid)
    .map((x) => x.unit
      ? { stockItemUid: x.uid, saleUnitName: x.unit, saleUnitCount: x.count ?? 1 }
      : { stockItemUid: x.uid, unitsPerSale: x.units });
}

/** The area prices typed on the form: blank clears that area back to Kawaida. */
private areaPricesOf(data: any): Record<string, number | null> | undefined {
  const areas = this.areaStore.areas();
  if (!areas.length) return undefined;
  const out: Record<string, number | null> = {};
  for (const a of areas) {
    const v = Number(data?.['area_' + a.uid]);
    out[a.uid] = v > 0 ? v : null;
  }
  return out;
}

private saveService(dto: BarServiceDTO, editing: boolean, areaPrices?: Record<string, number | null>) {
    this.service.saveBarEntity(dto).subscribe({
      next: (response) => {
        const uid = (response?.data as any)?.uid;
        if (response?.data && areaPrices && uid) {
          this.areaStore.setPrices(uid, areaPrices).subscribe({ error: () => {} });
        }
        if (response?.data) {
          this.alertService.show('success', this.translate.instant(editing ? 'PRODUCT_FORM.UPDATED' : 'PRODUCT_FORM.SAVED'));
          this.findBarServicePage();
          this.cdr.markForCheck();
        } else if (response?.message) {
          this.alertService.show('error', response.message);
        }
      },
      error: (error) => console.error('Error saving service:', error),
    });
}

   onViewRecord(row: any) {
    this.dialog.open(ServiceDetailsDialogComponent, {
      width: '480px',
      maxWidth: '95vw',
      data: { ...row, recipeText: this.recipeText(row) },
    });
   }

/** The other stock items a service takes, in words: "Mchele 1 Sahani + Maharage 2 Kikombe". */
recipeText(service: any): string {
  return parseExtraIngredients(service?.extraIngredients)
    .map((x) => {
      const item = this.stockItems.find((s) => s.uid === x.uid);
      const name = item?.serviceName ?? '?';
      return x.unit ? `${name} ${x.count ?? 1} ${x.unit}` : `${name} ${x.units} ${item?.unit ?? ''}`.trim();
    })
    .join(' + ');
}

   param:PageableParam = {
    page: 0,
    size: 5,
  }
  onPageChange(newPage: number) {
    this.param.page = newPage;
  }


serviceDataSource = new MatTableDataSource<BarServiceEntity>([]);
serviceEditUID:string='';
tableConfig = {
  displayedColumns: [
    { field: 'serviceName', header: 'SERVICE NAME' },
    { field: 'serviceCode', header: 'SERVICE CODE' },
    { field: 'price', header: 'PRICE' },
    { field: 'category', header: 'CATEGORY' },
    { field: 'buyingPrice', header: 'BUYING PRICE' },
    { field: 'status', header: 'STATUS' }
  ] as TableColumn[]
};

/** Huduma in Mipangilio's groups (owner, 2026-12-04): '' = all, a group uid, or 'MAPISHI'. */
catalogGroups: CatalogGroup[] = [];
serviceGroup = '';

loadCatalogGroups() {
  this.catalogService.groups().subscribe({
    next: (r) => { this.catalogGroups = r.data || []; this.cdr.markForCheck(); },
    error: () => {},
  });
}

hasDishes(): boolean {
  return this.catalogMissing.some((c) => c.category === 'MAPISHI');
}

private serviceGroupBase(): string | null {
  if (!this.serviceGroup) return null;
  if (this.serviceGroup === 'MAPISHI') return 'MAPISHI';
  return (this.catalogGroups.find((g) => g.uid === this.serviceGroup)?.baseCategory || '').toUpperCase() || null;
}

setServiceGroup(uid: string) {
  if (this.serviceGroup === uid) return;
  this.serviceGroup = uid;
  this.page = 0;
  this.findBarServicePage();
}

/** Services tab: the services, or the stock items (malighafi) they are made from. */
serviceKindView: 'SERVICES' | 'STOCK_ITEMS' = 'SERVICES';

setServiceKindView(view: 'SERVICES' | 'STOCK_ITEMS') {
  if (this.serviceKindView === view) {
    return;
  }
  this.serviceKindView = view;
  this.page = 0;
  this.findBarServicePage();
}

/** Services tab search: name, code or description. */
serviceSearch = '';
private serviceSearchTimer?: ReturnType<typeof setTimeout>;

onServiceSearch(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  clearTimeout(this.serviceSearchTimer);
  // Wait for a pause in typing rather than asking the backend per keystroke.
  this.serviceSearchTimer = setTimeout(() => {
    this.serviceSearch = value.trim();
    this.page = 0;
    this.findBarServicePage();
  }, 300);
}

clearServiceSearch(input: HTMLInputElement) {
  input.value = '';
  clearTimeout(this.serviceSearchTimer);
  this.serviceSearch = '';
  this.page = 0;
  this.findBarServicePage();
}

findBarServicePage() {
  this.loadCatalogMissing();
  this.barServiceAddForm = false;
  this.barServiceInfo = false;
  this.barServiceEntity = {};

  this.param = {
    page: this.page,
    size: this.size,
    searchParam: this.serviceSearch || undefined,
    // Malighafi is picked as a service's source, not listed among the services.
    filter: this.serviceKindView === 'SERVICES' && this.serviceGroupBase() ? 'SERVICES:' + this.serviceGroupBase() : this.serviceKindView,
  };

  // Names for the recipes shown in the list ("+ Mchele 1 Sahani").
  if (!this.stockItems.length) {
    this.loadStockItems(() => this.cdr.markForCheck());
  }
  this.service.findBarServicePage(this.param).subscribe({
    next: (response) => {
      if (response) {
        this.serviceDataSource.data = response.data || [];

        // Pagination information kutoka backend
        this.totalElements = response.totalElements || 0;
        this.totalPages = response.totalPages || 0;

        console.log('Page:', this.page);
        console.log('Size:', this.size);
        console.log('Total Elements:', this.totalElements);
        console.log('Total Pages:', this.totalPages);
        console.log('Services:', this.serviceDataSource.data);

        this.cdr.detectChanges();
      }
    },

    error: (error) => {
      console.error('Error fetching bar service page:', error);
    }
  });
}

previousPage() {
  if (this.page > 0) {
    this.page--;
    this.findBarServicePage();
  }
}

nextPage() {
  if (this.page < this.totalPages - 1) {
    this.page++;
    this.findBarServicePage();
  }
}



   onEditRecord(row: any) {
    this.serviceEditUID = row.uid;
    if (row.kind === 'STOCK_ITEM') {
      this.openStockItemDialog(row);
    } else {
      this.loadStockItems(() => this.openServiceDialog('SERVICE', row));
    }
   }
   onDeleteRecord(row:any){
    const dialogRef = this.dialog.open(DeleteConfirmationComponent, {
      width: '420px',
      maxWidth: '95vw',
      disableClose: true,
      data: {
        itemName: row.serviceName || row.serviceCode || 'Service',
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.deleteService(row.uid);
      }
    });
   }

    private deleteService(serviceUID: string): void {
    this.service.deleteServiceBarByUID(serviceUID).subscribe({
      next:(res)=>{
        if(res){
          console.log('Service Deleted Successfully', res.data);
          this.alertService.show('success', this.translate.instant('PRODUCT_FORM.DELETED'));
          this.findBarServicePage();
          this.cdr.markForCheck();
        }
      },
      error:(error)=>{
        console.error('Error Occurred', error)
        this.alertService.show('error', this.translate.instant('PRODUCT_FORM.DELETE_FAILED'));
      }
    })
   }



   /****
    * ************************************************************************** COMMISSIONS METHODS*****************************************************************
    *
    * Every service is listed with its split. Choosing one opens the split
    * editor: a percentage per bucket, typed directly - what is typed is what
    * is stored (the backend keeps whole percentages) - with the Tshs each
    * comes to on one unit shown beside it.
    */

// Shared with the Services and Users tabs, which page with the same fields.
page = 0;
size = 5;
totalElements = 0;
totalPages = 0;

readonly commissionBuckets: { key: keyof CommissionDTO; label: string }[] = [
  { key: 'staffPercent', label: 'COMMISSION_BREAKDOWN.STAFF' },
  { key: 'ownerPercent', label: 'COMMISSION_BREAKDOWN.OWNER' },
  { key: 'traPercent', label: 'COMMISSION_BREAKDOWN.TRA' },
  { key: 'maintenancePercent', label: 'COMMISSION_BREAKDOWN.MAINTENANCE' },
  { key: 'emergencyPercent', label: 'COMMISSION_BREAKDOWN.EMERGENCY' },
  { key: 'loanPercent', label: 'COMMISSION_BREAKDOWN.LOAN' },
  { key: 'rentPercent', label: 'COMMISSION_BREAKDOWN.RENT' },
  { key: 'lukuPercent', label: 'COMMISSION_BREAKDOWN.LUKU' },
  { key: 'waterPercent', label: 'COMMISSION_BREAKDOWN.WATER' },
  { key: 'stockPurchasePercent', label: 'COMMISSION_BREAKDOWN.STOCK_PURCHASE' },
  { key: 'otherPercent', label: 'COMMISSION_BREAKDOWN.OTHER' },
];

/** Kept so the tab switch (onAction) can still reset it. */
addCommission: Boolean = false;

serviceCommissions: ServiceCommissionRow[] = [];
commissionPage = 0;
commissionSize = 10;
commissionTotalPages = 0;
commissionTotalElements = 0;
commissionSearch = '';
private commissionSearchTimer?: ReturnType<typeof setTimeout>;

/** The service whose split is open in the editor, or null. */
editingService: ServiceCommissionRow | null = null;
/** Percent per bucket key while editing. */
splitDraft: Record<string, number> = {};
savingCommission = false;

/** Services still without a split - they come first in the list and cannot be sold until set. */
commissionMissingCount = 0;
/** Show only those. */
commissionMissingOnly = false;

toggleCommissionMissing() {
  this.commissionMissingOnly = !this.commissionMissingOnly;
  this.commissionPage = 0;
  this.findCommissionPage();
}

/** Mfumo: BaronixTZ's share set by the main office; the 12th part, inside 100% (owner, 2026-12-10). */
mfumoPct = 0;
mfumoBehind = 0;
loadMfumo() {
  this.barService.mfumoMine().subscribe({
    next: (res) => {
      this.mfumoPct = Number(res?.data?.percent) || 0;
      this.mfumoBehind = Number(res?.data?.needResplit) || 0;
      this.cdr.detectChanges();
    },
    error: () => {},
  });
}

findCommissionPage() {
  this.loadMfumo();
  this.editingService = null;
  const params: PageableParam = {
    page: this.commissionPage,
    size: this.commissionSize,
    searchParam: this.commissionSearch || undefined,
    filter: this.commissionMissingOnly ? 'MISSING' : undefined,
  };
  this.barService.countServicesWithoutCommission().subscribe({
    next: (res) => {
      this.commissionMissingCount = Number(res?.data) || 0;
      if (!this.commissionMissingCount && this.commissionMissingOnly) {
        this.commissionMissingOnly = false;
      }
      this.cdr.detectChanges();
    },
  });
  this.barService.findServiceCommissionPage(params).subscribe({
    next: (res) => {
      this.serviceCommissions = res.data ?? [];
      this.commissionTotalPages = res.totalPages ?? 0;
      this.commissionTotalElements = res.totalElements ?? 0;
      this.cdr.detectChanges();
    },
    error: (err) => console.error('Error fetching service commissions:', err),
  });
}

onCommissionSearch(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  clearTimeout(this.commissionSearchTimer);
  this.commissionSearchTimer = setTimeout(() => {
    this.commissionSearch = value.trim();
    this.commissionPage = 0;
    this.findCommissionPage();
  }, 300);
}

changeCommissionPage(page: number) {
  if (page < 0 || page >= this.commissionTotalPages) {
    return;
  }
  this.commissionPage = page;
  this.findCommissionPage();
}

openSplitEditor(row: ServiceCommissionRow) {
  this.editingService = row;
  this.splitDraft = {};
  for (const bucket of this.commissionBuckets) {
    this.splitDraft[bucket.key] = Number(row[bucket.key]) || 0;
  }
  // No stock share yet and the buying price is known: start from what one unit costs.
  const noStockShare = !row.commissionUid || !Number(row.stockPurchasePercent);
  if (noStockShare && row.suggestedStockPercent != null) {
    this.splitDraft['stockPurchasePercent'] = row.suggestedStockPercent;
  }
  this.cdr.detectChanges();
  // The editor sits above the list; bring it into view from a row far down.
  document.querySelector('.split-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

closeSplitEditor() {
  this.editingService = null;
  this.cdr.detectChanges();
}

get draftTotal(): number {
  return this.mfumoPct + this.commissionBuckets.reduce((sum, b) => sum + (Number(this.splitDraft[b.key]) || 0), 0);
}

/** Tshs a percentage of the selling price comes to, on one unit. */
bucketAmount(percent: number): number {
  const price = Number(this.editingService?.price) || 0;
  return (price * (Number(percent) || 0)) / 100;
}

/**
 * How the Stock Purchase share comes about, in words: "Katoni 48,000 ÷ 24 =
 * 2,000 kwa chupa · bei ya kuuza 3,000 → 67%". Null without a buying price.
 */
get stockWorking(): string | null {
  const s = this.editingService;
  if (!s || s.unitCost == null) {
    return null;
  }
  const n = (v: number | null | undefined) => Number(v ?? 0).toLocaleString('en-US');
  const label = (u: string | null | undefined, fallback: string) =>
    u ? this.translate.instant(unitKey(u)) : this.translate.instant(fallback);
  const unit = label(s.unit, 'COMMISSION_FORM.STOCK_UNIT').toLowerCase();
  const perPack = Number(s.unitsPerPack) || 1;
  const params = {
    pack: label(s.packUnit, 'COMMISSION_FORM.STOCK_PACK'),
    buy: n(s.buyingPrice),
    per: perPack,
    cost: n(s.unitCost),
    unit,
    price: n(s.price),
    pct: s.suggestedStockPercent ?? '-',
  };
  let text = this.translate.instant(perPack > 1 ? 'COMMISSION_FORM.STOCK_WORK_PACK' : 'COMMISSION_FORM.STOCK_WORK_SINGLE', params);
  if (s.stockSourceName) {
    text += ' · ' + this.translate.instant('COMMISSION_FORM.STOCK_WORK_SOURCE', {
      name: s.stockSourceName,
      n: s.unitsPerSale || 1,
    });
  }
  return text;
}

/** Sold at or below what it costs to buy. */
get sellsAtLoss(): boolean {
  const s = this.editingService;
  return !!s && s.unitCost != null && (Number(s.price) || 0) <= s.unitCost;
}

/** The suggested share is known and differs from what is typed. */
get canApplyStockSuggestion(): boolean {
  const pct = this.editingService?.suggestedStockPercent;
  return pct != null && (Number(this.splitDraft['stockPurchasePercent']) || 0) !== pct;
}

applyStockSuggestion() {
  const pct = this.editingService?.suggestedStockPercent;
  if (pct != null) {
    this.splitDraft['stockPurchasePercent'] = pct;
    this.cdr.detectChanges();
  }
}

saveCommission() {
  if (!this.editingService || this.savingCommission) {
    return;
  }
  const bad = this.commissionBuckets.some(b => {
    const v = Number(this.splitDraft[b.key]) || 0;
    return v < 0 || v > 100 || !Number.isInteger(v);
  });
  if (bad) {
    this.alertService.show('error', this.translate.instant('COMMISSION_FORM.WHOLE_NUMBERS'));
    return;
  }
  if (this.draftTotal > 100) {
    this.alertService.show('error', this.translate.instant('COMMISSION_FORM.OVER_100', { total: this.draftTotal }));
    return;
  }

  const dto: CommissionDTO = {
    uid: this.editingService.commissionUid || undefined,
    barServiceUID: this.editingService.serviceUid,
  };
  for (const bucket of this.commissionBuckets) {
    (dto as any)[bucket.key] = Number(this.splitDraft[bucket.key]) || 0;
  }

  this.savingCommission = true;
  this.barService.saveCommissions(dto).subscribe({
    next: (res) => {
      this.savingCommission = false;
      if (res?.data) {
        this.alertService.show('success', this.translate.instant('COMMISSION_FORM.SAVED', { name: this.editingService?.serviceName ?? '' }));
        this.findCommissionPage();
      }
    },
    error: (err) => {
      this.savingCommission = false;
      console.error('Error saving commission:', err);
    },
  });
}

deleteCommission(row: any) {
  const dialogRef = this.dialog.open(DeleteConfirmationComponent, {
    width: '420px',
    maxWidth: '95vw',
    disableClose: true,
    data: { itemName: row.serviceName },
  });
  dialogRef.afterClosed().subscribe((confirmed: boolean) => {
    if (!confirmed) {
      return;
    }
    this.barService.deleteCommission(row.commissionUid).subscribe({
      next: () => {
        this.alertService.show('success', this.translate.instant('COMMISSION_FORM.DELETED'));
        this.findCommissionPage();
      },
      error: (err) => console.error('Error deleting commission:', err),
    });
  });
}




userDataSource: UserTableData[] = [];

/** Users tab search: username, name, phone, email or role. */
userSearch = '';
private userSearchTimer?: ReturnType<typeof setTimeout>;

onUserSearch(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  clearTimeout(this.userSearchTimer);
  this.userSearchTimer = setTimeout(() => {
    this.userSearch = value.trim();
    this.page = 0;
    this.findUserPageByBranch();
  }, 300);
}

clearUserSearch(input: HTMLInputElement) {
  input.value = '';
  clearTimeout(this.userSearchTimer);
  this.userSearch = '';
  this.page = 0;
  this.findUserPageByBranch();
}

findUserPageByBranch() {
  this.loadStoreKeepers();

  const params: PageableParam = {
    page: this.page,
    size: this.size,
    searchParam: this.userSearch || undefined
  };

  this.barService.findUserPageByBranch(params).subscribe({

    next: (res) => {

      if (res.data) {

        this.userDataSource = res.data.map((user: any): UserTableData => ({

          uid: user.uid,

          username: user.username || '--',

          firstName: user.firstName,

          lastName: user.lastName,

          fullName: [
            user.firstName,
            user.middleName,
            user.lastName
          ]
            .filter(Boolean)
            .join(' ') || '--',

          roleName: user.roles?.[0]?.name || '--',

          branchName: user.branch?.branchName || '--',

          isBlocked: user.isBlocked === true

        }));

        this.totalElements = res.totalElements;
        this.totalPages = res.totalPages;

        this.page = res.currentPage;
        this.size = res.size;

        this.cdr.detectChanges();

        console.log('User Table Data:', this.userDataSource);
      }

    },

    error: (err) => {
      console.error('Error fetching users:', err);
    }

  });
}

addUser(): void {

  // The roles have to be in hand before the dialog opens: the role is
  // chosen while registering, not in a second step afterwards, and only
  // the ones this viewer is allowed to grant are offered.
  this.userService.findRoleByBranch().subscribe({

    next: (roleRes) => {
      const assignableRoleNames = this.getAssignableRoleNames();
      const roles = (roleRes.data || []).filter((role: any) =>
        assignableRoleNames.includes(String(role.name).toUpperCase())
      );
      this.openAddUserDialog(roles);
    },

    error: () => {
      // Without the list the dialog would ask for a role it cannot offer,
      // so let it through without one and fall back to Assign role.
      this.openAddUserDialog([]);
    },
  });
}

private openAddUserDialog(roles: any[]): void {

  const dialogRef = this.dialog.open(SelectStaffDialogComponent, {
    width: '560px',
    maxWidth: '95vw',
    data: { roles },
  });

  dialogRef.afterClosed().subscribe((staff) => {

    if (!staff) {
      return;
    }

    const userDTO: UserDTO = {
      firstName: staff.firstName,
      middleName: staff.middleName,
      lastName: staff.lastName,
      gender: staff.gender,
      dob: staff.dateOfBirth,
      phone: staff.phoneNumber,
      email: staff.email,
      address: staff.address,
      role: staff.role,
      branch: this.visibility.getBranchUID(),
    };

    this.userService.saveUser(userDTO).subscribe({

      next: (res) => {
        if (res.data) {
          this.alertService.show('success', 'User Added');
          this.showActivationCode(res.data, staff.phoneNumber);
          this.findUserPageByBranch();
          this.cdr.markForCheck();
        }
      },

      error: (err) => {
        this.alertService.show('error', err?.error?.message || 'Failed to add user');
      }
    });
  });
}

roles: any[] = [];
userRoles: any[] = [];
selectedRoleUIDs: string[] = [];

// What roles the currently logged-in user is allowed to grant, based on
// their own role. ROOT can assign anything; everyone else can only hand
// out roles below their own rank.

/**
 * Shows the one-time code to whoever just registered someone, so the person
 * standing at the counter can sign in straight away instead of waiting on a
 * text. It is the only moment the code is readable - it is stored hashed.
 */
private showActivationCode(data: any, phone?: string): void {

  if (!data?.activationCode) {
    return;
  }

  this.dialog.open(ActivationCodeDialogComponent, {
    width: '420px',
    maxWidth: '95vw',
    disableClose: true,
    data: {
      username: data.user?.username ?? '',
      activationCode: data.activationCode,
      validHours: data.validHours ?? 72,
      phone,
    },
  });
}

private getAssignableRoleNames(): string[] {

  if (this.visibility.hasRole('ROOT')) {
    return ['ROOT', 'STAFF', 'DIRECTOR', 'ADMIN', 'CEO', 'MANAGER', 'COUNTER', 'CHEF', 'JUICE', 'BISS', 'SHISHER', 'POOL', 'CASHIER'];
  }
  if (this.visibility.hasRole('DIRECTOR')) {
    return ['STAFF', 'MANAGER', 'CEO', 'COUNTER', 'CHEF', 'JUICE', 'BISS', 'SHISHER', 'POOL', 'CASHIER'];
  }
  if (this.visibility.hasRole('CEO')) {
    return ['CASHIER', 'MANAGER', 'COUNTER', 'CHEF', 'JUICE', 'BISS', 'SHISHER', 'POOL'];
  }
  if (this.visibility.hasRole('STAFF')) {
    return ['CEO', 'CASHIER', 'MANAGER', 'COUNTER', 'CHEF', 'JUICE', 'BISS', 'SHISHER', 'POOL'];
  }

  return [];
}

/** Which row is mid-request, so its button cannot be pressed twice. */
blockingUid: string | null = null;

/**
 * Revokes a branch user's access, or gives it back.
 *
 * Deliberately not a delete. Their uid is what branches.created_by, the
 * commission payouts and the subscription payments all point at - removing
 * the row would orphan every one of those and quietly change what people
 * are owed. This stops the login and leaves the history standing, which is
 * what "they no longer work here" actually means.
 */
onToggleAccess(user: UserTableData): void {

  if (this.blockingUid) {
    return;
  }

  const revoking = !user.isBlocked;

  this.dialog.open(ComfirmDialogComponent, {
    width: '440px',
    maxWidth: '95vw',
    data: {
      title: this.translate.instant(
        revoking ? 'SETTING_PAGE.REVOKE_TITLE' : 'SETTING_PAGE.RESTORE_TITLE'),
      message: this.translate.instant(
        revoking ? 'SETTING_PAGE.REVOKE_MESSAGE' : 'SETTING_PAGE.RESTORE_MESSAGE',
        { name: user.fullName }),
      confirmLabel: this.translate.instant(
        revoking ? 'SETTING_PAGE.BTN_REVOKE_USER' : 'SETTING_PAGE.BTN_RESTORE_USER'),
    },
  }).afterClosed().subscribe(confirmed => {

    if (!confirmed) {
      return;
    }

    this.blockingUid = user.uid;

    this.barService.setUserBlocked(user.uid, revoking).subscribe({

      next: (res) => {
        this.blockingUid = null;
        const outcome = res?.data;

        if (outcome === 'BLOCKED' || outcome === 'RESTORED') {
          // Changed in place: refetching the page would only make it blink.
          user.isBlocked = revoking;
          this.alertService.show('success', this.translate.instant(
            revoking ? 'SETTING_PAGE.REVOKED' : 'SETTING_PAGE.RESTORED'));
        } else {
          this.alertService.show('warning', this.accessMessage(outcome));
        }
        this.cdr.markForCheck();
      },

      error: () => {
        this.blockingUid = null;
        this.alertService.show('error', this.translate.instant('SETTING_PAGE.ACCESS_FAILED'));
        this.cdr.markForCheck();
      },
    });
  });
}

private accessMessage(code: string | undefined): string {
  const known: Record<string, string> = {
    NOT_YOURSELF: 'SETTING_PAGE.NOT_YOURSELF',
    NOT_ROOT: 'SETTING_PAGE.NOT_ROOT',
    NOT_FOUND: 'SETTING_PAGE.USER_NOT_FOUND',
    MISSING_DATA: 'SETTING_PAGE.ACCESS_FAILED',
  };
  return this.translate.instant(known[code ?? ''] ?? 'SETTING_PAGE.ACCESS_FAILED');
}

/**
 * Opens the role dialog. Its old name promised a view, and the button said
 * so - but nothing here views anything. It loads the roles this branch may
 * grant and asks which of them this person holds.
 */
onAssignRole(user: UserTableData): void {

  this.userService.findUserByUID(user.uid).subscribe({

    next: (userRes) => {

      this.userRoles = Array.isArray(userRes.data)
        ? userRes.data
        : [userRes.data];

      const currentRoleUIDs = this.userRoles
        .map((userRole: any) => userRole?.roleUID)
        .filter(Boolean);

      this.userService.findRoleByBranch().subscribe({

        next: (roleRes) => {

          const assignableRoleNames = this.getAssignableRoleNames();
          const allRoles = roleRes.data || [];

          // Only offer roles the viewer is allowed to grant - but never
          // hide a role the user already has, otherwise saving would
          // silently strip a role the viewer isn't even allowed to touch.
          this.roles = allRoles.filter((role: any) =>
            assignableRoleNames.includes(String(role.name).toUpperCase()) ||
            currentRoleUIDs.includes(role.uid)
          );

          this.selectedRoleUIDs = this.roles
            .filter((role: any) => currentRoleUIDs.includes(role.uid))
            .map((role: any) => role.uid);

          this.openRoleDialog(user);

          this.cdr.markForCheck();
        },

        error: (err) => {
          console.error('Error fetching roles:', err);
        }
      });

      this.cdr.markForCheck();
    },

    error: (err) => {
      console.error('Error fetching user roles:', err);
    }
  });
}

openRoleDialog(user: UserTableData): void {

  const dialogRef = this.dialog.open(UserRoleDialogComponent, {
    width: '500px',
    maxWidth: '95vw',
    autoFocus: false,

    data: {
      user: user,
      roles: this.roles,
      selectedRoleUIDs: [...this.selectedRoleUIDs]
    }
  });

  dialogRef.afterClosed().subscribe(result => {

    if (result) {

      const assignUserRoleDTO: AssignUserRoleDTO = {
        userUID: result.userUID,
        roleUIDS: result.roleUIDs
      };

      this.userService.assignOrUnAssignUserRole(assignUserRoleDTO).subscribe({

        next: (res) => {
          if (res.data) {
            this.alertService.show('success', 'Role Assigned');
            this.findUserPageByBranch();
            this.cdr.markForCheck();
          }
        },

        error: (err) => {
          this.alertService.show('error', err?.error?.message || 'Failed to update role');
        }
      });
    }
  });
}

}
