# WebCodecs (VideoDecoder) を iPhone / Android で使えるか

調査日: 2026-12-12。実機は iPhone 1 台 (Safari 27.2) で確認済み (下の「実機の結果」)。ほかの機種・Android はまだ (「実機で確かめること」を参照)。検証ページは `/check/webcodecs`。

## 結論

**条件付きで使える。**

- **iPhone (iOS Safari 16.4 以降) と Android Chrome (94 以降) の両方に `VideoDecoder` / `VideoFrame` / `EncodedVideoChunk` がある。** iOS の Chrome や LINE などのアプリ内ブラウザも中身は WebKit なので、Safari と同じ条件になる
- **コーデックは H.264 (Baseline か Main、B フレームなし) に絞る。** iPhone で確実なのは H.264 だけ。HEVC は iOS 17.4 以降、AV1 は AV1 のハードウェアデコーダーがある端末 (iPhone 15 Pro 以降など) だけで、端末を選ぶ
- **「1 フレーム以内」は、デコード済みフレームを共通の時刻に合わせて `requestAnimationFrame` で描く方式なら狙える。** ただし端末ごとの vsync の位相はそろえられないので、時計が完全に合っていても端末間で最大 1 リフレッシュ (60Hz で 16.7 ms) はずれる。これより小さくはできない
- **iPhone 実機 (Safari 27.2、390x844 の 6.1 インチ機) で確認した。** H.264 / HEVC / VP8 / VP9 は 120 / 120 フレームをデコードでき、1 フレームのデコードは平均 1.3 ms (H.264)。タイムスタンプどおりに描く試験では「1 フレーム以上遅れた」「デコード待ち」がともに 0 だった。360 フレーム中 16 フレームを飛ばしたが、デコードの遅れではなく描くフレームの選び方の問題 (下の「実機で見えた落とし穴」)。AV1 はこの機種では使えなかった
- **使えない条件:** iOS 16.3 以前、ロックダウンモードの iPhone (WebCodecs が無効)、画面が裏に回ったとき (描画が止まり、デコーダーが回収されうる)

### 代案 (優先順)

1. **映像を送らず、各端末で描く。** 共通の状態と同期した時刻だけを配り、各端末が自分の画面の範囲を canvas に描く (`tile-proto` スキルの「描画は状態と時刻だけで決める」と同じ形)。デコードがないので、ずれは時計合わせと vsync の位相だけになる。ライブ映像が必須でなければこれが一番確実
2. **WebCodecs + H.264 で自前再生 (本命)。** 下の「同期再生の設計メモ」の形
3. **`<video>` + `requestVideoFrameCallback` + `playbackRate` の微調整。** WebCodecs が使えない端末向けの予備。ずれを測ることはできるが、詰めるのは数フレーム程度が限界の見込み

## 対応状況

### iOS Safari

| 版             | 変更                                                                                                         | 出典                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| 15.4           | `requestVideoFrameCallback` に対応                                                                           | [caniuse](https://caniuse.com/mdn-api_htmlvideoelement_requestvideoframecallback)                                     |
| 16.4 (2023-03) | WebCodecs の映像部分 (`VideoDecoder` / `VideoEncoder` / `VideoFrame` / `EncodedVideoChunk`) を追加           | [WebKit Features in Safari 16.4](https://webkit.org/blog/13966/webkit-features-in-safari-16-4/)                       |
| 16.5           | ロックダウンモードで WebCodecs API を無効化                                                                  | [Safari 16.5 Release Notes](https://developer.apple.com/documentation/safari-release-notes/safari-16_5-release-notes) |
| 17.0           | VideoFrame を canvas に描くときの再描画の不具合を修正                                                        | [Safari 17 Release Notes](https://developer.apple.com/documentation/safari-release-notes/safari-17-release-notes)     |
| 17.1           | iPhone で Managed Media Source (MSE の代わり) が使えるようになった                                           | [WebKit Features in Safari 17.1](https://webkit.org/blog/14735/)                                                      |
| 17.4           | WebCodecs で HEVC に対応                                                                                     | [Safari 17.4 Release Notes](https://developer.apple.com/documentation/safari-release-notes/safari-17_4-release-notes) |
| 17.5           | AV1 のハードウェアデコーダーがある端末で WebCodecs の AV1 に対応。VP9 がハードウェアデコーダーを使うよう修正 | [Safari 17.5 Release Notes](https://developer.apple.com/documentation/safari-release-notes/safari-17_5-release-notes) |
| 26.0           | `AudioDecoder` / `AudioEncoder` を追加 (これで WebCodecs がひととおりそろう)                                 | [Safari 26 Release Notes](https://developer.apple.com/documentation/safari-release-notes/safari-26-release-notes)     |
| 26.4           | `VideoDecoder` が H.264 のフレームを誤った順で出力することがある不具合を修正                                 | [Safari 26.4 Release Notes](https://developer.apple.com/documentation/safari-release-notes/safari-26_4-release-notes) |

caniuse の WebCodecs の表でも iOS Safari は 16.4 から対応、16.4〜18.x は「映像のみ」の部分対応、26.0 から完全対応 ([caniuse](https://caniuse.com/webcodecs))。

### Android Chrome

- Chrome 94 でデスクトップ・Android・WebView 同時に WebCodecs を有効化 ([Chrome Platform Status](https://chromestatus.com/feature/5669293909868544)、[New in Chrome 94](https://developer.chrome.com/blog/new-in-chrome-94))
- 対応コーデックとハードウェアデコードの有無は端末の SoC 次第。`isConfigSupported` で確かめる

### コーデック (iPhone)

| コーデック | 状況                                                                                                                                                                          |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H.264      | 16.4 から。全 iPhone にハードウェアデコーダーがある。**これを使う**                                                                                                           |
| HEVC       | 17.4 から                                                                                                                                                                     |
| VP8        | 公式の記載は見つからないが、Safari 27.2 の実機で `isConfigSupported` が true、120 / 120 デコードできた                                                                        |
| VP9        | 対応時期の公式の記載は見つからないが、17.5 で「ハードウェアデコーダーを使うよう修正」とあり、それ以前から使えた。Safari 27.2 の実機で 120 / 120 デコードできた                |
| AV1        | 17.5 から、AV1 のハードウェアデコーダーがある端末のみ (A17 Pro / M3 以降)。それ以外の iPhone では使えない。実機 (6.1 インチ 390x844 の機種) でも `isConfigSupported` が false |

## 制約

- **`hardwareAcceleration` はヒントにすぎない。** 仕様上、`prefer-hardware` / `prefer-software` はブラウザが無視してよい ([WebCodecs §7.9](https://www.w3.org/TR/webcodecs/#hardware-acceleration))。`isConfigSupported` が `true` でもハードウェアで動く保証はない。iPhone 実機ではどのコーデックも 3 つの値で結果が同じで、少なくとも `isConfigSupported` は値を見ていない
- **バックグラウンド:** ページが裏に回ると (`document.hidden`)、仕様上ブラウザはデコーダーを回収してよく、回収されると `QuotaExceededError` でデコーダーが閉じられる。10 秒以上何もしていないデコーダーも回収対象 ([WebCodecs §11 Resource Reclamation](https://www.w3.org/TR/webcodecs/#resource-reclamation))。Chrome はこれを実装している ([blink-dev](https://groups.google.com/a/chromium.org/g/blink-dev/c/6knQoJRpje4))。iOS は裏に回ると JS と rAF 自体が止まる。→ `error` コールバックでデコーダーを作り直し、次のキーフレームから再開する。キーフレーム間隔は 1 秒程度に短くする
- **同時デコード数:** ハードウェアデコーダーのセッション数には上限があるが、Apple は数を公開していない。1 端末 1 デコーダーで設計する
- **メモリ:** `VideoFrame` はデコーダーのバッファを握るので、`close()` しないと次のフレームが出てこなくなる。先読みは数フレーム (検証ページは 6 枚) に抑え、描いたらすぐ `close()` する
- **B フレーム:** 26.4 で出力順の不具合が直るまで、B フレーム入りの H.264 は順番が狂うことがあった。B フレームなし (Baseline、または `-bf 0`) で作る
- **UA の iOS バージョンは当てにならない:** Safari 26 以降は UA の OS 表記が固定されている (実機では `iPhone OS 18_7` だが Safari は `Version/27.2`)。版で分けるなら `Version/` を見るか、機能検出を使う ([Safari 26 Release Notes](https://developer.apple.com/documentation/safari-release-notes/safari-26-release-notes)、[The User-Agent string of Safari on iOS 26](https://nielsleenheer.com/articles/2025/the-user-agent-string-of-safari-on-ios-26-and-macos-26/))
- **`ImageDecoder` はない:** Safari 27.2 の実機でも `ImageDecoder` だけ未対応だった。画像 (GIF / PNG など) をデコードする API で、映像の再生には使わないので影響はない
- **120Hz:** iPhone の Safari は既定で rAF を 60fps に抑える (機能フラグ「Prefer Page Rendering Updates near 60fps」)。ProMotion の端末でも 60Hz で考える ([MacRumors](https://www.macrumors.com/how-to/enable-smoother-120hz-browsing-in-safari/)、[WebKit Bug 173434](https://bugs.webkit.org/show_bug.cgi?id=173434))

## 同期再生の観点

### 方式の比較

| 方式                                                     | ずれの詰めやすさ                                                                                                                                                                                                              | 向き不向き                                                                                     |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| WebCodecs でデコードし、共通時刻に合わせて canvas に描く | どのフレームをどの vsync で出すかを自分で決められる。ずれは「時計合わせの誤差 + vsync の位相差 (最大 1 リフレッシュ)」に収まる                                                                                                | 本命。デコードがリアルタイムより十分速いこと、先読みが切れないことが前提                       |
| `<video>` + `currentTime` の書き換え                     | シークのたびにデコーダーが止まり、キーフレームからデコードし直すので数十〜数百 ms 単位でぶれる。こまめなずれの補正には使えない                                                                                                | 大きくずれたとき (数百 ms 以上) の立て直しだけ                                                 |
| `<video>` + `requestVideoFrameCallback` + `playbackRate` | rVFC の `mediaTime` / `expectedDisplayTime` で、どのフレームがいつ出たかは正確に測れる。ただし出すタイミングはブラウザ任せで、`playbackRate` を少し上下させて追いつかせるしかない。1 フレーム以内に収め続けるのは難しい見込み | WebCodecs がない端末向けの予備。ライブなら Managed Media Source (iOS 17.1 以降) と組み合わせる |

### 1 フレーム以内に収まるか

- 描画のタイミングは rAF (vsync) に縛られる。各端末は「共通時刻で今出すべきフレーム」を次の vsync で出すので、1 台の中での遅れは 0〜1 リフレッシュ。端末間の vsync の位相はそろえられないので、端末間のずれも最大 1 リフレッシュ (60Hz で 16.7 ms) 残る
- したがって「1 フレーム (約 16 ms) 以内」は、時計合わせの誤差が数 ms 以下で、デコードが常に先読みに間に合っているなら達成できる。1 フレーム未満に詰めることはできない
- デコード時間そのものは先読みで隠せる。効いてくるのは「先読みが切れないか」(スループット) と「1 フレームのデコードが 16 ms を大きく超えないか」

### 実機で見えた落とし穴: 描くフレームの選び方

iPhone の試験では遅れ 0・デコード待ち 0 なのに、360 フレーム中 16 フレームを飛ばした。予定時刻からの遅れが平均 14.1 ms・p95 16.5 ms と 1 フレーム (16.7 ms) のすぐ手前に張り付いていた。

- 映像 (60fps) と画面 (60Hz) の周期がほぼ同じなので、「予定時刻を過ぎた最新のフレームを次の vsync で描く」と、フレームの切り替わりと vsync の位相がたまたま近いと、rAF の小さな揺れ (最大 37 ms の間隔が出ていた) で 1 回の rAF に 2 フレームが入り、片方を飛ばす
- 飛ばしたフレームの分だけ動きがカクつくが、時刻とのずれは増えない (遅れの最大は 16.6 ms)
- 対策: 「予定時刻 ≤ いまの時刻 + 半フレーム」で選ぶ (いちばん近い vsync に丸める)。遅れが −8〜+8 ms に散らばり、位相が境目に張り付かない。rAF の時刻は「これから描く画面」の基準なので、全端末で同じ規則なら半フレームずらしてもずれは増えない
- 端末間のずれの上限 (vsync の位相差、最大 1 リフレッシュ) はこの対策でも変わらない

### 同期再生の設計メモ

1. 映像は H.264 Baseline / Main、B フレームなし、キーフレーム 1 秒ごと。各チャンクに配信側の時刻 (共通時計) を付ける
2. 受信したチャンクを `VideoDecoder` に入れ、出てきた `VideoFrame` を数枚だけ先読みしておく (`decodeQueueSize` と `dequeue` イベントで供給を調整)
3. rAF ごとに「共通時刻 − 固定の遅延 (例: 200 ms) + 半フレーム」までに表示すべき最新のフレームを描き、それより古いフレームは描かずに `close()` する (半フレームは上の落とし穴の対策。検証ページはまだ半フレームを足していない)
4. `error` コールバック (回収や復帰) ではデコーダーを作り直し、次のキーフレームから再開する

検証ページの「タイムスタンプどおりに描く」はこの 2〜3 を 1 台で試すもの。

## 検証ページ `/check/webcodecs`

1. API の有無 (`VideoDecoder` / `VideoFrame` / `EncodedVideoChunk` / `requestVideoFrameCallback` など) と UA・画面サイズ
2. `VideoDecoder.isConfigSupported` の結果 (H.264 / HEVC / VP8 / VP9 / AV1 × `hardwareAcceleration` 3 種)
3. テスト映像を実際にデコードして canvas に描く。1 フレームずつの遅延 (平均・p95・最大)、まとめて流したときのスループット、500 ms 以内に出てこなかったフレーム数
4. 同期再生の試験。2 秒の映像を 3 回ループし、描いた・飛ばした・1 フレーム以上遅れた・デコード待ちの数と rAF の間隔
5. 結果を JSON でコピーして共有できる

テスト映像は ffmpeg の `testsrc2` から生成した 640x360 / 60fps / 2 秒 (120 フレーム) で、権利のある素材は使っていない。生成コマンド:

```sh
cd apps/frontend/src/pages/check-webcodecs/assets
SRC="-f lavfi -i testsrc2=size=640x360:rate=60:duration=2"
ffmpeg $SRC -c:v libx264 -profile:v baseline -level 3.1 -pix_fmt yuv420p -g 60 -bf 0 -b:v 600k -bsf:v h264_metadata=aud=insert -f h264 testsrc-h264.h264
ffmpeg $SRC -c:v libx265 -tag:v hvc1 -pix_fmt yuv420p -x265-params "keyint=60:bframes=0:aud=1" -b:v 400k -f hevc testsrc-h265.h265
ffmpeg $SRC -c:v libvpx -g 60 -b:v 600k -auto-alt-ref 0 -lag-in-frames 0 -pix_fmt yuv420p -f ivf testsrc-vp8.ivf
ffmpeg $SRC -c:v libvpx-vp9 -profile:v 0 -g 60 -b:v 400k -auto-alt-ref 0 -lag-in-frames 0 -pix_fmt yuv420p -f ivf testsrc-vp9.ivf
ffmpeg $SRC -c:v libsvtav1 -g 60 -crf 50 -pix_fmt yuv420p -svtav1-params "pred-struct=1" -f ivf testsrc-av1.ivf
```

H.264 / HEVC は Annex B (アクセスユニット区切りの AUD 入り)、VP8 / VP9 / AV1 は IVF で置き、ページ側で自前で切り出している (コンテナを読むライブラリは入れていない)。

### 手元での確認 (Mac の Chromium 系、参考値)

| 映像  | 出力      | 1 フレームの遅延 (平均 / p95) | スループット |
| ----- | --------- | ----------------------------- | ------------ |
| H.264 | 120 / 120 | 0.48 / 0.60 ms                | 374 fps      |
| HEVC  | 120 / 120 | 0.57 / 1.10 ms                | 2592 fps     |
| VP8   | 120 / 120 | 0.61 / 1.90 ms                | 1742 fps     |
| VP9   | 120 / 120 | 0.96 / 4.80 ms                | 953 fps      |
| AV1   | 120 / 120 | 0.73 / 2.10 ms                | 1117 fps     |

同期再生の試験は、アプリ内ブラウザが裏に回っていて rAF が 1 秒に 2 回程度しか来なかったため、意味のある数字は取れていない。

## 実機の結果

### iPhone (Safari 27.2)

UA は `iPhone OS 18_7 ... Version/27.2 Mobile/15E148 Safari/604.1`、画面 390x844 (CSS px) / DPR 3、`hardwareConcurrency` 4。画面サイズから iPhone 12〜14 世代の 6.1 インチ機とみられる (機種名はページからは取れない)。2026-12-12 にプレビューで計測。

API: `ImageDecoder` 以外 (`VideoDecoder` / `VideoEncoder` / `VideoFrame` / `EncodedVideoChunk` / `AudioDecoder` / `OffscreenCanvas` / `requestVideoFrameCallback`) はすべてある。

`isConfigSupported`: H.264 (Baseline / Main / High、1080p まで)、HEVC (1080p まで)、VP8、VP9 (1080p まで) は true、AV1 は false。`hardwareAcceleration` の 3 つの値で結果はすべて同じ。

| 映像  | 出力      | 1 フレームの遅延 (平均 / p95 / 最大) | スループット |
| ----- | --------- | ------------------------------------ | ------------ |
| H.264 | 120 / 120 | 1.3 / 2 / 5 ms                       | 1165 fps     |
| HEVC  | 120 / 120 | 1.2 / 2 / 6 ms                       | 1579 fps     |
| VP8   | 120 / 120 | 1.2 / 7 / 9 ms                       | 727 fps      |
| VP9   | 120 / 120 | 0.9 / 1 / 4 ms                       | 1644 fps     |
| AV1   | —         | `isConfigSupported` が false         | —            |

遅延の値が整数に寄っているので、`performance.now()` の分解能は 1 ms 程度とみられる。

同期再生の試験 (H.264、360 フレーム):

| 項目                     | 値                                  |
| ------------------------ | ----------------------------------- |
| 描いた / 飛ばした        | 344 / 16                            |
| 1 フレーム以上遅れた     | 0                                   |
| デコード待ちになった描画 | 0                                   |
| 予定時刻からの遅れ       | 平均 14.1 ms / p95 16.5 / 最大 16.6 |
| rAF の間隔               | 平均 16.6 ms / p95 17 / 最大 37     |
| バックグラウンドに回った | 0                                   |

デコードは 1 フレーム 16.7 ms に対して十分速く、先読みも切れなかった。rAF はほぼ 60Hz で、ときどき 1 回分抜ける。飛ばしたフレームは「実機で見えた落とし穴」のとおり、描くフレームの選び方で減らせる見込み。

## 実機で確かめること

プレビュー URL の `/check/webcodecs` を開いて結果を JSON でコピーし、上の「実機の結果」に追記する。

- [x] iPhone で H.264 のデコードが 120 / 120 出るか、1 フレームの遅延とスループット (Safari 27.2 の 1 台)
- [ ] iPhone の古い世代 (iOS 17 / 18) でも同じか
- [x] iPhone で `isConfigSupported` が `hardwareAcceleration` の値によって変わるか (変わらなかった)
- [ ] iPhone 15 Pro 以降で AV1 が使えるか (15 Pro より前とみられる機種では使えなかった)
- [x] 同期再生の試験で「1 フレーム以上遅れた」「デコード待ち」が 0 になるか (0 だった。飛ばしたフレームは 16 / 360)
- [ ] 「半フレーム足して選ぶ」に直したとき、飛ばしたフレームが減るか
- [ ] ProMotion の機種で rAF の間隔が 16.7 ms のままか
- [ ] 試験中にホーム画面へ戻って復帰したとき、デコーダーがどうなるか (エラーになるか、そのまま続くか)
- [ ] ロックダウンモードの iPhone で `VideoDecoder` が消えるか
- [ ] Android Chrome (ミドルレンジ機) で同じ結果
- [ ] 2 台以上を並べたときの実際のずれ (時計合わせと組み合わせて別途)
