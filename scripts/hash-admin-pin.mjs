#!/usr/bin/env node
// الاستخدام: node scripts/hash-admin-pin.mjs "رمزك"
import { createHash } from 'node:crypto';

const pin = process.argv[2];
if (!pin) {
  console.error('الاستخدام: node scripts/hash-admin-pin.mjs "رمزك"');
  process.exit(1);
}
console.log(createHash('sha256').update(pin, 'utf8').digest('hex'));
