export type Prototype = {
  description: string;
  slug: string;
  title: string;
};

export const prototypes: Prototype[] = [
  {
    description:
      "並べたスマホを 1 つのブラウザで再現する。並べ方を変えたり、画面をなぞったりできる",
    slug: "mock",
    title: "スマホモック",
  },
  {
    description:
      "並べた画面全体がリンクになる 2 人対戦。外形がそのまま壁になり、L 字の角で跳ね返り、はみ出したタブレットは袋小路になる",
    slug: "air-hockey",
    title: "エアホッケー",
  },
];
