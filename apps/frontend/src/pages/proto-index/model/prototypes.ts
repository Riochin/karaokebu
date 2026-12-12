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
      "外形いっぱいに迷路ができる。指でなぞってゴールを目指し、端末の境目では隣の端末に指を置き直す。2 人で両端から競える",
    slug: "maze",
    title: "迷路",
  },
];
