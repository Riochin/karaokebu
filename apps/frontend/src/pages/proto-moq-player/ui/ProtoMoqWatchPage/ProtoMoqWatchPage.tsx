import { useSyncExternalStore } from "react";

import { Link } from "react-router";

import { attachClock } from "#/pages/proto-moq-player/lib/test-pattern.ts";
import styles from "#/pages/proto-moq-player/ui/ProtoMoqWatchPage/ProtoMoqWatchPage.module.css";
import { RelaySettingsForm } from "#/pages/proto-moq-player/ui/RelaySettingsForm/index.ts";
import { Button, Hint, LiveStatus } from "#/shared/ui/index.ts";

import type { WatchClient } from "#/pages/proto-moq-player/model/watch.client.ts";

type ProtoMoqWatchPageProps = {
  client: WatchClient;
};

export const ProtoMoqWatchPage = ({ client }: ProtoMoqWatchPageProps) => {
  const watch = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);

  return (
    <main className={styles.root}>
      <h1 className={styles.title}>MoQ プレイヤー</h1>
      <p className={styles.lead}>
        Cloudflare MoQ relay に WebTransport でつなぎ、broadcast を subscribe して映像を描く。
        映像は <Link to="/proto/moq-player/publish">送信ページ</Link> から同じ relay・同じ broadcast
        名で送る。
      </p>

      <RelaySettingsForm
        running={watch.playing}
        settings={watch.settings}
        startLabel="受信する"
        tokenLabel="subscribe 用トークン"
        onStart={(form) => {
          client.start(form);
        }}
        onStop={() => {
          client.stop();
        }}
      />
      <Hint>
        トークンはこの端末の localStorage にだけ保存する。Cloudflare の relay なら URL は draft-18
        のエンドポイントのまま、トークンは relay の subscribe 用を入れる。
      </Hint>

      <LiveStatus className={styles.status}>
        {watch.playing
          ? `接続: ${{ connected: "つながった", connecting: "つないでいます", disconnected: "切れています" }[watch.connection]} / 映像: ${{ connecting: "探しています", error: "エラー", idle: "待機中", live: "受信中", loading: "読み込み中", offline: "配信されていません", unsupported: "このブラウザでは再生できません" }[watch.broadcast]}`
          : "止まっています"}
        {watch.display && ` / ${watch.display.width}×${watch.display.height}`}
        {watch.playing && ` / ${watch.framesPerSecond} fps`}
      </LiveStatus>
      {watch.error && (
        <p className={styles.error} role="alert">
          {watch.error}
        </p>
      )}

      <div className={styles.stage}>
        <canvas
          ref={client.attachCanvas}
          aria-label="受信した映像"
          className={styles.canvas}
          height={720}
          width={1280}
        />
        <p className={styles.clock}>
          この端末の時刻 <span ref={attachClock} />
        </p>
      </div>

      <div className={styles.actions}>
        <Button
          disabled={!watch.playing}
          onClick={() => {
            client.enterFullscreen();
          }}
        >
          全画面で見る
        </Button>
        <Link to="/proto">プロトタイプ一覧へ</Link>
      </div>
    </main>
  );
};
