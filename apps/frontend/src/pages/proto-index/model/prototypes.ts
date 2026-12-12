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
      "並べた画面ごしに 1 枚の写真を覗くクイズ。パネルが開いていき、並べ直すと別の部分が見える。端末ごとに答える",
    slug: "visual-quiz",
    title: "ビジュアルクイズ",
  },
];
