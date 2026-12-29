/** Opens the app for maps on a phone, a page elsewhere. No key, and nothing is loaded from there before somebody presses. */
export const mapLink = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
