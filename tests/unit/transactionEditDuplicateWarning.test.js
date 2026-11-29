import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

describe('transaction edit duplicate warning', () => {
  it('checks edits and excludes the transaction currently being edited', () => {
    const source = fs.readFileSync(path.join(root, 'client/src/features/transaction/TransactionPage.jsx'), 'utf8');

    assert.match(source, /const shouldSave = await confirmNoDuplicate\(transaction, \{/);
    assert.match(source, /excludeTransactionId: editingTransaction\.id/);
    assert.match(source, /if \(!shouldSave\) return false;/);
  });
});
