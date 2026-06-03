// Tavus stub. Real implementation would create a conversation via
// https://tavusapi.com/v2/conversations and join the returned Daily.co room.
import { createMockClient } from './mockClient.js';

export function createTavusClient() {
  const mock = createMockClient('tavus (stub)');
  return { ...mock, providerLabel: 'tavus (stub)' };
}
