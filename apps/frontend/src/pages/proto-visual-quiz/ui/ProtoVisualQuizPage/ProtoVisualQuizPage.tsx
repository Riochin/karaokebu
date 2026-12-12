import { useEffect, useMemo, useState } from "react";

import { Link } from "react-router";

import { drawQuiz } from "#/pages/proto-visual-quiz/lib/draw-quiz.ts";
import { loadImage } from "#/pages/proto-visual-quiz/lib/image-cache.ts";
import { answerLayout, hitChoice } from "#/pages/proto-visual-quiz/lib/layout.ts";
import {
  answerQuestion,
  beginArranging,
  commitArrangement,
  endReveal,
  isAnswering,
  isRevealing,
  openedPanelCount,
  panelColumns,
  panelRows,
  readyQuiz,
  showResult,
  startQuiz,
  type Question,
  type QuizState,
} from "#/pages/proto-visual-quiz/model/quiz.ts";
import { sampleQuestions } from "#/pages/proto-visual-quiz/model/sample-questions.ts";
import styles from "#/pages/proto-visual-quiz/ui/ProtoVisualQuizPage/ProtoVisualQuizPage.module.css";
import { QuestionEditor } from "#/pages/proto-visual-quiz/ui/QuestionEditor/index.ts";
import { QuizOverview } from "#/pages/proto-visual-quiz/ui/QuizOverview/index.ts";
import {
  bodyRect,
  layoutPresets,
  screenRect,
  unionBounds,
  type DeviceKind,
  type PlacedDevice,
  type TilePointerEvent,
} from "#/shared/lib/tiles/index.ts";
import { TileWall } from "#/shared/ui/TileWall/index.ts";

const photoSizes = [
  { label: "小 (長辺 300 mm)", value: 300 },
  { label: "中 (長辺 400 mm)", value: 400 },
  { label: "大 (長辺 550 mm)", value: 550 },
];
const revealLengths = [15, 30, 45];
const fallbackQuestion: Question = {
  answerIndex: 0,
  choices: [],
  id: "none",
  imageSrc: "",
  prompt: "",
};

const nextDeviceId = (devices: PlacedDevice[], kind: DeviceKind) => {
  const prefix = kind === "tablet" ? "t" : "p";
  const used = new Set(devices.map((device) => device.id));
  let index = 1;
  while (used.has(`${prefix}${index}`)) {
    index += 1;
  }
  return `${prefix}${index}`;
};

const describe = (quiz: QuizState, now: number, deviceCount: number) => {
  if (quiz.phase === "ready") {
    return "「スタート」でパネルが開き始める。端末を足すほど写真が広く見える";
  }
  if (quiz.phase === "result") {
    const correct = Object.values(quiz.answers).filter(
      (choice) => choice === quiz.question.answerIndex,
    ).length;
    return `結果: ${deviceCount} 台中 ${correct} 台が正解`;
  }
  if (isAnswering(quiz, now)) {
    return `回答受付中: ${Object.keys(quiz.answers).length} / ${deviceCount} 台が回答した。各端末の選択肢をタップ`;
  }
  if (quiz.arranging) {
    return "並べ替え中は写真が隠れる (時間は進む)。端末をドラッグ、ダブルクリックで縦横を切り替え";
  }
  const remaining = Math.ceil(Math.max(0, quiz.revealEndsAt - now) / 1000);
  return `投影中: 残り ${remaining} 秒、パネル ${openedPanelCount(quiz, now)} / ${panelColumns * panelRows} 枚が開いた、並べ直し ${quiz.views.length - 1} 回`;
};

export const ProtoVisualQuizPage = () => {
  const [presetId, setPresetId] = useState(layoutPresets[0]?.id ?? "");
  const [devices, setDevices] = useState<PlacedDevice[]>(() => layoutPresets[0]?.devices ?? []);
  const [questions, setQuestions] = useState(sampleQuestions);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [photoLongSide, setPhotoLongSide] = useState(400);
  const [revealSeconds, setRevealSeconds] = useState(30);
  const [quiz, setQuiz] = useState(() => readyQuiz(sampleQuestions[0] ?? fallbackQuestion));
  const [now, setNow] = useState(0);
  const [, setImageVersion] = useState(0);

  const screens = useMemo(() => devices.map((device) => screenRect(device)), [devices]);
  const revealing = isRevealing(quiz, now);
  const answering = isAnswering(quiz, now);

  useEffect(() => {
    for (const question of questions) {
      loadImage(question.imageSrc, () => {
        setImageVersion((version) => version + 1);
      });
    }
  }, [questions]);

  useEffect(() => {
    const timer =
      quiz.phase === "playing"
        ? setInterval(() => {
            setNow(performance.now());
          }, 250)
        : undefined;
    return () => {
      clearInterval(timer);
    };
  }, [quiz.phase]);

  const applyQuiz = (next: (current: QuizState, time: number) => QuizState) => {
    const time = performance.now();
    setNow(time);
    setQuiz((current) => next(current, time));
  };

  const selectQuestion = (index: number, list = questions) => {
    setQuestionIndex(index);
    applyQuiz(() => readyQuiz(list[index] ?? fallbackQuestion));
  };

  const choosePreset = (id: string) => {
    setPresetId(id);
    setDevices(layoutPresets.find((preset) => preset.id === id)?.devices ?? []);
    applyQuiz((current) => readyQuiz(current.question));
  };

  const addDevice = (kind: DeviceKind) => {
    const bounds = unionBounds(devices.map((device) => bodyRect(device)));
    setDevices([
      ...devices,
      {
        id: nextDeviceId(devices, kind),
        kind,
        rotated: false,
        x: bounds.x + bounds.width + 1,
        y: bounds.y,
      },
    ]);
  };

  const start = () => {
    applyQuiz((current, time) =>
      startQuiz(
        current.question,
        {
          bounds: unionBounds(screens),
          photoLongSide,
          revealDuration: revealSeconds * 1000,
          screens,
        },
        time,
      ),
    );
  };

  const toggleArranging = () => {
    applyQuiz((current) =>
      current.arranging ? commitArrangement(current, screens) : beginArranging(current),
    );
  };

  const handlePointer = (event: TilePointerEvent) => {
    if (event.type !== "down") {
      return;
    }
    const device = devices.find((candidate) => candidate.id === event.deviceId);
    if (!device) {
      return;
    }
    setQuiz((current) => {
      if (!isAnswering(current, event.time)) {
        return current;
      }
      const layout = answerLayout(screenRect(device), current.question.choices.length);
      const choice = hitChoice(layout, event.x, event.y);
      return choice < 0 ? current : answerQuestion(current, device.id, choice);
    });
  };

  return (
    <main className={styles.root}>
      <h1 className={styles.title}>ビジュアルクイズ</h1>
      <p className={styles.lead}>
        机の上に置いた 1
        枚の写真を、並べた端末の画面ごしに覗く。パネルが少しずつ開き、ベゼルや欠けたマスの下は見えない。
        投影が終わったら端末ごとに答える。
      </p>

      <div className={styles.controls}>
        <label className={styles.field}>
          並べ方
          <select
            value={presetId}
            onChange={(event) => {
              choosePreset(event.target.value);
            }}
          >
            {layoutPresets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => {
            addDevice("phone");
          }}
        >
          スマホを足す
        </button>
        <button
          type="button"
          onClick={() => {
            addDevice("tablet");
          }}
        >
          タブレットを足す
        </button>
        <button
          type="button"
          disabled={devices.length <= 1}
          onClick={() => {
            setDevices(devices.slice(0, -1));
          }}
        >
          1 台減らす
        </button>
      </div>

      <div className={styles.controls}>
        <label className={styles.field}>
          問題
          <select
            value={questionIndex}
            onChange={(event) => {
              selectQuestion(Number(event.target.value));
            }}
          >
            {questions.map((question, index) => (
              <option key={question.id} value={index}>
                Q{index + 1}. {question.prompt} ({question.choices.join(" / ")})
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          写真の大きさ
          <select
            disabled={quiz.phase !== "ready"}
            value={photoLongSide}
            onChange={(event) => {
              setPhotoLongSide(Number(event.target.value));
            }}
          >
            {photoSizes.map((size) => (
              <option key={size.value} value={size.value}>
                {size.label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          投影の長さ
          <select
            disabled={quiz.phase !== "ready"}
            value={revealSeconds}
            onChange={(event) => {
              setRevealSeconds(Number(event.target.value));
            }}
          >
            {revealLengths.map((seconds) => (
              <option key={seconds} value={seconds}>
                {seconds} 秒
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className={styles.controls}>
        <button disabled={quiz.phase === "playing"} type="button" onClick={start}>
          スタート
        </button>
        <button
          aria-pressed={quiz.arranging}
          disabled={!revealing}
          type="button"
          onClick={toggleArranging}
        >
          {quiz.arranging ? "並べ直して OK" : "並べ替える"}
        </button>
        <button
          disabled={!revealing}
          type="button"
          onClick={() => {
            applyQuiz((current, time) => endReveal(current, time));
          }}
        >
          投影を終える
        </button>
        <button
          disabled={!answering}
          type="button"
          onClick={() => {
            applyQuiz((current, time) => showResult(current, time));
          }}
        >
          結果を見る
        </button>
        <button
          disabled={quiz.phase !== "result"}
          type="button"
          onClick={() => {
            selectQuestion((questionIndex + 1) % questions.length);
          }}
        >
          次の問題
        </button>
      </div>

      <p className={styles.status} aria-live="polite">
        {describe(quiz, now, devices.length)}
      </p>

      <TileWall
        arranging={quiz.arranging}
        devices={devices}
        draw={(ctx, frame) => {
          drawQuiz(ctx, frame, quiz);
        }}
        onDevicesChange={setDevices}
        onPointer={handlePointer}
      />

      {quiz.phase === "result" && <QuizOverview quiz={quiz} />}

      <details className={styles.editor}>
        <summary>問題を作る (画像ファイルか URL、問題文、選択肢、正解)</summary>
        <p className={styles.hint}>
          画像はこのブラウザの中だけで使い、どこにも送らない。追加した問題は再読み込みで消える。
        </p>
        <QuestionEditor
          onAdd={(question) => {
            const list = [...questions, question];
            setQuestions(list);
            selectQuestion(list.length - 1, list);
          }}
        />
      </details>

      <Link to="/proto">プロトタイプ一覧へ</Link>
    </main>
  );
};
