import { useRef, useState } from "react";

import {
  runDecodeBench,
  type DecodeBenchResult,
} from "#/pages/check-webcodecs/lib/run-decode-bench.ts";
import {
  TEST_HEIGHT,
  TEST_WIDTH,
  testStreams,
} from "#/pages/check-webcodecs/model/test-streams.ts";
import styles from "#/pages/check-webcodecs/ui/DecodeBench/DecodeBench.module.css";
import { DecodeResultCells } from "#/pages/check-webcodecs/ui/DecodeResultCells/index.ts";

type Props = {
  onReport: (key: string, value: unknown) => void;
};

export const DecodeBench = ({ onReport }: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [results, setResults] = useState<Record<string, DecodeBenchResult>>({});
  const [running, setRunning] = useState(false);

  const run = async () => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx || !("VideoDecoder" in globalThis)) {
      return;
    }
    setRunning(true);
    const collected: Record<string, DecodeBenchResult> = {};
    for (const stream of testStreams) {
      // oxlint-disable-next-line no-await-in-loop -- デコーダーを同時に動かさず 1 本ずつ計測するため
      collected[stream.id] = await runDecodeBench(stream, ctx);
      setResults({ ...collected });
    }
    onReport("decode", collected);
    setRunning(false);
  };

  return (
    <section className={styles.root}>
      <h2 className={styles.subtitle}>デコードして canvas に描く</h2>
      <p className={styles.note}>
        遅延は 1 フレームずつ decode してから output が来るまでの時間。スループットは 120
        フレームをまとめて投入して flush するまでの速さ。待ち切れは 500 ms 以内に output
        が来なかったフレーム数 (デコーダーが先読みを溜めている)。
      </p>
      <button
        type="button"
        onClick={() => {
          run().catch(reportError);
        }}
        disabled={running}
      >
        {running ? "実行中…" : "全コーデックを順にデコード"}
      </button>
      <canvas ref={canvasRef} width={TEST_WIDTH} height={TEST_HEIGHT} className={styles.canvas} />
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>映像</th>
              <th>出力</th>
              <th>1 フレームの遅延</th>
              <th>スループット</th>
              <th>待ち切れ</th>
            </tr>
          </thead>
          <tbody>
            {testStreams.map((stream) => (
              <tr key={stream.id}>
                <td>
                  {stream.label}
                  <br />
                  <code>{stream.codec}</code>
                </td>
                <DecodeResultCells result={results[stream.id]} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
