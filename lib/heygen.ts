const HEYGEN_BASE = "https://api.heygen.com";

function apiKey(): string {
  const k = process.env.HEYGEN_API_KEY;
  if (!k) {
    throw new Error(
      "HEYGEN_API_KEY is not set. For local dev add it to .env.local. For Vercel add it under Project Settings → Environment Variables."
    );
  }
  return k;
}

async function heygenFetch(path: string, init?: RequestInit): Promise<any> {
  const res = await fetch(`${HEYGEN_BASE}${path}`, {
    ...init,
    headers: {
      "x-api-key": apiKey(),
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  let json: any;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const detail = json?.error?.message || json?.message || json?.raw || res.statusText;
    throw new Error(`HeyGen API ${res.status} on ${path}: ${detail}`);
  }
  return json;
}

export type Avatar = {
  avatar_id: string;
  avatar_name: string;
  gender?: string;
  preview_image_url?: string;
  preview_video_url?: string;
  premium?: boolean;
  default_voice_id?: string;
  tags?: string[];
};

export type TalkingPhoto = {
  talking_photo_id: string;
  talking_photo_name: string;
  preview_image_url?: string;
};

export type AvatarListResponse = {
  avatars: Avatar[];
  talking_photos: TalkingPhoto[];
};

export async function listAvatars(): Promise<AvatarListResponse> {
  const json = await heygenFetch("/v2/avatars");
  return {
    avatars: json?.data?.avatars ?? [],
    talking_photos: json?.data?.talking_photos ?? [],
  };
}

export type Voice = {
  voice_id: string;
  name?: string;
  language?: string;
  gender?: string;
  preview_audio?: string;
  support_pause?: boolean;
  emotion_support?: boolean;
};

export async function listVoices(): Promise<{ voices: Voice[] }> {
  const json = await heygenFetch("/v2/voices");
  return { voices: json?.data?.voices ?? [] };
}

let avatarVoiceCache: Map<string, string | null> | null = null;

async function lookupAvatarDefaultVoice(avatar_id: string): Promise<{ found: boolean; default_voice_id: string | null }> {
  if (!avatarVoiceCache) {
    const { avatars } = await listAvatars();
    avatarVoiceCache = new Map();
    for (const a of avatars) {
      avatarVoiceCache.set(a.avatar_id, a.default_voice_id ?? null);
    }
  }
  if (avatarVoiceCache.has(avatar_id)) {
    return { found: true, default_voice_id: avatarVoiceCache.get(avatar_id) ?? null };
  }
  avatarVoiceCache = null;
  const { avatars } = await listAvatars();
  const fresh = avatars.find((a) => a.avatar_id === avatar_id);
  if (!fresh) return { found: false, default_voice_id: null };
  return { found: true, default_voice_id: fresh.default_voice_id ?? null };
}

export async function generateVideo(args: {
  script: string;
  avatar_id: string;
  voice_id?: string;
}): Promise<{ video_id: string }> {
  let voice_id = args.voice_id;
  if (!voice_id) {
    const { found, default_voice_id } = await lookupAvatarDefaultVoice(args.avatar_id);
    if (!found) {
      throw new Error(
        `Avatar "${args.avatar_id}" was not found in your HeyGen account. Call list_avatars (optionally with a search term) to find a valid avatar_id.`
      );
    }
    if (!default_voice_id) {
      throw new Error(
        `Avatar "${args.avatar_id}" has no default voice (this is typical of HeyGen's public-library avatars). Pass a voice_id explicitly. Call list_voices to discover voice_id values.`
      );
    }
    voice_id = default_voice_id;
  }

  const title = args.script.slice(0, 50);

  const body = {
    video_inputs: [
      {
        character: { type: "avatar", avatar_id: args.avatar_id },
        voice: { type: "text", voice_id, input_text: args.script },
        background: { type: "color", value: "#FFFFFF" },
      },
    ],
    dimension: { width: 1920, height: 1080 },
    caption: false,
    title,
  };

  const json = await heygenFetch("/v2/video/generate", {
    method: "POST",
    body: JSON.stringify(body),
  });

  const video_id = json?.data?.video_id;
  if (!video_id) {
    throw new Error(`HeyGen did not return a video_id. Response: ${JSON.stringify(json)}`);
  }
  return { video_id };
}

export type VideoStatus = {
  status: "pending" | "processing" | "completed" | "failed" | string;
  video_url?: string;
  thumbnail_url?: string;
  duration?: number;
  error?: { code?: number; message?: string; detail?: string };
};

export async function getVideoStatus(video_id: string): Promise<VideoStatus> {
  const json = await heygenFetch(
    `/v1/video_status.get?video_id=${encodeURIComponent(video_id)}`
  );
  const d = json?.data ?? {};
  return {
    status: d.status,
    video_url: d.video_url,
    thumbnail_url: d.thumbnail_url,
    duration: d.duration,
    error: d.error,
  };
}
