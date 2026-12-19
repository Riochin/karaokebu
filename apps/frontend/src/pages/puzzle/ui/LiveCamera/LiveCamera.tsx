import { useActionState } from "react";

import { CameraIcon, StopIcon } from "@phosphor-icons/react";

import styles from "#/pages/puzzle/ui/LiveCamera/LiveCamera.module.css";
import { Button, LiveStatus } from "#/shared/ui/index.ts";

import type { PublishController, PublishSnapshot } from "#/features/publish-stream/index.ts";

type LiveCameraProps = {
  publisher: PublishController;
  publishing: PublishSnapshot;
};

export const LiveCamera = ({ publisher, publishing }: LiveCameraProps) => {
  const [message, startAction, starting] = useActionState(
    async (_previous: string, form: FormData) => {
      const result = await publisher.start(form);
      return result;
    },
    "",
  );
  const live = publishing.status === "live";

  return (
    <div className={styles.root}>
      {live ? (
        <canvas ref={publisher.attachPreview} width={640} className={styles.preview} />
      ) : (
        <div className={styles.placeholder}>
          <CameraIcon weight="bold" aria-hidden="true" />
        </div>
      )}
      {live ? (
        <Button
          icon={<StopIcon weight="bold" aria-hidden="true" />}
          onClick={() => {
            publisher.stop();
          }}
        >
          Turn off the camera
        </Button>
      ) : (
        <form action={startAction}>
          <input type="hidden" name="source" value="camera" />
          <Button
            type="submit"
            variant="primary"
            pending={starting}
            disabled={publishing.relayUrl === null}
            icon={<CameraIcon weight="bold" aria-hidden="true" />}
          >
            Turn on the camera
          </Button>
        </form>
      )}
      <LiveStatus className={styles.status}>
        {message ||
          (publishing.status === "failed" && publishing.message) ||
          (publishing.room === "open" &&
            publishing.relayUrl === null &&
            "Live video is not set up on this server") ||
          (live &&
            (publishing.tracks.length > 0
              ? `Sending to ${publishing.tracks.length} phones. Keep this tab open in front`
              : "The camera is on. Start to send it to the phones"))}
      </LiveStatus>
    </div>
  );
};
