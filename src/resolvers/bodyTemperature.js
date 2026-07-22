/**
 * Resolvers for body temperature GraphQL types.
 * T025 — temperatureReadings query
 * T026 — deleteTemperatureReading mutation
 * T034 — temperatureAggregates query (Phase 4 stub included here)
 * TEST123PUB-28
 */

const EMBEDDING_SERVICE_URL = process.env.EMBEDDING_SERVICE_URL || 'http://localhost:8093';

/**
 * Build a cursor-paginated BodyTemperatureReadingConnection from a flat list.
 */
function toConnection(readings, first, after) {
  const startIdx = after ? readings.findIndex((r) => Buffer.from(r.id).toString('base64') === after) + 1 : 0;
  const slice = first ? readings.slice(startIdx, startIdx + first) : readings.slice(startIdx);
  const edges = slice.map((node) => ({
    node,
    cursor: Buffer.from(String(node.id)).toString('base64'),
  }));
  return {
    edges,
    totalCount: readings.length,
    pageInfo: {
      hasNextPage: startIdx + slice.length < readings.length,
      hasPreviousPage: startIdx > 0,
      startCursor: edges[0]?.cursor || null,
      endCursor: edges[edges.length - 1]?.cursor || null,
    },
  };
}

export const bodyTemperatureResolvers = {
  Query: {
    /**
     * T025 — temperatureReadings
     * Validates JWT claims -> calls DataLoader -> returns BodyTemperatureReadingConnection
     * Apollo cache policy: cache-and-network (set at client; TTL >= 30 s)
     */
    
    /**
     * T040 — temperatureExport
     * Passes through body_temperature export section from wellness-summary service.
     * Validates JWT; no DataLoader needed (single bulk export call).
     */
    temperatureExport: async (_, { userId, fromDate, toDate }, { user }) => {
      if (!user) throw Object.assign(new Error('Unauthorized'), { extensions: { code: 'UNAUTHENTICATED' } });

      const token = user._token;
      const WELLNESS_SUMMARY_URL = process.env.WELLNESS_SUMMARY_URL || 'http://localhost:8094';
      const params = new URLSearchParams({ user_id: userId, from_date: fromDate, to_date: toDate });
      const res = await fetch(
        `${WELLNESS_SUMMARY_URL}/v1/temperature/export?${params}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) {
        console.error(`[temperatureExport] upstream ${res.status} userId=${userId}`);
        return [];
      }
      return res.json();
    },
temperatureReadings: async (
      _,
      { userId, fromDate, toDate, deviceId, first, after },
      { user, loaders }
    ) => {
      if (!user) throw Object.assign(new Error('Unauthorized'), { extensions: { code: 'UNAUTHENTICATED' } });

      const token = user._token;
      const readings = await loaders.temperatureReading.load({
        userId,
        fromDate,
        toDate,
        deviceId,
        token,
      });

      return toConnection(readings, first, after);
    },

    /**
     * T034 — temperatureAggregates
     * Validates JWT -> calls DataLoader -> returns [BodyTemperatureAggregate!]!
     * Returns empty array (not error) for no-data case.
     */
    temperatureAggregates: async (
      _,
      { userId, granularity, fromDate, toDate, deviceId },
      { user, loaders }
    ) => {
      if (!user) throw Object.assign(new Error('Unauthorized'), { extensions: { code: 'UNAUTHENTICATED' } });

      const token = user._token;
      return loaders.temperatureAggregate.load({
        userId,
        granularity,
        fromDate,
        toDate,
        deviceId,
        token,
      });
    },
  },

  Mutation: {
    /**
     * T026 — deleteTemperatureReading
     * Validates JWT -> calls embedding-service DELETE -> returns Boolean
     */
    deleteTemperatureReading: async (_, { readingId }, { user }) => {
      if (!user) throw Object.assign(new Error('Unauthorized'), { extensions: { code: 'UNAUTHENTICATED' } });

      const token = user._token;
      const res = await fetch(
        `${EMBEDDING_SERVICE_URL}/api/v1/body-temperatures/${readingId}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.status === 204) return true;
      if (res.status === 404) return false;
      throw new Error(`Upstream delete failed with status ${res.status}`);
    },
  },
};

// Made with Bob

