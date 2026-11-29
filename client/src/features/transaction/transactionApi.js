import { apiRequest, apiJsonRequest } from '../../shared/services/apiClient.js';
import { listTransactions } from '../../shared/transactions/transactionSearchApi.js';

/**
 * Service client for /api/transaction endpoints.
 */
export const transactionApi = {
  // Exclude empty queries because backend enum only accepts valid filter values.
  list: listTransactions,
  get: (id) =>
    apiRequest(`/api/transaction/${id}`),
  create: (data) =>
    apiJsonRequest('/api/transaction', 'POST', data),
  update: (id, data) =>
    apiJsonRequest(`/api/transaction/${id}`, 'PUT', data),
  remove: (id) =>
    apiJsonRequest(`/api/transaction/${id}`, 'DELETE'),
};
