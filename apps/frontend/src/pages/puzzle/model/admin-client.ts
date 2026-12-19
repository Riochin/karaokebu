import { hc } from "hono/client";
import {
  CLOSE_CODE,
  type ImageChoice,
  imageChoiceSchema,
  parsePuzzleServerMessage,
  PUZZLE_LIMITS,
  type PuzzleClientMessage,
  type PuzzleServerMessage,
  type PuzzleState,
} from "websocket-contract";
import { z } from "zod";

import { loadImage, mediaUrl, uploadUrl } from "#/pages/puzzle/model/media.ts";
import {
  createRealtimeSocket,
  type ConnectionStatus,
  type RealtimeSocket,
} from "#/shared/lib/realtime/index.ts";

import type { AppType } from "backend";

export type AdminSnapshot = {
  status: ConnectionStatus;
  state: PuzzleState | null;
  uploadVersion: number | null;
};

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
    uploadVersion: null,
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
    start: async (form: FormData, liveSource: { width: number; height: number } | null) => {
      const field = form.get("image");
      const raw = typeof field === "string" ? field : "";
      const choice: unknown =
        raw === "live"
          ? { kind: "live" }
          : raw === "upload"
            ? { kind: "upload", version: snapshot.uploadVersion }
            : { id: raw, kind: "sample" };
      const image: ImageChoice | undefined = imageChoiceSchema.safeParse(choice).data;
      if (!image) {
        return "Choose a picture";
      }
      const url = mediaUrl(roomId, image);
      try {
        const still = url === null ? null : await loadImage(url);
        const size = still
          ? { height: still.naturalHeight, width: still.naturalWidth }
          : liveSource;
        if (!size) {
          return "Start the video first";
        }
        socket?.send({ image, mediaAspect: size.width / size.height, type: "start" });
        return "";
      } catch (error) {
        console.warn("Failed to load the puzzle image", error);
        return "Couldn't load the picture";
      }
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
    upload: async (form: FormData) => {
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) {
        return "Choose an image file";
      }
      try {
        const blob = await shrinkImage(file);
        if (blob.size > PUZZLE_LIMITS.imageBytes) {
          return "That image is too large";
        }
        const res = await fetch(uploadUrl(roomId), {
          body: blob,
          headers: { "Content-Type": blob.type, "X-Puzzle-Secret": secret },
          method: "PUT",
        });
        const result = uploadResultSchema.safeParse(await res.json().catch(() => null)).data;
        if (!res.ok || !result) {
          return `Upload failed (${res.status})`;
        }
        update({ uploadVersion: result.version });
        return "";
      } catch (error) {
        console.warn("Failed to upload the puzzle image", error);
        return "Couldn't load the image";
      }
    },
  };
};

export type AdminClient = ReturnType<typeof createAdminClient>;
