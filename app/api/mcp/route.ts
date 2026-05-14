import { z } from "zod";
import { createMcpHandler } from "mcp-handler";
import { listAvatars, listVoices, generateVideo, getVideoStatus } from "@/lib/heygen";

const handler = createMcpHandler(
  (server) => {
    server.tool(
      "list_avatars",
      "List avatars and talking photos available in the connected HeyGen account. The library is large (often 1000+ entries), so results are capped at 50 per category. Pass `search` to narrow by name (case-insensitive substring across avatars and talking photos). Response includes `total_matching` so callers know whether to refine. Call this before generate_video to pick an avatar_id.",
      {
        search: z
          .string()
          .optional()
          .describe(
            "Optional case-insensitive substring matched against avatar_name and talking_photo_name. Omit to see the first 50 entries from each category."
          ),
      },
      async ({ search }) => {
        const data = await listAvatars();
        const needle = (search ?? "").toLowerCase().trim();

        const matchAvatars = data.avatars.filter(
          (a) => !needle || (a.avatar_name ?? "").toLowerCase().includes(needle)
        );
        const matchPhotos = data.talking_photos.filter(
          (p) => !needle || (p.talking_photo_name ?? "").toLowerCase().includes(needle)
        );

        const LIMIT = 50;
        const slim = {
          search: needle || null,
          total_matching: {
            avatars: matchAvatars.length,
            talking_photos: matchPhotos.length,
          },
          truncated:
            matchAvatars.length > LIMIT || matchPhotos.length > LIMIT,
          avatars: matchAvatars.slice(0, LIMIT).map((a) => ({
            avatar_id: a.avatar_id,
            avatar_name: a.avatar_name,
            gender: a.gender,
            preview_image_url: a.preview_image_url,
            default_voice_id: a.default_voice_id,
          })),
          talking_photos: matchPhotos.slice(0, LIMIT).map((p) => ({
            talking_photo_id: p.talking_photo_id,
            talking_photo_name: p.talking_photo_name,
            preview_image_url: p.preview_image_url,
          })),
        };
        return {
          content: [{ type: "text", text: JSON.stringify(slim, null, 2) }],
        };
      }
    );

    server.tool(
      "list_voices",
      "List voices available in the connected HeyGen account. Like list_avatars, results are capped at 50 — pass `search` to narrow by name/language (case-insensitive substring). Use this when an avatar has no default voice (typical for HeyGen's public-library avatars) so you can pass voice_id explicitly to generate_video.",
      {
        search: z
          .string()
          .optional()
          .describe(
            "Optional case-insensitive substring matched against voice name and language. Omit to see the first 50 voices."
          ),
      },
      async ({ search }) => {
        const { voices } = await listVoices();
        const needle = (search ?? "").toLowerCase().trim();
        const matches = voices.filter(
          (v) =>
            !needle ||
            (v.name ?? "").toLowerCase().includes(needle) ||
            (v.language ?? "").toLowerCase().includes(needle)
        );
        const LIMIT = 50;
        const slim = {
          search: needle || null,
          total_matching: matches.length,
          truncated: matches.length > LIMIT,
          voices: matches.slice(0, LIMIT).map((v) => ({
            voice_id: v.voice_id,
            name: v.name,
            language: v.language,
            gender: v.gender,
            emotion_support: v.emotion_support,
            preview_audio: v.preview_audio,
          })),
        };
        return {
          content: [{ type: "text", text: JSON.stringify(slim, null, 2) }],
        };
      }
    );

    server.tool(
      "generate_video",
      "Start rendering a HeyGen video from a script and an avatar_id. Uses sensible defaults: solid white background, 1920x1080. Voice resolution: if voice_id is provided, it's used directly; otherwise the avatar's default voice is used; if the avatar has no default voice (typical for HeyGen's public-library avatars), an actionable error is returned pointing to list_voices. Returns a video_id to poll with get_video_status.",
      {
        script: z
          .string()
          .min(1)
          .max(5000)
          .describe("The text the avatar will speak. Up to ~5000 characters."),
        avatar_id: z
          .string()
          .min(1)
          .describe("The HeyGen avatar id. Get this from list_avatars."),
        voice_id: z
          .string()
          .optional()
          .describe(
            "Optional HeyGen voice id. If omitted, the avatar's default voice is used. Required when the avatar has no default voice — call list_voices to find one."
          ),
      },
      async ({ script, avatar_id, voice_id }) => {
        const { video_id } = await generateVideo({ script, avatar_id, voice_id });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  video_id,
                  note: "Poll get_video_status with this video_id. Renders typically take 30s to 3 minutes.",
                },
                null,
                2
              ),
            },
          ],
        };
      }
    );

    server.tool(
      "get_video_status",
      "Get the current render status of a HeyGen video. Returns status (pending, processing, completed, or failed), and when completed, the video_url and thumbnail_url. Note: URLs expire 7 days after the render completes.",
      {
        video_id: z
          .string()
          .min(1)
          .describe("The video id returned from generate_video."),
      },
      async ({ video_id }) => {
        const status = await getVideoStatus(video_id);
        return {
          content: [{ type: "text", text: JSON.stringify(status, null, 2) }],
        };
      }
    );
  },
  {},
  { basePath: "/api", maxDuration: 60, verboseLogs: false }
);

export { handler as GET, handler as POST, handler as DELETE };
