import { NextResponse } from 'next/server';
import {
  getMessagesByRoom,
  saveMessage,
  getTypingUsers,
  pushInboxEvent,
  getRandomRoomForUser,
  isBlockedBetween,
  getOnlineState,
  findUserByUsername,
  getRoomThreadMeta,
  getRoomPillVoteMeta,
  getAiChannelByRoomId,
} from '@/lib/db';
import {
  getSessionFromRequest,
  isDmParticipant,
  getDmOtherParticipant,
} from '@/lib/auth';
import { checkContentSafety } from '@/lib/moderation';
import { getRateLimitKey, rateLimit } from '@/lib/rateLimit';
import { isBanned } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };

async function verifyRoomAccess(roomId, session) {
  const r = String(roomId || '');
  if (!r || !session?.active) return false;
  if (r.startsWith('chatroom:')) return true;
  if (r.includes('__dm__')) return isDmParticipant(r, session);
  if (r.startsWith('random_')) {
    const activeRandomRoom = await getRandomRoomForUser(session.active.id);
    return activeRandomRoom === r;
  }
  return false;
}

export async function GET(request) {
  try {
    const session = getSessionFromRequest(request);
    if (!session.active) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
    }

    const { searchParams } = new URL(request.url);
    const roomId = searchParams.get('roomId');
    if (!roomId) {
      return NextResponse.json({ messages: [], typingUsers: [] }, { headers: NO_STORE });
    }

    const allowed = await verifyRoomAccess(roomId, session);
    if (!allowed) {
      return NextResponse.json({ error: 'Forbidden room access' }, { status: 403, headers: NO_STORE });
    }

    const isChatroom = String(roomId).startsWith('chatroom:');
    const [rawMessages, typingUsers, threadMeta, pillMeta] = await Promise.all([
      getMessagesByRoom(roomId, 150),
      getTypingUsers(roomId, session.active.id),
      isChatroom ? getRoomThreadMeta(roomId) : Promise.resolve({}),
      isChatroom ? getRoomPillVoteMeta(roomId) : Promise.resolve({}),
    ]);
    const messages = isChatroom
      ? rawMessages.map((m) => {
          const meta = threadMeta[m.id];
          const votes = pillMeta[m.id];
          return {
            ...m,
            ...(meta
              ? { threadCount: meta.count || 0, threadAvatars: meta.recentAvatars || [] }
              : {}),
            ...(votes ? { pillVotes: votes } : {}),
          };
        })
      : rawMessages;
    return NextResponse.json({ messages, typingUsers }, { headers: NO_STORE });
  } catch (err) {
    console.error('[api/messages GET]', err);
    return NextResponse.json({ error: 'Failed to load messages' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = getSessionFromRequest(request);
    if (!session.active) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (await isBanned(session.active.id)) {
      return NextResponse.json({ error: 'Your account has been banned.' }, { status: 403 });
    }

    // Rate limit: max 30 messages per minute per IP + session (Gap 2).
    const msgLimit = await rateLimit(getRateLimitKey(request, session.active.id), {
      max: 30,
      windowMs: 60000,
    });
    if (!msgLimit.allowed) {
      return NextResponse.json(
        { error: 'You are sending messages too fast. Please slow down and try again later.' },
        { status: 429 }
      );
    }

    const { roomId, recipientId, content, senderAvatar } = await request.json();
    if (!roomId) {
      return NextResponse.json({ error: 'roomId is required' }, { status: 400 });
    }

    const allowed = await verifyRoomAccess(roomId, session);
    if (!allowed) {
      return NextResponse.json({ error: 'Forbidden room access' }, { status: 403 });
    }

    // Broadcast-only AI channels: users discuss inside each post's Discuss thread instead
    if (String(roomId).startsWith('chatroom:')) {
      const bareRoomId = String(roomId).slice('chatroom:'.length);
      const aiChannel = await getAiChannelByRoomId(bareRoomId);
      if (aiChannel) {
        return NextResponse.json(
          { error: 'This is a broadcast channel. Tap "Discuss" on any post to leave a comment.' },
          { status: 403 }
        );
      }
    }

    const safety = checkContentSafety(content, { maxLength: 1000 });
    if (!safety.ok) {
      return NextResponse.json({ error: safety.reason }, { status: 400 });
    }

    const trimmed = String(content || '').trim();
    const senderId = session.active.id;
    const senderName = session.active.name;

    // For private DMs, verify neither party has blocked the other
    let resolvedRecipientId = null;
    if (String(roomId).includes('__dm__')) {
      resolvedRecipientId = getDmOtherParticipant(roomId, senderId) || (recipientId ? String(recipientId) : null);
      if (resolvedRecipientId && (await isBlockedBetween(senderId, resolvedRecipientId))) {
        return NextResponse.json(
          { error: 'Unable to send message — one of you has blocked the other.' },
          { status: 403 }
        );
      }
    }

    const message = await saveMessage({
      id: uuidv4(),
      room_id: String(roomId),
      sender: String(senderName).slice(0, 32),
      sender_id: String(senderId),
      sender_avatar: senderAvatar ? String(senderAvatar).slice(0, 24) : null,
      content: trimmed,
    });

    // If this is a direct message, push into recipient's inbox for real-time notifications
    if (resolvedRecipientId && resolvedRecipientId !== senderId) {
      await pushInboxEvent(resolvedRecipientId, {
        id: message.id,
        roomId: message.roomId,
        type: 'dm',
        senderId: message.senderId,
        sender: message.sender,
        senderAvatar: message.senderAvatar,
        title: `New message from ${message.sender}`,
        content: message.content,
        href: `/browse?chatWith=${encodeURIComponent(message.senderId)}`,
        timestamp: message.timestamp,
      });
    } else if (!resolvedRecipientId && roomId.startsWith('chatroom:')) {
      // Group room message — check for @mentions (e.g. @Dave or @Anon-1234)
      const cleanRoomName = roomId.replace(/^chatroom:/, '');
      const mentionMatches = trimmed.match(/@([a-zA-Z0-9_-]+)/g);
      if (mentionMatches && mentionMatches.length > 0) {
        const uniqueHandles = [...new Set(mentionMatches.map((m) => m.slice(1).toLowerCase()))];
        try {
          const onlineState = await getOnlineState();
          const activeUsers = Array.isArray(onlineState?.users) ? onlineState.users : [];

          for (const handle of uniqueHandles) {
            // Find user in active presence or registered users database
            let targetUser = activeUsers.find((u) => u.name && u.name.toLowerCase() === handle);
            if (!targetUser) {
              targetUser = await findUserByUsername(handle);
            }

            if (targetUser && targetUser.id && targetUser.id !== senderId) {
              const blocked = await isBlockedBetween(senderId, targetUser.id);
              if (!blocked) {
                await pushInboxEvent(targetUser.id, {
                  id: `mention_${message.id}_${targetUser.id}`,
                  roomId: message.roomId,
                  type: 'mention',
                  senderId: message.senderId,
                  sender: message.sender,
                  senderAvatar: message.senderAvatar,
                  title: `${message.sender} mentioned you in #${cleanRoomName}`,
                  content: message.content,
                  href: `/rooms?room=${encodeURIComponent(cleanRoomName)}`,
                  timestamp: message.timestamp,
                });
              }
            }
          }
        } catch (err) {
          console.error('[messages @mention notification]', err);
        }
      }
    }

    return NextResponse.json({ message }, { status: 201 });
  } catch (err) {
    console.error('[api/messages POST]', err);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}
