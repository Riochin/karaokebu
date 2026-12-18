import { roomIdSchema } from "room-protocol";

export type JoinScannerSnapshot = {
  camera: "idle" | "starting" | "scanning" | "unavailable";
  roomId: string | null;
};

export const roomIdFromJoinText = (text: string) => {
  const trimmed = text.trim().slice(0, 2000);
  const candidate = URL.canParse(trimmed)
    ? /^\/puzzles\/(?<roomId>[^/]+)\/?$/.exec(new URL(trimmed).pathname)?.groups?.roomId
    : trimmed.replaceAll(/\s/g, "").toLowerCase();
  const roomId = roomIdSchema.safeParse(candidate);
  return roomId.success ? roomId.data : null;
};

export const createJoinScanner = () => {
  let snapshot: JoinScannerSnapshot = { camera: "idle", roomId: null };
  let video: HTMLVideoElement | null = null;
  let stop: (() => void) | null = null;
  const listeners = new Set<() => void>();

  const update = (patch: Partial<JoinScannerSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) {
      listener();
    }
  };

  const scan = async (target: HTMLVideoElement) => {
    const { default: QrScanner } = await import("qr-scanner");
    const scanner = new QrScanner(
      target,
      (result) => {
        const roomId = roomIdFromJoinText(result.data);
        if (roomId !== null) {
          stop?.();
          update({ roomId });
        }
      },
      { preferredCamera: "environment", returnDetailedScanResult: true },
    );
    stop = () => {
      scanner.destroy();
      stop = null;
    };
    await scanner.start();
    if (video === target) {
      update({ camera: "scanning" });
    } else {
      stop();
    }
  };

  return {
    attachVideo: (element: HTMLVideoElement) => {
      video = element;
      return () => {
        video = null;
        stop?.();
      };
    },
    getSnapshot: () => snapshot,
    start: () => {
      if (!video || snapshot.camera === "starting" || snapshot.camera === "scanning") {
        return;
      }
      update({ camera: "starting" });
      scan(video).catch((error: unknown) => {
        console.warn("QR scanner failed to start", error);
        stop?.();
        update({ camera: "unavailable" });
      });
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

export type JoinScanner = ReturnType<typeof createJoinScanner>;
