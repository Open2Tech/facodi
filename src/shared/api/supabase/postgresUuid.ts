import { z } from 'zod';

// PostgreSQL's uuid type stores arbitrary 128-bit values, including existing
// deterministic md5(... )::uuid catalogue IDs without RFC version/variant bits.
// Keep canonical textual shape validation; never use this to authorize a caller.
export const postgresUuidSchema = z.string().regex(
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  'Invalid PostgreSQL UUID',
);
