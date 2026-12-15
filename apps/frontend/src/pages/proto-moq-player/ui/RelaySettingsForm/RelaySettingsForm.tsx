import styles from "#/pages/proto-moq-player/ui/RelaySettingsForm/RelaySettingsForm.module.css";
import { Button } from "#/shared/ui/index.ts";

import type { RelaySettings } from "#/pages/proto-moq-player/model/relay-settings.ts";

type RelaySettingsFormProps = {
  settings: RelaySettings;
  running: boolean;
  startLabel: string;
  tokenLabel: string;
  onStart: (form: FormData) => void;
  onStop: () => void;
};

export const RelaySettingsForm = ({
  settings,
  running,
  startLabel,
  tokenLabel,
  onStart,
  onStop,
}: RelaySettingsFormProps) => (
  <form
    className={styles.form}
    onSubmit={(event) => {
      event.preventDefault();
      onStart(new FormData(event.currentTarget));
    }}
  >
    <label className={styles.field}>
      relay の URL
      <input
        className={styles.input}
        defaultValue={settings.endpoint}
        disabled={running}
        inputMode="url"
        name="endpoint"
        required
        type="url"
      />
    </label>
    <label className={styles.field}>
      {tokenLabel}
      <input
        autoComplete="off"
        className={styles.input}
        defaultValue={settings.token}
        disabled={running}
        name="token"
        type="password"
      />
    </label>
    <label className={styles.field}>
      broadcast 名
      <input
        className={styles.input}
        defaultValue={settings.broadcast}
        disabled={running}
        name="broadcast"
        required
      />
    </label>
    <div className={styles.actions}>
      {running ? (
        <Button
          key="stop"
          onClick={() => {
            onStop();
          }}
        >
          止める
        </Button>
      ) : (
        <Button key="start" type="submit">
          {startLabel}
        </Button>
      )}
    </div>
  </form>
);
