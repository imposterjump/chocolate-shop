/** A key that nobody else has. `crypto.randomUUID` is missing on a phone that opens this PC over plain http. */
export const newKey = () => crypto.getRandomValues(new Uint32Array(4)).join('-');
