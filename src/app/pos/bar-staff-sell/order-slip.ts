/**
 * The slip a waiter hands over at the counter / kitchen with an order they send
 * (owner, 2026-12-26): big, few words, one per place. Not a receipt - no money
 * was taken - and it says so.
 */
export interface OrderSlip {
  place: string;
  store?: string | null;
  billCode: string;
  area?: string | null;
  staff: string;
  when: Date;
  lines: { quantity: number; name: string; serving?: string; amount: number; back?: boolean }[];
}

const PAPER_MM = 58;

const esc = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const money = (n: number) => n.toLocaleString('en-US');
const two = (n: number) => String(n).padStart(2, '0');

export function orderSlipHtml(s: OrderSlip): string {
  const d = s.when;
  const total = s.lines.reduce((sum, l) => sum + l.amount, 0);
  return `<section class="slip">
    <h1>ODA - ${esc(s.place)}</h1>
    ${s.store ? `<h2>${esc(s.store)}</h2>` : ''}
    <h1>BILL ${esc(s.billCode)}${s.area ? ' - ' + esc(s.area) : ''}</h1>
    <p>Mhudumu: ${esc(s.staff)}</p>
    <p>${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}</p>
    <hr>
    ${s.lines.map((l) => `<div class="row"><b>${l.back ? 'RUDISHA: ' : ''}${l.quantity} x ${esc(l.name)}${l.serving ? ` (${esc(l.serving)})` : ''}</b><span>${money(l.amount)}</span></div>`).join('')}
    <hr>
    <div class="row total"><b>JUMLA</b><b>Tshs ${money(total)}</b></div>
    <p class="note">ODA TU - SI RISITI YA MALIPO</p>
  </section>`;
}

/**
 * Prints from a hidden frame, as the receipt does: nothing for a popup blocker to
 * stop. roll: a receipt printer on a computer - the page is exactly as long as the
 * slip, so it never feeds blank paper. Otherwise the slip fills the printer's page.
 */
export function printOrderSlips(slips: OrderSlip[], roll: boolean): void {
  if (!slips.length) {
    return;
  }
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${PAPER_MM}mm;height:10px;border:0;visibility:hidden`;
  document.body.appendChild(frame);
  const win = frame.contentWindow;
  if (!win) {
    frame.remove();
    return;
  }
  win.document.open();
  // Sizes in em of the slip's own type, so one font-size scales all of it. Plain
  // black text only: anything see-through reaches a thermal driver as a picture.
  win.document.write(`<!doctype html><html><head><title>Oda ${esc(slips[0].billCode)}</title><style>
    * { box-sizing: border-box; margin: 0; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #000; }
    .slip { width: 18.26em; margin: 0 auto; padding: .9em .6em; }
    .slip + .slip { break-before: page; page-break-before: always; }
    h1 { font-size: 1.6em; line-height: 1.15; text-align: center; text-transform: uppercase; }
    h2 { font-size: 1.15em; text-align: center; text-transform: uppercase; }
    p { text-align: center; }
    hr { border: 0; border-top: 1px dashed #000; margin: .5em 0; }
    .row { display: flex; justify-content: space-between; gap: .5em; padding: .2em 0; }
    .row b { font-size: 1.25em; text-transform: uppercase; overflow-wrap: anywhere; }
    .row.total b { font-size: 1.1em; text-transform: none; }
    .note { margin-top: .4em; font-size: .85em; }
  </style><style id="page-size"></style></head><body>${slips.map(orderSlipHtml).join('')}</body></html>`);
  win.document.close();
  const tallest = Math.max(...Array.from(win.document.querySelectorAll<HTMLElement>('.slip')).map((el) => el.offsetHeight));
  // Never shorter than it is wide, or the printer turns it on its side.
  const lengthMm = Math.max(Math.ceil((tallest * 25.4) / 96) + 4, PAPER_MM + 12);
  win.document.getElementById('page-size')!.textContent = roll
    ? `@page { size: ${PAPER_MM}mm ${lengthMm}mm; margin: 0; }`
    : `@page { margin: 6mm; } body { font-size: min(calc(100vw / 18.26), calc(100vh * 12 / ${tallest + 8})); }`;
  win.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 500), { once: true });
  win.focus();
  win.print();
  setTimeout(() => frame.isConnected && frame.remove(), 60000);
}
