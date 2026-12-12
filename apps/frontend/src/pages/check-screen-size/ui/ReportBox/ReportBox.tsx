import { useState } from "react";

import styles from "#/pages/check-screen-size/ui/ReportBox/ReportBox.module.css";

type Props = {
  deviceName: string;
  onDeviceNameChange: (deviceName: string) => void;
  text: string;
};

export const ReportBox = ({ deviceName, onDeviceNameChange, text }: Props) => {
  const [copyStatus, setCopyStatus] = useState("");

  const copy = () => {
    navigator.clipboard.writeText(text).then(
      () => {
        setCopyStatus("コピーした");
      },
      () => {
        setCopyStatus("コピーできなかった。テキストを長押しして選択する");
      },
    );
  };

  return (
    <section className={styles.root}>
      <h2 className={styles.title}>報告用テキスト</h2>
      <label className={styles.field}>
        実際の機種名 (設定 → 一般 → 情報 で確認)
        <input
          value={deviceName}
          placeholder="例: iPhone 15 Pro"
          onChange={(event) => {
            onDeviceNameChange(event.currentTarget.value);
          }}
        />
      </label>
      <textarea
        className={styles.text}
        readOnly
        value={text}
        rows={8}
        aria-label="報告用テキスト"
      />
      <div className={styles.actions}>
        <button type="button" onClick={copy}>
          コピー
        </button>
        <span role="status">{copyStatus}</span>
      </div>
    </section>
  );
};
