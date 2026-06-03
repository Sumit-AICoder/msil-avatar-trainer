// Avatar adapter facade. Selects an implementation based on
// VITE_AVATAR_PROVIDER and exposes a uniform interface to the UI.
//
//   interface AvatarClient {
//     connect(presenterId, voice): Promise<{ stream?: MediaStream }>;
//     speak(text): Promise<void>;       // resolves when speech ends
//     interrupt(): void;
//     disconnect(): void;
//     onCaption?: (cb) => void;          // optional caption stream
//   }

import { createDidClient } from './didClient.js';
import { createHeygenClient } from './heygenClient.js';
import { createTavusClient } from './tavusClient.js';
import { createElevenLabsClient } from './elevenLabsClient.js';
import { createMockClient } from './mockClient.js';

export function createAvatarClient() {
  const provider = (import.meta.env.VITE_AVATAR_PROVIDER || 'mock').toLowerCase();
  const hasDidKey = !!import.meta.env.VITE_DID_API_KEY;
  const hasElevenKey = !!import.meta.env.VITE_ELEVENLABS_API_KEY;
  switch (provider) {
    case 'did':
      return hasDidKey ? createDidClient() : createMockClient('did (no key)');
    case 'heygen':
      return createHeygenClient();
    case 'tavus':
      return createTavusClient();
    case 'elevenlabs':
    case '11labs':
      return hasElevenKey ? createElevenLabsClient() : createMockClient('elevenlabs (no key)');
    case 'mock':
    default:
      return createMockClient(provider);
  }
}
