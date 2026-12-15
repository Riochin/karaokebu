import { useSyncExternalStore } from "react";

import { Link } from "react-router";

import styles from "#/pages/proto-moq-player/ui/ProtoMoqPublishPage/ProtoMoqPublishPage.module.css";
import { RelaySettingsForm } from "#/pages/proto-moq-player/ui/RelaySettingsForm/index.ts";
import { Hint, LiveStatus } from "#/shared/ui/index.ts";

import type { PublishClient } from "#/pages/proto-moq-player/model/publish.client.ts";

type ProtoMoqPublishPageProps = {
  client: PublishClient;
};

export const ProtoMoqPublishPage = ({ client }: ProtoMoqPublishPageProps) => {
  const publish = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);

  return (
    <main className={styles.root}>
      <h1 className={styles.title}>MoQ 送信 (テストパターン)</h1>
      <p className={styles.lead}>
        時刻入りのテストパターンを WebCodecs でエンコードし、Cloudflare MoQ relay に publish する。
        受け取る側は <Link to="/proto/moq-player">MoQ プレイヤー</Link> を開き、同じ relay・同じ
        broadcast 名を入れる。
      </p>

      <RelaySettingsForm
        running={publish.publishing}
        settings={publish.settings}
        startLabel="送信する"
        tokenLabel="publish 用トークン"
        onStart={(form) => {
          client.start(form);
        }}
        onStop={() => {
          client.stop();
        }}
      />
      <Hint>
        publish 用トークンは配信する端末にだけ置く。この端末の localStorage にだけ保存し、URL
        には載せない。
      </Hint>

      <LiveStatus className={styles.status}>
        {publish.publishing
          ? `接続: ${{ connected: "つながった", connecting: "つないでいます", disconnected: "切れています" }[publish.connection]} / ${publish.framesPerSecond} fps`
          : "止まっています"}
        {publish.encoder &&
          ` / ${publish.encoder.codec} ${publish.encoder.width}×${publish.encoder.height}`}
      </LiveStatus>
      {publish.error && (
        <p className={styles.error} role="alert">
          {publish.error}
        </p>
      )}

      <canvas
        ref={client.attachPattern}
        aria-label="送信するテストパターン"
        className={styles.canvas}
      />

      <Link to="/proto">プロトタイプ一覧へ</Link>
    </main>
  );
};
