import { v4 as uuidv4 } from 'uuid';
import {
  getAiChannelByRoomId,
  saveMessage,
  createPost,
  recordAiChannelPost,
  acquireAiChannelLock,
  releaseAiChannelLock,
} from '@/lib/db';
import { generateChannelContent, isGeminiConfigured } from '@/lib/gemini';

/**
 * Generates and publishes a post for an AI channel.
 * - `force: true` (Admin "Generate & Post Now"): runs immediately regardless of interval/enabled state.
 * - `force: false` (Automatic tick): only runs if channel is enabled and interval has elapsed (or never posted yet).
 */
export async function runAiChannelPost(roomId, { force = false, topicHint = '' } = {}) {
  if (!isGeminiConfigured()) {
    return { skipped: true, reason: 'GEMINI_API_KEY not configured' };
  }

  const channel = await getAiChannelByRoomId(roomId);
  if (!channel) {
    return { skipped: true, reason: 'AI channel not found' };
  }

  if (!force) {
    if (!channel.enabled) {
      return { skipped: true, reason: 'Channel AI is paused' };
    }
    const intervalMs = Math.max(0, Number(channel.intervalMinutes) || 0) * 60 * 1000;
    const lastMs = channel.lastPostedAt ? new Date(channel.lastPostedAt).getTime() : 0;

    if (intervalMs === 0 && lastMs > 0) {
      return { skipped: true, reason: 'Manual-only schedule' };
    }
    if (lastMs > 0 && Date.now() - lastMs < intervalMs) {
      return { skipped: true, reason: 'Not due yet' };
    }
  }

  const locked = await acquireAiChannelLock(roomId, 35);
  if (!locked) {
    return { skipped: true, reason: 'Generation already in progress' };
  }

  try {
    const generated = await generateChannelContent(channel, { topicHint });

    const botId = `ai_bot_${channel.roomId}`;
    const botName = channel.botName || 'ConTalk AI';
    const botAvatar = channel.botAvatar || 'robot';

    const message = await saveMessage({
      id: uuidv4(),
      room_id: `chatroom:${channel.roomId}`,
      sender: botName,
      sender_id: botId,
      sender_avatar: botAvatar,
      content: generated.messageContent,
    });

    let feedPost = null;
    if (channel.crossPostToFeed && generated.feedContent) {
      feedPost = await createPost({
        id: uuidv4(),
        author_id: botId,
        author_name: botName,
        author_avatar: botAvatar,
        is_anon: false,
        content: generated.feedContent,
      });
    }

    const updatedChannel = await recordAiChannelPost(channel.roomId, {
      title: generated.title,
      postedAt: new Date().toISOString(),
    });

    return {
      skipped: false,
      model: generated.model,
      title: generated.title,
      message,
      feedPost,
      channel: updatedChannel,
    };
  } finally {
    await releaseAiChannelLock(roomId);
  }
}
