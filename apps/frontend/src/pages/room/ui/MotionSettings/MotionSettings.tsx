import { Button, Checkbox, Hint, Section } from "#/shared/ui/index.ts";

import type { MotionPermission, RoomClient, RoomSettings } from "#/pages/room/model/room-client.ts";

type MotionSettingsProps = {
  client: RoomClient;
  settings: RoomSettings;
  permission: MotionPermission;
};

export const MotionSettings = ({ client, settings, permission }: MotionSettingsProps) => (
  <Section title="Controls" align="start">
    <Hint>
      You can also move the ball by flicking the screen or using the arrow buttons at the bottom
      right.
    </Hint>
    <Checkbox
      checked={settings.motionEnabled}
      onChange={(motionEnabled) => {
        client.updateSettings({ motionEnabled });
      }}
    >
      Tilt the device to move the ball
    </Checkbox>
    {settings.motionEnabled && permission === "prompt" && (
      <Button
        onClick={() => {
          client.requestMotionPermission();
        }}
      >
        Allow the tilt sensor
      </Button>
    )}
    {settings.motionEnabled && permission === "denied" && (
      <Hint>The tilt sensor was not allowed. Flick the screen to play.</Hint>
    )}
    {settings.motionEnabled && permission === "unsupported" && (
      <Hint>
        The tilt sensor is not available on this device or browser (the page must be opened over
        HTTPS). Flick the screen to play.
      </Hint>
    )}
    <Checkbox
      checked={settings.motionInvert}
      disabled={!settings.motionEnabled}
      onChange={(motionInvert) => {
        client.updateSettings({ motionInvert });
      }}
    >
      Invert the tilt direction (if the ball rolls the wrong way)
    </Checkbox>
  </Section>
);
