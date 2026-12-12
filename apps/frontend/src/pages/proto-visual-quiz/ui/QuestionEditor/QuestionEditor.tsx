import { useState } from "react";

import styles from "#/pages/proto-visual-quiz/ui/QuestionEditor/QuestionEditor.module.css";

import type { Question } from "#/pages/proto-visual-quiz/model/quiz.ts";

type Props = {
  onAdd: (question: Question) => void;
};

const choiceSlots = ["a", "b", "c", "d"];
const emptyChoices = () => choiceSlots.map(() => "");

export const QuestionEditor = ({ onAdd }: Props) => {
  const [imageSrc, setImageSrc] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [prompt, setPrompt] = useState("これは何?");
  const [choices, setChoices] = useState(emptyChoices);
  const [answerIndex, setAnswerIndex] = useState(0);

  const filled = imageSrc !== "" && prompt.trim() !== "" && choices.every((c) => c.trim() !== "");

  const submit = () => {
    if (!filled) {
      return;
    }
    onAdd({
      answerIndex,
      choices: choices.map((choice) => choice.trim()),
      id: `custom-${Date.now()}`,
      imageSrc,
      prompt: prompt.trim(),
    });
    setImageSrc("");
    setImageUrl("");
    setChoices(emptyChoices());
    setAnswerIndex(0);
  };

  return (
    <form
      className={styles.root}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className={styles.row}>
        <label className={styles.field}>
          画像ファイル
          <input
            accept="image/*"
            type="file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                setImageSrc(URL.createObjectURL(file));
                setImageUrl("");
              }
            }}
          />
        </label>
        <label className={styles.field}>
          または画像 URL
          <input
            className={styles.wide}
            placeholder="https://..."
            type="url"
            value={imageUrl}
            onChange={(event) => {
              setImageUrl(event.target.value);
              setImageSrc(event.target.value.trim());
            }}
          />
        </label>
      </div>
      {imageSrc !== "" && (
        <img alt="読み込んだ問題の写真" className={styles.preview} src={imageSrc} />
      )}
      <label className={styles.field}>
        問題文
        <input
          className={styles.wide}
          value={prompt}
          onChange={(event) => {
            setPrompt(event.target.value);
          }}
        />
      </label>
      <fieldset className={styles.choices}>
        <legend>選択肢 (正解に印を付ける)</legend>
        {choiceSlots.map((slot, index) => (
          <div key={slot} className={styles.choice}>
            <input
              aria-label={`選択肢 ${index + 1} を正解にする`}
              checked={answerIndex === index}
              name="answer"
              type="radio"
              onChange={() => {
                setAnswerIndex(index);
              }}
            />
            <input
              aria-label={`選択肢 ${index + 1}`}
              placeholder={`選択肢 ${index + 1}`}
              value={choices[index] ?? ""}
              onChange={(event) => {
                setChoices(choices.map((c, i) => (i === index ? event.target.value : c)));
              }}
            />
          </div>
        ))}
      </fieldset>
      <div>
        <button disabled={!filled} type="submit">
          この問題を追加
        </button>
      </div>
    </form>
  );
};
