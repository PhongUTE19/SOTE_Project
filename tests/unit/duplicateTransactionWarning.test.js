import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DUPLICATE_MERCHANT_SIMILARITY_THRESHOLD,
  duplicateTransactionQuery,
  findSimilarTransactions,
  merchantSimilarity,
  normalizeMerchantForComparison,
} from '../../client/src/shared/transactions/duplicateTransactionWarning.js';

describe('duplicate transaction warning', () => {
  it('normalizes Vietnamese accents, punctuation, and casing before comparison', () => {
    assert.equal(normalizeMerchantForComparison('  BÁCH-HÓA_XANH Đà Nẵng! '), 'bach hoa xanh da nang');
    assert.equal(merchantSimilarity('Bách Hóa Xanh', 'bach hoa xanh'), 1);
  });

  it('flags only same-amount transactions whose merchant similarity reaches 85%', () => {
    const draft = { type: 'expense', amount: 125000, merchant: 'WinMart Nguyễn Trãi', date: '2026-11-29' };
    const matches = findSimilarTransactions(draft, [
      { id: 'match', type: 'expense', amount: 125000, merchant: 'winmart nguyen trai', date: '2026-11-22' },
      { id: 'different-amount', type: 'expense', amount: 125001, merchant: 'WinMart Nguyễn Trãi', date: '2026-11-22' },
      { id: 'different-name', type: 'expense', amount: 125000, merchant: 'Co.opmart', date: '2026-11-22' },
    ]);

    assert.equal(matches.length, 1);
    assert.equal(matches[0].transaction.id, 'match');
    assert.ok(matches[0].similarity >= DUPLICATE_MERCHANT_SIMILARITY_THRESHOLD);
  });

  it('excludes the transaction being edited but still finds another similar transaction', () => {
    const edited = { id: 'edited', type: 'expense', amount: 125000, merchant: 'WinMart Nguyễn Trãi', date: '2026-11-29' };
    const matches = findSimilarTransactions(edited, [
      edited,
      { id: 'other', type: 'expense', amount: 125000, merchant: 'Winmart Nguyen Trai', date: '2026-11-22' },
    ], { excludeTransactionId: edited.id });

    assert.deepEqual(matches.map(({ transaction }) => transaction.id), ['other']);
  });

  it('queries matching types and amounts in a 30-day window around the transaction date', () => {
    assert.deepEqual(duplicateTransactionQuery({ type: 'expense', amount: 50000, date: '2026-11-29' }), {
      type: 'expense',
      minAmount: 50000,
      maxAmount: 50000,
      from: '2026-10-30',
      to: '2026-12-29',
      page: 1,
      pageSize: 50,
      sortBy: 'date',
      sortOrder: 'desc',
    });
  });
});
