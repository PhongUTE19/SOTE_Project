import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const source = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

describe('similar transaction warning dismissal', () => {
  it('keeps Add Transaction open when the warning is dismissed', () => {
    const page = source('client/src/features/transaction/TransactionPage.jsx');
    const entry = source('client/src/features/transaction/ManualEntry.jsx');

    assert.match(page, /const saved = await onAddTransactionConfirm\(transaction\);/);
    assert.match(page, /if \(saved === false\) return false;/);
    assert.match(entry, /if \(saved !== false && onClose\) onClose\(\);/);
  });
});
