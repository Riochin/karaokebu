import { PUZZLE_LIMITS } from "websocket-contract";

import type { Room } from "#/server/puzzle/usecases/room.ts";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export class UploadImageUsecase {
  private readonly room: Room;

  public constructor(room: Room) {
    this.room = room;
  }

  public async execute(upload: {
    readBytes: () => Promise<ArrayBuffer>;
    secret: string | null;
    type: string;
  }): Promise<{ ok: true; version: number } | { ok: false; status: 403 | 413 | 415 }> {
    const owner = this.room.ownerSecret("admin");
    if (owner === undefined || upload.secret !== owner) {
      return { ok: false, status: 403 };
    }
    if (!IMAGE_TYPES.has(upload.type)) {
      return { ok: false, status: 415 };
    }
    const bytes = await upload.readBytes();
    if (bytes.byteLength === 0 || bytes.byteLength > PUZZLE_LIMITS.imageBytes) {
      return { ok: false, status: 413 };
    }
    return { ok: true, version: this.room.saveImage({ bytes, type: upload.type }) };
  }
}
