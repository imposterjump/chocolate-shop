// Every page of the app, for shots, check-layout, check-glass and the accessibility test. Whoever builds a page adds it.
//   status  what the server answers, if it is not 200
//   press   what is pressed after the page has opened, one after the other
//   shows   what has to be there after it: some parts are loaded only when they are needed
//   phone   exists only on phones
//   wanted  the errors that belong to the page. Every other one in the console is a finding
//   isTeam  only the team sees it: the owner from .env signs in
//   isFull  opened by somebody who has put every chocolate into the cart
//   isOmar  the same, and signed in as the sample customer
//   path    [name] is the secret of an order, see sample-order.ts
//   orders  opened by a device that remembers these
//   first   what a phone shows before anybody scrolls ("Visible at once" in PAGES.md), the main action first

/** @typedef {{ name: string; path: string; status?: number; press?: string | string[]; shows?: string; phone?: boolean; wanted?: RegExp; isTeam?: boolean; isFull?: boolean; isOmar?: boolean; orders?: string[]; first?: string[] }} Page */

const BOXES = ['.shelf .btn', '.word[data-on] h2', '.word[data-on] p', '.piece', '.shelf > p', '.turns a'];
const slab = (title) => ['.slab .btn[data-kind=main]', '.piece', `.slab ${title}`, `.slab ${title} + p`, '.slab .btn'];
const WELCOME = [...slab('h2'), '.slab .text-link'];
const ROW = [...BOXES, '.mine a'];
const ITEM = ['.bar .btn', '.piece', 'h1', 'h1 + p', '.option', 'div:has(> .option) + p'];
const MENU = { press: '.menu-button', shows: '.menu', phone: true, first: ['.menu a', '.menu button', '.menu label'] };

const CHECKOUT = { path: '/checkout', isFull: true };
const ACCOUNT = { path: '/account', isOmar: true };
const MINE = { path: '/orders', orders: ['ready', 'placed', 'delivered', 'cancelled'] };
const CHANGE = 'section:last-child p:last-child .text-link';
const GIFT = '.option:has([type=checkbox])';

/** @type {Page[]} */
export const PAGES = [
  { name: 'home', path: '', first: BOXES },
  { name: 'home-next', path: '', orders: ['ready'], phone: true, first: ROW },
  { name: 'home-last', path: '', orders: ['delivered'], phone: true, first: ROW },
  { name: 'sign-in', path: '/sign-in', first: WELCOME },
  { name: 'sign-in-back', path: '/sign-in?error=access_denied', first: WELCOME },
  { name: 'list', path: '/shop', first: ['.list li:first-child .buy button', 'h1', '.list > li:nth-child(-n+3) h2'] },
  {
    name: 'list-cart',
    path: '/shop',
    isFull: true,
    phone: true,
    shows: '.total small',
    first: ['.bar .btn', '.bar .total', 'h1', '.list > li:nth-child(-n+2) .buy button', '.list > li:first-child h2'],
  },
  { name: 'item', path: '/shop/the-rose-box', first: ITEM },
  { name: 'item-rare', path: '/shop/raspberry-and-rose', first: ITEM },
  { name: 'item-gift', path: '/shop/the-evening-box', press: 'summary', shows: '.plaque' },
  { name: 'item-gone', path: '/shop/nothing', status: 404 },
  { name: 'cart-empty', path: '/cart', shows: '.none', first: ['.none .btn', '.piece', 'h1'] },
  {
    name: 'cart',
    path: '/cart',
    isFull: true,
    shows: '.total small',
    first: ['.bar .btn', 'h1', '.way', '.line:nth-child(-n+4)', '.total'],
  },
  {
    name: 'checkout',
    path: '/checkout',
    isFull: true,
    shows: '.total small',
    first: ['.order .btn', 'h1', '.look summary', '.option-cells', '.total'],
  },
  { name: 'checkout-wrong', ...CHECKOUT, press: [GIFT, '[type=submit]'], shows: '[aria-invalid]' },
  {
    name: 'checkout-pickup',
    ...CHECKOUT,
    press: ['.option:has([name=way]) >> nth=1', '[type=submit]'],
    shows: 'form:not(:has([aria-busy=true])) [data-wrong]', // a total that is being asked for is pale
  },
  { name: 'checkout-code', ...CHECKOUT, press: '.sums .text-link', shows: '.sums .input' },
  { name: 'calendar', ...CHECKOUT, press: ['.option:has([name=when]) >> nth=1', 'button.cell'], shows: '.calendar' },
  {
    name: 'pay',
    path: '/checkout/pay/[waiting]',
    first: ['.bar .btn', 'h1', '.demo', '.card > :first-child', '.bar .total'],
  },
  { name: 'order', path: '/orders/[placed]', first: ['.slab h1', '.slab h1 + p', '.piece', '.steps li'] },
  {
    name: 'order-waiting',
    path: '/orders/[waiting]',
    first: ['.slab .btn', '.slab h1', '.slab h1 + p', '.piece'],
  },
  { name: 'order-late', path: '/orders/[late]', first: ['.slab .text-link', '.slab h1', '.piece', '.steps li'] },
  { name: 'order-moved', path: '/orders/[moved]', first: ['.slab h1', '.slab h1 + p', '.piece', '.steps li'] },
  { name: 'order-pickup', path: '/orders/[ready]', first: ['.slab h1', '.slab h1 + p', '.piece', '.steps li'] },
  { name: 'order-delivered', path: '/orders/[delivered]' },
  { name: 'order-cancelled', path: '/orders/[cancelled]', first: ['.slab h1', '.slab h1 + p', '.piece'] },
  { name: 'order-cancel', path: '/orders/[placed]', press: '.ordered button.text-link', shows: '.dialog' },
  { name: 'receipt', path: '/orders/[placed]?print=1' },
  { name: 'order-gone', path: '/orders/nothing', status: 404, first: ['main .btn'] },
  { name: 'my-orders', ...MINE, first: ['h1', '.current:first-of-type h2', '.current:first-of-type .btn'] },
  { name: 'my-orders-forget', ...MINE, press: 'p > button.text-link', shows: '.dialog' },
  { name: 'my-orders-none', path: '/orders', first: ['main [name=number]', 'h1', 'main summary', 'main .btn'] },
  { name: 'my-orders-wrong', path: '/orders', press: 'main .btn', shows: '[role=alert]:not(:empty)' },
  { name: 'account', ...ACCOUNT, first: ['h1', '.current:first-of-type h2', '.current:first-of-type .btn'] },
  { name: 'account-change', ...ACCOUNT, press: CHANGE, shows: '#me form' },
  { name: 'account-delete', ...ACCOUNT, press: `${CHANGE} >> nth=2`, shows: '.dialog' },
  {
    name: 'checkout-known',
    path: '/checkout',
    isOmar: true,
    shows: '.total small',
    first: ['.order .btn', 'h1', '.option-cells', '.total'],
  },
  { name: 'about', path: '/about' },
  { name: 'refunds', path: '/refunds' },
  { name: 'privacy', path: '/privacy' },
  { name: 'terms', path: '/terms' },
  { name: 'menu', path: '', ...MENU },
  { name: 'menu-on-paper', path: '/nothing', status: 404, ...MENU },
  { name: 'not-found', path: '/nothing', status: 404, first: ['main .btn'] },
  { name: 'error', path: '/style?crash=1', status: 500, wanted: /React error #441/, first: ['main .btn'] },
  { name: 'parts', path: '/style', wanted: /products\/none/ },
  { name: 'stage', path: '/style/stage', first: slab('h1') },
  { name: 'stage-menu', path: '/style/stage', ...MENU },
  { name: 'admin-login', path: '/admin/login', first: ['.btn', '.input'] },
  { name: 'admin-forgot', path: '/admin/forgot', first: ['.btn', '.input'] },
  { name: 'admin-reset', path: '/admin/reset?token=old', first: ['.btn', '.input'] },
  {
    name: 'dashboard',
    path: '/admin',
    isTeam: true,
    first: ['.figures > :first-child dd', '.figures dd', 'h1', 'section:has(.attention) h2'],
  },
  { name: 'dashboard-long', path: '/admin?period=90', isTeam: true },
  {
    name: 'dashboard-table',
    path: '/admin',
    isTeam: true,
    press: 'section button.text-link',
    shows: 'section:has(button) .rows',
  },
  { name: 'items', path: '/admin/items', isTeam: true, first: ['tbody tr:first-child a'] },
  { name: 'editor', path: '/admin/items', isTeam: true, press: 'tbody a', shows: '.fields' },
  { name: 'orders', path: '/admin/orders', isTeam: true, first: ['tbody tr:first-child a', '.tabs a'] },
  { name: 'orders-found', path: '/admin/orders?q=[long]&sort=-total', isTeam: true },
  { name: 'orders-none', path: '/admin/orders?q=nobody', isTeam: true, first: ['.orders > p a', '[name=q]'] },
  { name: 'orders-filter', path: '/admin/orders?date=placed-90', isTeam: true, phone: true },
  { name: 'orders-waiting', path: '/admin/orders?tab=waiting', isTeam: true, first: ['.tabs [aria-current]'] },
  { name: 'one-order', path: '/admin/orders/[desk]', isTeam: true, first: ['.details .bar .btn', 'h1'] },
  {
    name: 'prepare',
    path: '/admin/orders/prepare',
    isTeam: true,
    first: ['h1', 'section:first-of-type tr:first-child td'],
  },
  { name: 'slip', path: '/admin/orders/[desk]?print=1', isTeam: true, first: ['h1'] },
  { name: 'clients', path: '/admin/clients', isTeam: true, first: ['tbody tr:first-child a'] },
  { name: 'clients-none', path: '/admin/clients?q=[long]', isTeam: true, first: ['[name=q]'] },
  { name: 'client', path: '/admin/clients/[client]', isTeam: true, first: ['h1', 'tbody tr:first-child a'] },
  { name: 'codes', path: '/admin/codes', isTeam: true, first: ['tbody tr:first-child a'] },
  { name: 'code', path: '/admin/codes', isTeam: true, press: 'tbody a', shows: '.fields' },
  { name: 'code-new', path: '/admin/codes/new', isTeam: true, first: ['[name=code]'] },
  { name: 'settings', path: '/admin/settings', isTeam: true, first: ['.sheet > div > .switch'] },
  {
    name: 'settings-open',
    path: '/admin/settings',
    isTeam: true,
    press: ['summary >> nth=0', 'summary >> nth=3', 'summary >> nth=8'],
    shows: '[name="extras.1.nameEn"]',
  },
  {
    name: 'settings-team',
    path: '/admin/settings/team',
    isTeam: true,
    press: ['summary >> nth=0', 'main [aria-expanded]', 'main [type=submit]'],
    shows: 'main [aria-invalid]',
  },
  { name: 'settings-me', path: '/admin/settings/me', isTeam: true, first: ['.lines label', 'h1', '.lines button'] },
  { name: 'stock', path: '/admin/stock', isTeam: true, first: ['.stock > :first-child .input'] },
  { name: 'admin', path: '/style/admin' },
  { name: 'admin-menu', path: '/style/admin', ...MENU, first: ['.menu a', '.menu button'] },
  {
    name: 'admin-unsaved',
    path: '/style/admin',
    press: '.sheet-head .btn',
    shows: '.bar',
    first: ['.bar .btn[type=submit]'],
  },
];
