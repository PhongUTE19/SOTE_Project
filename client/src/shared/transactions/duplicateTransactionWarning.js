import { useCallback } from 'react';

export const DUPLICATE_MERCHANT_SIMILARITY_THRESHOLD = 0.85;
export const DUPLICATE_TRANSACTION_WINDOW_DAYS = 30;

function toComparableAmount(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
}

function toUtcDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

function levenshteinDistance(left, right) {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex];
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      current[rightIndex] = Math.min(
        current[rightIndex - 1] + 1,
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1)
      );
    }
    previous.splice(0, previous.length, ...current);
  }

  return previous[right.length];
}

/** Removes formatting differences such as Vietnamese accents, punctuation, and casing. */
export function normalizeMerchantForComparison(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('vi-VN')
    .replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Returns a 0–1 name similarity score after merchant-name normalization. */
export function merchantSimilarity(leftValue, rightValue) {
  const left = normalizeMerchantForComparison(leftValue);
  const right = normalizeMerchantForComparison(rightValue);
  if (!left || !right) return 0;
  if (left === right || left.includes(right) || right.includes(left)) return 1;

  const longestLength = Math.max(left.length, right.length);
  return 1 - levenshteinDistance(left, right) / longestLength;
}

export function duplicateTransactionQuery(transaction) {
  const date = toUtcDate(transaction?.date);
  const amount = toComparableAmount(transaction?.amount);
  if (!date || amount === null || !transaction?.type) return null;

  const from = new Date(date);
  const to = new Date(date);
  from.setUTCDate(from.getUTCDate() - DUPLICATE_TRANSACTION_WINDOW_DAYS);
  to.setUTCDate(to.getUTCDate() + DUPLICATE_TRANSACTION_WINDOW_DAYS);

  return {
    type: transaction.type,
    minAmount: amount,
    maxAmount: amount,
    from: formatIsoDate(from),
    to: formatIsoDate(to),
    page: 1,
    pageSize: 50,
    sortBy: 'date',
    sortOrder: 'desc',
  };
}

export function findSimilarTransactions(transaction, candidates = [], { excludeTransactionId } = {}) {
  const amount = toComparableAmount(transaction?.amount);
  if (amount === null || !transaction?.merchant) return [];

  return candidates
    .filter((candidate) => candidate?.id !== excludeTransactionId)
    .filter((candidate) => candidate?.type === transaction.type)
    .filter((candidate) => toComparableAmount(candidate.amount) === amount)
    .map((candidate) => ({
      transaction: candidate,
      similarity: merchantSimilarity(transaction.merchant, candidate.merchant),
    }))
    .filter(({ similarity }) => similarity >= DUPLICATE_MERCHANT_SIMILARITY_THRESHOLD)
    .sort((left, right) => right.similarity - left.similarity || String(right.transaction.date).localeCompare(String(left.transaction.date)));
}

export async function findPossibleDuplicateTransactions(transaction, listTransactions, options = {}) {
  const query = duplicateTransactionQuery(transaction);
  if (!query || typeof listTransactions !== 'function') return [];

  const result = await listTransactions(query);
  return findSimilarTransactions(transaction, result?.transactions || result?.rows || [], options);
}

export function duplicateWarningMessage(matches) {
  const details = matches.slice(0, 3).map(({ transaction, similarity }) => {
    const percentage = Math.round(similarity * 100);
    return `${transaction.merchant} — ${transaction.amount.toLocaleString('en-US')} VND on ${transaction.date} (${percentage}% similar)`;
  });
  const remainder = matches.length > details.length ? `\nAnd ${matches.length - details.length} more similar transaction(s).` : '';
  return `A similar transaction already exists. Check it before saving this one:\n${details.join('\n')}${remainder}\n\nChoose “Save anyway” only if this is a separate purchase.`;
}

/**
 * Checks the user's own confirmed ledger before a new confirmation. A match never
 * blocks a save: only the user can choose whether to continue.
 */
export function useDuplicateTransactionWarning({ confirm, listTransactions }) {
  return useCallback(async (transaction, options = {}) => {
    const matches = await findPossibleDuplicateTransactions(transaction, listTransactions, options);
    if (matches.length === 0) return true;

    return confirm({
      title: 'Similar transaction found',
      message: duplicateWarningMessage(matches),
      confirmText: 'Save anyway',
      cancelText: 'Review transaction',
      variant: 'warning',
    });
  }, [confirm, listTransactions]);
}
