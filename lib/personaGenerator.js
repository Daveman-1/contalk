import { AVATAR_IDS } from '@/lib/avatars';

// Curated adjectives spanning friendly, cyber, stealth, and playful vibes
const ADJECTIVES = [
  'Neon', 'Cosmic', 'Shadow', 'Electric', 'Velvet', 'Silent', 'Sneaky', 'Golden',
  'Solar', 'Lunar', 'Mystic', 'Vapor', 'Astral', 'Rapid', 'Calm', 'Brave',
  'Wild', 'Frost', 'Hyper', 'Swift', 'Chill', 'Echo', 'Stealth', 'Noble',
  'Quantum', 'Sleek', 'Crimson', 'Azure', 'Amber', 'Zen', 'Turbo', 'Pixel',
  'Ghostly', 'Daring', 'Spicy', 'Fierce', 'Sunny', 'Midnight', 'Lucky', 'Clover',
];

// Curated nouns combining animals, cyber entities, and nature elements
const NOUNS = [
  'Panda', 'Fox', 'Otter', 'Owl', 'Koala', 'Hawk', 'Falcon', 'Wolf',
  'Tiger', 'Lynx', 'Raven', 'Dolphin', 'Badger', 'Gecko', 'Penguin', 'Bear',
  'Cipher', 'Ghost', 'Phantom', 'Glitch', 'Pulse', 'Drifter', 'Nomad', 'Spark',
  'Blaze', 'Comet', 'Vortex', 'Rider', 'Specter', 'Byte', 'Matrix', 'Nexus',
  'Shadow', 'Beacon', 'Echo', 'Quark', 'Zenith', 'Nova', 'Titan', 'Pilot',
];

/**
 * Generates a random mixed anonymous persona:
 * E.g. "NeonFox-42", "CosmicPanda-7X", "ShadowCipher-19", "SilentOwl-88"
 */
export function generateRandomPersona() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  // 2-character hex or 2-digit number suffix to keep handles compact & unique
  const suffix = Math.floor(Math.random() * 90 + 10);
  const name = `${adj}${noun}-${suffix}`;
  
  // Pick a matching or random vector avatar DP
  const avatar = AVATAR_IDS[Math.floor(Math.random() * AVATAR_IDS.length)];

  return { name, avatar };
}

/**
 * Checks if a string is a valid anonymous persona name
 */
export function isValidAnonName(name) {
  if (!name || typeof name !== 'string') return false;
  // Accepts either legacy Anon-XXXX or new Mixed personas (e.g. NeonFox-42)
  return /^[A-Za-z0-9_-]{3,24}$/.test(name.trim());
}
