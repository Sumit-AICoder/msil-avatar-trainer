// HeyGen Streaming API stub. Real implementation would negotiate WebRTC against
// https://api.heygen.com/v1/streaming.new and exchange ICE/SDP similar to D-ID.
import { createMockClient } from './mockClient.js';

export function createHeygenClient() {
  const mock = createMockClient('heygen (stub)');
  return { ...mock, providerLabel: 'heygen (stub)' };
}
