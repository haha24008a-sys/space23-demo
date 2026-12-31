// node test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; }, removeItem: (k) => { delete mem[k]; } };
const { S23, MENU } = new Function(readFileSync(new URL('data.js', import.meta.url)) + ';' + readFileSync(new URL('store.js', import.meta.url)) + ';return {S23, MENU};')();
const at = (s) => new Date(s + '+08:00');

assert.equal(S23.status(at('2027-01-05T09:30')).text, 'Closed now, opens today 10am'); // Tue
assert.equal(S23.status(at('2027-01-05T16:59')).text, 'Open now, until 5pm');
assert.equal(S23.status(at('2027-01-05T17:00')).text, 'Closed now, opens tomorrow 10am');
assert.equal(S23.status(at('2027-01-03T18:30')).text, 'Closed now, opens Tue 10am'); // Sun night, Mon closed
assert.equal(S23.status(at('2027-01-01T09:15')).open, true); // New Year's Day hours beat Friday's
assert.equal(S23.slots('2027-01-04', at('2027-01-01T09:00')).length, 0);
assert.equal(S23.slots('2027-01-05', at('2027-01-01T09:00'))[0], '10:30');
assert.equal(S23.slots('2027-01-05', at('2027-01-01T09:00')).at(-1), '16:00');
assert.equal(S23.slots('2027-01-05', at('2027-01-05T12:07'))[0], '12:45');
assert.equal(S23.slots('2027-01-04', at('2027-01-05T12:00')).length, 0);
assert.equal(S23.phone('+65 9123 4567'), '91234567');
assert.equal(S23.phone('6123 4567'), null);
const o = S23.addOrder({ name: 'A', phone: '91234567', date: '2027-01-05', time: '11:30', pax: 2, qty: 1 });
assert.equal(o.start, '11:00');
assert.equal(S23.get().orders.length, 1);
S23.set({ soldOut: ['brownie'] });
assert.deepEqual(S23.get().soldOut, ['brownie']);
mem['s23-state'] = JSON.stringify({ ...JSON.parse(mem['s23-state']), soldOutDay: '2026-01-01' });
assert.deepEqual(S23.get().soldOut, []); // yesterday's marks are gone
mem['s23-state'] = '{bad';
assert.equal(S23.get().pancakeWait, 30);
assert.equal(new Set(MENU.map((m) => m.id)).size, MENU.length);
console.log('ok');
