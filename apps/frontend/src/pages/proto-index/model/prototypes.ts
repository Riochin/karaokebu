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
      "撮影したリアルタイム映像を端末ごとに切り出してバラバラに配信するパズル。並び替えたあと、全端末のふちを一筆書きでなぞって正解判定する",
    slug: "video-puzzle",
    title: "動く映像パズル",
  },
];
