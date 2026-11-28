'use client';

import { v4 as uuidv4 } from 'uuid';
import { getDefaultAvatarForId, isValidAvatarId } from '@/lib/avatars';
import { generateRandomPersona } from '@/lib/personaGenerator';

export function getIdentity() {
  if (typeof window === 'undefined') {
    return { id: '', name: 'Anon', isAnon: true, avatar: 'cloud' };
  }

  let anonId = localStorage.getItem('ct_anon_id');
  if (!anonId) {
    anonId = `anon_${uuidv4()}`;
    localStorage.setItem('ct_anon_id', anonId);
  }

  let anonName = localStorage.getItem('ct_anon_name');
  let savedAvatar = localStorage.getItem('ct_avatar');

  // If no anon name exists or legacy default, generate a vibrant mixed persona (e.g. NeonFox-42)
  if (!anonName) {
    const persona = generateRandomPersona();
    anonName = persona.name;
    localStorage.setItem('ct_anon_name', anonName);
    if (!savedAvatar) {
      savedAvatar = persona.avatar;
      localStorage.setItem('ct_avatar', savedAvatar);
    }
  }

  try {
    document.cookie = `ct_anon_id=${encodeURIComponent(anonId)}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {}

  const userStr = localStorage.getItem('ct_user');
  if (userStr) {
    try {
      const user = JSON.parse(userStr);
      if (user && user.id && user.username) {
        const avatar = isValidAvatarId(user.avatar)
          ? user.avatar
          : isValidAvatarId(savedAvatar)
            ? savedAvatar
            : getDefaultAvatarForId(user.id);
        return { id: user.id, name: user.username, isAnon: false, avatar };
      }
    } catch {}
  }

  const avatar = isValidAvatarId(savedAvatar) ? savedAvatar : getDefaultAvatarForId(anonId);
  return { id: anonId, name: anonName, isAnon: true, avatar };
}

/**
 * Rerolls a brand new anonymous persona (Random mixed handle + Random DP)
 */
export function rerollAnonPersona() {
  if (typeof window === 'undefined') return null;

  const persona = generateRandomPersona();
  localStorage.setItem('ct_anon_name', persona.name);
  localStorage.setItem('ct_avatar', persona.avatar);

  // Sync to cookie so server-side session endpoints receive the new name
  try {
    document.cookie = `ct_anon_name=${encodeURIComponent(persona.name)}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {}

  // Dispatch auth_change event so all UI components, avatars, and presence update immediately
  window.dispatchEvent(new Event('auth_change'));
  window.dispatchEvent(new CustomEvent('identity_change', { detail: persona }));

  // Notify server of new anonymous persona
  fetch('/api/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      preferredAnonId: localStorage.getItem('ct_anon_id'),
      preferredAnonName: persona.name,
    }),
  }).catch(() => {});

  return persona;
}

export function setSavedAvatar(avatarId) {
  if (typeof window === 'undefined' || !isValidAvatarId(avatarId)) return;
  localStorage.setItem('ct_avatar', avatarId);

  const userStr = localStorage.getItem('ct_user');
  if (userStr) {
    try {
      const user = JSON.parse(userStr);
      if (user && user.id) {
        user.avatar = avatarId;
        localStorage.setItem('ct_user', JSON.stringify(user));
      }
    } catch {}
  }

  window.dispatchEvent(new Event('auth_change'));
}

export function getDmRoomId(idA, idB) {
  return [String(idA), String(idB)].sort().join('__dm__');
}
