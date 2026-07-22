/**
 * DataLoaders for body temperature data.
 * T024 — TemperatureReadingDataLoader (batches userId keys -> embedding-service)
 * T033 — TemperatureAggregateDataLoader (batches query keys -> charting-api)
 * TEST123PUB-28
 */
import DataLoader from 'dataloader';

const EMBEDDING_SERVICE_URL = process.env.EMBEDDING_SERVICE_URL || 'http://localhost:8093';
const CHARTING_API_URL      = process.env.CHARTING_API_URL      || 'http://localhost:8095';

/**
 * Fetch temperature readings for a batch of userIds from the embedding-service.
 * Validates that a JWT token is present before any upstream call.
 *
 * @param {Array<{userId, fromDate, toDate, deviceId, token}>} keys
 * @returns {Array<Array<BodyTemperatureReading>>}
 */
async function batchLoadReadings(keys) {
  return Promise.all(
    keys.map(async ({ userId, fromDate, toDate, deviceId, token }) => {
      if (!token) throw new Error('JWT token required for temperature readings');

      const params = new URLSearchParams({ from: fromDate || '', to: toDate || '' });
      if (deviceId) params.set('deviceId', deviceId);

      const url = `${EMBEDDING_SERVICE_URL}/api/v1/body-temperatures?${params}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        console.error(`[TemperatureReadingLoader] upstream error ${res.status} for userId=${userId}`);
        return [];
      }
      return res.json();
    })
  );
}

/**
 * Fetch temperature aggregates for a batch of query keys from the charting-api.
 *
 * @param {Array<{userId, granularity, fromDate, toDate, deviceId, token}>} keys
 */
async function batchLoadAggregates(keys) {
  return Promise.all(
    keys.map(async ({ userId, granularity, fromDate, toDate, deviceId, token }) => {
      if (!token) throw new Error('JWT token required for temperature aggregates');

      const params = new URLSearchParams({
        userId,
        granularity,
        fromDate,
        toDate,
      });
      if (deviceId) params.set('deviceId', deviceId);

      const url = `${CHARTING_API_URL}/api/v1/charts/body-temperature?${params}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        console.error(`[TemperatureAggregateLoader] upstream ${res.status} for userId=${userId}`);
        return [];
      }
      const body = await res.json();
      return body.data || [];
    })
  );
}

export function createTemperatureReadingLoader() {
  return new DataLoader(batchLoadReadings, { cacheKeyFn: (k) => JSON.stringify(k) });
}

export function createTemperatureAggregateLoader() {
  return new DataLoader(batchLoadAggregates, { cacheKeyFn: (k) => JSON.stringify(k) });
}

// Made with Bob
