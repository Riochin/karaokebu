import { useRef, useState } from "react";

import { runPlayback, type PlaybackResult } from "#/pages/check-webcodecs/lib/run-playback.ts";
import { formatMs } from "#/pages/check-webcodecs/lib/stats.ts";
import {
  TEST_HEIGHT,
  TEST_WIDTH,
  testStreams,
} from "#/pages/check-webcodecs/model/test-streams.ts";
import styles from "#/pages/check-webcodecs/ui/PlaybackTest/PlaybackTest.module.css";

type Props = {
  onReport: (key: string, value: unknown) => void;
};

export const PlaybackTest = ({ onReport }: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [streamId, setStreamId] = useState(testStreams[0]?.id ?? "");
  const [result, setResult] = useState<PlaybackResult>();
  const [running, setRunning] = useState(false);

  const run = async () => {
    const ctx = canvasRef.current?.getContext("2d");
    const stream = testStreams.find((candidate) => candidate.id === streamId);
    if (!ctx || stream === undefined || !("VideoDecoder" in globalThis)) {
      return;
    }
    setRunning(true);
    setResult(undefined);
    const played = await runPlayback(stream, ctx);
    setResult(played);
    onReport(`playback:${stream.id}`, played);
    setRunning(false);
  };

  return (
    <section className={styles.root}>
      <h2 className={styles.subtitle}>タイムスタンプどおりに描く (同期再生の試験)</h2>
      <p className={styles.note}>
        先読みしながらデコードし、requestAnimationFrame
        ごとに「いまの時刻までに表示すべき最新のフレーム」を描く。2 秒の映像を 3
        回ループする。遅れは描いた時刻とフレームの予定時刻の差 (vsync
        待ちの分だけ必ず出る)。画面を前に出したまま、触らずに待つ (裏に回ると rAF
        が間引かれて結果が悪く出る)。
      </p>
      <label className={styles.field}>
        映像
        <select
          value={streamId}
          onChange={(event) => {
            setStreamId(event.target.value);
          }}
        >
          {testStreams.map((stream) => (
            <option key={stream.id} value={stream.id}>
              {stream.label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={() => {
          run().catch(reportError);
        }}
        disabled={running}
      >
        {running ? "再生中…" : "再生して計測"}
      </button>
      <canvas ref={canvasRef} width={TEST_WIDTH} height={TEST_HEIGHT} className={styles.canvas} />
      {result !== undefined &&
        (result.ok ? (
          <dl className={styles.result}>
            <dt>描いたフレーム</dt>
            <dd className={result.drawn === result.total ? styles.yes : styles.no}>
              {result.drawn} / {result.total}
            </dd>
            <dt>間に合わず飛ばした</dt>
            <dd className={result.dropped === 0 ? styles.yes : styles.no}>{result.dropped}</dd>
            <dt>1 フレーム以上遅れて描いた</dt>
            <dd className={result.lateFrames === 0 ? styles.yes : styles.no}>
              {result.lateFrames}
            </dd>
            <dt>デコード待ちになった描画</dt>
            <dd className={result.underflows === 0 ? styles.yes : styles.no}>
              {result.underflows}
            </dd>
            <dt>予定時刻からの遅れ</dt>
            <dd>
              平均 {formatMs(result.lateness.avg)} / p95 {formatMs(result.lateness.p95)} / 最大{" "}
              {formatMs(result.lateness.max)}
            </dd>
            <dt>rAF の間隔</dt>
            <dd>
              平均 {formatMs(result.rafInterval.avg)} / 最大 {formatMs(result.rafInterval.max)}
            </dd>
            <dt>途中でバックグラウンドに回った回数</dt>
            <dd>{result.hiddenCount}</dd>
          </dl>
        ) : (
          <p className={styles.no}>{result.error}</p>
        ))}
    </section>
  );
};
