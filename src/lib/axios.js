import axios from 'axios';

/**
 * Pre-configured Axios client instance.
 * Configured for frontend architecture consistency; no external API requests are dispatched
 * in this mock-data UI build.
 */
const apiClient = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

export default apiClient;
