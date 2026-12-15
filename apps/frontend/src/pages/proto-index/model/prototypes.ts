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
      "Cloudflare MoQ relay から映像を受け取って描くプレイヤー。送信ページの時刻入りテストパターンで、受け取れるかと遅れを確かめる",
    slug: "moq-player",
    title: "MoQ プレイヤー",
  },
];
