import { Form, Link } from "react-router";

import styles from "#/pages/songs/ui/SongsPage/SongsPage.module.css";

import type { Song, SongInputErrors } from "#/entities/song/index.ts";

type SongsPageProps = {
  songs: Song[];
  q: string;
  errors?: SongInputErrors;
};

export const SongsPage = ({ songs, q, errors }: SongsPageProps) => (
  <main className={styles.root}>
    <h1 className={styles.title}>曲一覧</h1>

    <Form method="get" className={styles.form} role="search">
      <input
        type="search"
        name="q"
        defaultValue={q}
        placeholder="曲名・アーティストで検索"
        aria-label="検索"
      />
      <button type="submit">検索</button>
    </Form>

    {songs.length === 0 ? (
      <p>曲が見つかりません</p>
    ) : (
      <ul className={styles.list}>
        {songs.map((song) => (
          <li key={song.id}>
            {song.title} / {song.artist}
          </li>
        ))}
      </ul>
    )}

    <h2 className={styles.subtitle}>曲を追加</h2>
    <Form method="post" className={styles.form}>
      <label>
        曲名
        <input name="title" required maxLength={100} />
      </label>
      {errors?.title && <p className={styles.error}>{errors.title.join(", ")}</p>}
      <label>
        アーティスト
        <input name="artist" required maxLength={100} />
      </label>
      {errors?.artist && <p className={styles.error}>{errors.artist.join(", ")}</p>}
      <button type="submit">追加</button>
    </Form>

    <Link to="/dev">開発用のページ一覧へ</Link>
  </main>
);
