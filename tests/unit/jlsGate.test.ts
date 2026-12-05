import { describe, expect, it } from 'vitest';
import { verifyJlsTicket } from '../../src/app/jlsGate';
import { signJlsTicket } from '../jlsTicket';

describe('JLS launch ticket', () => {
  it('accepts a ticket signed by JLS', async () => {
    expect(await verifyJlsTicket(await signJlsTicket({ uid: 'student-1' }))).toMatchObject({ uid: 'student-1' });
  });

  it('rejects missing and malformed tickets', async () => {
    const ticket = await signJlsTicket();
    for (const bad of [null, '', 'abc', 'a.b', '!!.??', `${ticket}.x`, ticket.split('.')[0]!]) {
      expect(await verifyJlsTicket(bad)).toBeNull();
    }
  });

  it('rejects a changed payload and another signing key', async () => {
    const [, signature] = (await signJlsTicket()).split('.');
    const [otherPayload] = (await signJlsTicket({ uid: 'someone-else' })).split('.');
    expect(await verifyJlsTicket(`${otherPayload}.${signature}`)).toBeNull();
    expect(await verifyJlsTicket(await signJlsTicket({}, 'another-key'))).toBeNull();
  });

  it('rejects tickets for another game, without a user, without an expiry, or expired', async () => {
    const now = Math.floor(Date.now() / 1000);
    for (const bad of [{ aud: 'kana-dungeon' }, { uid: '' }, { exp: undefined }, { exp: now - 120 }]) {
      expect(await verifyJlsTicket(await signJlsTicket(bad))).toBeNull();
    }
  });
});
