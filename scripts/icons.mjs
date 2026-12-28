// Makes all pictures of the icon from src/app/icon.svg. Run it when the icon changes: node scripts/icons.mjs
// One picture is enough for every shape of phone: the letter stands within the inner 80%, the colour reaches the edge.
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';

const png = (size) => sharp('src/app/icon.svg').resize(size).png().toBuffer();

writeFileSync('src/app/apple-icon.png', await png(180));
writeFileSync('public/icon-192.png', await png(192));
writeFileSync('public/icon-512.png', await png(512));

// For browsers that do not know SVG icons, and for whoever asks for this address without looking.
// An .ico is a list with one entry of 16 bytes (width, height, depth, length, start) and the picture itself
const small = await png(32);
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(1, 4);
head.writeUInt8(32, 6);
head.writeUInt8(32, 7);
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(small.length, 14);
head.writeUInt32LE(head.length, 18);
writeFileSync('src/app/favicon.ico', Buffer.concat([head, small]));
