/** A key that nobody else has. `crypto.randomUUID` is missing on a phone that opens this PC over plain http. */
export const newKey = () => crypto.getRandomValues(new Uint32Array(4)).join('-');

/** What a key or an id of ours looks like, before anybody asks the database for it. */
export const ID = /^[\w-]{1,50}$/;
