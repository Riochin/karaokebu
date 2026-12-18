import { hc } from "hono/client";
import { CLOSE_CODE } from "room-protocol";
import {
  imageChoiceSchema,
  parsePuzzleServerMessage,
  PUZZLE_LIMITS,
  type ImageChoice,
  type PuzzleClientMessage,
  type PuzzleServerMessage,
  type PuzzleState,
} from "tiling-puzzle";
import { z } from "zod";

import { loadImage, uploadUrl } from "#/pages/puzzle/model/media.ts";
import {
  createRealtimeSocket,
  type ConnectionStatus,
  type RealtimeSocket,
} from "#/shared/lib/realtime/index.ts";

import type { AppType } from "backend";

export type AdminSnapshot = {
  status: ConnectionStatus;
  state: PuzzleState | null;
  uploads: Record<MediaKind, number | null>;
};

export type MediaKind = "image" | "video";

const uploadResultSchema = z.object({ version: z.number().int().positive() });

const MAX_IMAGE_SIDE_PX = 1600;

const shrinkImage = async (file: File) => {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const scale = Math.min(
      1,
      MAX_IMAGE_SIDE_PX / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.85);
    });
    if (!blob) {
      throw new Error("failed to encode the image");
    }
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
};

export const createAdminClient = (roomId: string) => {
  const secretKey = `karaokebu:puzzle-admin:${roomId}`;
  const secret = localStorage.getItem(secretKey) ?? crypto.randomUUID();
  localStorage.setItem(secretKey, secret);
  const listeners = new Set<() => void>();
  let socket: RealtimeSocket<PuzzleClientMessage> | null = null;
  let stop: (() => void) | null = null;
  let snapshot: AdminSnapshot = {
    state: null,
    status: "connecting",
    uploads: { image: null, video: null },
  };

  const update = (patch: Partial<AdminSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) {
      listener();
    }
  };

  const handleMessage = (message: PuzzleServerMessage) => {
    if (message.type === "state") {
      const { type: _type, ...state } = message;
      update({ state });
    }
  };

  const start = () => {
    const puzzleSocket = createRealtimeSocket<PuzzleServerMessage, PuzzleClientMessage>({
      closeCodes: CLOSE_CODE,
      onMessage: handleMessage,
      onOpen: () => {
        puzzleSocket.send({ role: "admin", secret, type: "hello" });
      },
      onStatus: (status) => {
        update({ status });
      },
      parse: parsePuzzleServerMessage,
      url: () =>
        hc<AppType>(window.location.origin).api.puzzles[":roomId"].ws.$url({ param: { roomId } }),
    });
    socket = puzzleSocket;
    stop = () => {
      stop = null;
      socket = null;
      puzzleSocket.dispose();
    };
  };

  return {
    getSnapshot: () => snapshot,
    remove: (id: string) => {
      socket?.send({ id, type: "remove" });
    },
    reset: () => {
      socket?.send({ type: "reset" });
    },
    start: (form: FormData) => {
      const field = form.get("image");
      const raw = typeof field === "string" ? field : "";
      const choice: unknown =
        raw === "live"
          ? { kind: "live", relayToken: form.get("relayToken"), relayUrl: form.get("relayUrl") }
          : raw === "upload" || raw === "video"
            ? { kind: raw, version: snapshot.uploads[raw === "upload" ? "image" : "video"] }
            : { id: raw, kind: "sample" };
      const image: ImageChoice | undefined = imageChoiceSchema.safeParse(choice).data;
      if (!image) {
        return "Choose a picture";
      }
      socket?.send({ image, type: "start" });
      return "";
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      if (!stop) {
        start();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          stop?.();
        }
      };
    },
    upload: async (kind: MediaKind, form: FormData) => {
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) {
        return kind === "image" ? "Choose an image file" : "Choose a video file";
      }
      try {
        const blob = kind === "image" ? await shrinkImage(file) : file;
        const maxBytes = kind === "image" ? PUZZLE_LIMITS.imageBytes : PUZZLE_LIMITS.videoBytes;
        if (blob.size > maxBytes) {
          return kind === "image"
            ? "That image is too large"
            : `That video is too large (up to ${maxBytes / 1_000_000} MB)`;
        }
        const res = await fetch(uploadUrl(roomId, kind), {
          body: blob,
          headers: { "Content-Type": blob.type, "X-Puzzle-Secret": secret },
          method: "PUT",
        });
        const result = uploadResultSchema.safeParse(await res.json().catch(() => null)).data;
        if (!res.ok || !result) {
          return `Upload failed (${res.status})`;
        }
        update({ uploads: { ...snapshot.uploads, [kind]: result.version } });
        return "Uploaded";
      } catch (error) {
        console.warn("Failed to upload the puzzle media", error);
        return kind === "image" ? "Couldn't load the image" : "Couldn't load the video";
      }
    },
  };
};

export type AdminClient = ReturnType<typeof createAdminClient>;
