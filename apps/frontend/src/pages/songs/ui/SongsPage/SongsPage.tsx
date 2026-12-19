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
    <h1 className={styles.title}>Songs</h1>

    <Form method="get" className={styles.form} role="search">
      <input
        type="search"
        name="q"
        defaultValue={q}
        placeholder="Search by title or artist"
        aria-label="Search"
      />
      <button type="submit">Search</button>
    </Form>

    {songs.length === 0 ? (
      <p>No songs found</p>
    ) : (
      <ul className={styles.list}>
        {songs.map((song) => (
          <li key={song.id}>
            {song.title} / {song.artist}
          </li>
        ))}
      </ul>
    )}

    <h2 className={styles.subtitle}>Add a song</h2>
    <Form method="post" className={styles.form}>
      <label>
        Title
        <input name="title" required maxLength={100} />
      </label>
      {errors?.title && <p className={styles.error}>{errors.title.join(", ")}</p>}
      <label>
        Artist
        <input name="artist" required maxLength={100} />
      </label>
      {errors?.artist && <p className={styles.error}>{errors.artist.join(", ")}</p>}
      <button type="submit">Add</button>
    </Form>

    <Link to="/dev">Back to dev pages</Link>
  </main>
);
