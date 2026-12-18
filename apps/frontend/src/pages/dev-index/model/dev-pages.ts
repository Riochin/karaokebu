export type DevPage = {
  description: string;
  path: string;
  title: string;
};

export const devPages: DevPage[] = [
  {
    description: "来場者のスマホを机に並べて 1 枚の画面にするアイデアごとの試作品",
    path: "/dev/proto",
    title: "マルチタイル配信のプロトタイプ一覧",
  },
  {
    description: "端末の間でボールを転がす部屋を新しく作る",
    path: "/dev/rooms/new",
    title: "ボールを転がす部屋",
  },
  {
    description: "API の呼び出しを確かめる曲の一覧と登録",
    path: "/dev/songs",
    title: "曲一覧",
  },
];
