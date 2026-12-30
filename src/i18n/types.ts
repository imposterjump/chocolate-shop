import type account from '../../messages/en/account.json';
import type admin from '../../messages/en/admin.json';
import type cart from '../../messages/en/cart.json';
import type checkout from '../../messages/en/checkout.json';
import type common from '../../messages/en/common.json';
import type email from '../../messages/en/email.json';
import type errors from '../../messages/en/errors.json';
import type home from '../../messages/en/home.json';
import type info from '../../messages/en/info.json';
import type item from '../../messages/en/item.json';
import type list from '../../messages/en/list.json';
import type order from '../../messages/en/order.json';
import type { Locale } from './routing';

// A text that does not exist becomes a type error: t('home.titel') does not compile.
declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: {
      account: typeof account;
      admin: typeof admin;
      cart: typeof cart;
      checkout: typeof checkout;
      common: typeof common;
      email: typeof email;
      errors: typeof errors;
      home: typeof home;
      info: typeof info;
      item: typeof item;
      list: typeof list;
      order: typeof order;
    };
  }
}
