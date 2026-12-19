import type { OwnerRole, Room } from "#/server/puzzle/usecases/room.ts";

export class ClaimOwnerUsecase {
  private readonly room: Room;

  public constructor(room: Room) {
    this.room = room;
  }

  public execute(role: OwnerRole, secret: string) {
    const owner = this.room.ownerSecret(role);
    if (owner !== undefined && owner !== secret) {
      return false;
    }
    this.room.saveOwnerSecret(role, secret);
    return true;
  }
}
