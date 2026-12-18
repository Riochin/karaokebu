import { TrashIcon } from "@phosphor-icons/react";

import styles from "#/pages/puzzle/ui/DeviceList/DeviceList.module.css";

import type { RoomTile } from "tiling-puzzle";

type DeviceListProps = {
  tiles: readonly RoomTile[];
  statusOf?: (tile: RoomTile) => string;
  onRemove: (id: string) => void;
};

export const DeviceList = ({ tiles, statusOf, onRemove }: DeviceListProps) => (
  <ul className={styles.devices}>
    {tiles.map((tile) => {
      const status = statusOf?.(tile) ?? "";
      return (
        <li key={tile.id} className={styles.device}>
          <span className={styles.text}>
            <span className={styles.label}>{tile.label}</span>
            <span className={styles.meta}>
              {tile.resolution.width} × {tile.resolution.height}
              {status && <strong className={styles.status}> {status}</strong>}
            </span>
          </span>
          <button
            type="button"
            className={styles.remove}
            aria-label={`${tile.label}${status ? ` (${status})` : ""} を外す`}
            onClick={() => {
              onRemove(tile.id);
            }}
          >
            <TrashIcon className={styles.removeIcon} weight="bold" aria-hidden="true" />
          </button>
        </li>
      );
    })}
  </ul>
);
