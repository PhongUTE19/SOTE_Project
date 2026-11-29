import { apiRequest } from '../services/apiClient.js';
import { toQueryString } from '../utils/collectionUtils.js';

/** Read-only transaction lookup shared by ledger review and duplicate checks. */
export function listTransactions(query = {}) {
  return apiRequest(`/api/transaction${toQueryString(query)}`);
}
