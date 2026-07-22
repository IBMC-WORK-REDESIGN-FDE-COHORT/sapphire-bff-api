import gql from 'graphql-tag';

/**
 * GraphQL SDL extension for body temperature metrics.
 * TEST123PUB-28 — extends HealthMetrics, Query, and Mutation.
 *
 * Merge this into the main typeDefs via makeExecutableSchema or
 * Apollo Server's typeDefs array.
 */
export const bodyTemperatureTypeDefs = gql`
  enum TemperatureUnit {
    CELSIUS
    FAHRENHEIT
  }

  enum TemperatureMeasurementMethod {
    ORAL
    AXILLARY
    TYMPANIC
    TEMPORAL
    RECTAL
  }

  enum AggregationGranularity {
    DAILY
    WEEKLY
    MONTHLY
  }

  type BodyTemperatureReading {
    id: ID!
    userId: ID!
    deviceId: String!
    value: Float!
    unit: TemperatureUnit!
    timestamp: String!
    measurementMethod: TemperatureMeasurementMethod
    ingestionSource: String!
  }

  type BodyTemperatureAggregate {
    periodStart: String!
    periodEnd: String!
    granularity: AggregationGranularity!
    minValue: Float!
    maxValue: Float!
    avgValue: Float!
    unit: TemperatureUnit!
    readingCount: Int!
  }

  type BodyTemperatureReadingEdge {
    node: BodyTemperatureReading!
    cursor: String!
  }

  type BodyTemperatureReadingConnection {
    edges: [BodyTemperatureReadingEdge!]!
    pageInfo: PageInfo!
    totalCount: Int!
  }

  """
  Extends the existing HealthMetrics type — additive, non-breaking.
  """
  extend type HealthMetrics {
    bodyTemperature: BodyTemperatureReadingConnection
  }

  extend type Query {
    """
    Paginated raw temperature readings for the authenticated user.
    Filtered by optional date range and device source.
    Requires TEMPERATURE_READ audit log entry on access.
    """
    temperatureReadings(
      userId: ID!
      fromDate: String
      toDate: String
      deviceId: String
      first: Int
      after: String
    ): BodyTemperatureReadingConnection!

    """
    Pre-computed aggregates for the authenticated user.
    """
    temperatureAggregates(
      userId: ID!
      granularity: AggregationGranularity!
      fromDate: String!
      toDate: String!
      deviceId: String
    ): [BodyTemperatureAggregate!]!
  }


  extend type Query {
    """
    Health analytics export: body_temperature readings for a date range.
    Passes through from wellness-summary service. Returns empty list when no data.
    """
    temperatureExport(
      userId: ID!
      fromDate: String!
      toDate: String!
    ): [BodyTemperatureReading!]!
  }
  extend type Mutation {
    """
    Soft-deletes a temperature reading owned by the authenticated user.
    Creates a TEMPERATURE_DELETE audit log entry.
    """
    deleteTemperatureReading(readingId: ID!): Boolean!
  }
`;

// Made with Bob


