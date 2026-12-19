import { describe, expect, it } from "vitest";

import {
  externalBrowserHref,
  inAppBrowserOf,
} from "#/widgets/open-in-browser/model/in-app-browser.ts";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";

describe("inAppBrowserOf", () => {
  it("X の iOS アプリ内ブラウザを見分ける", () => {
    expect(inAppBrowserOf(`${IPHONE} Mobile/15E148 Twitter for iPhone/11.20`)).toEqual({
      app: "x",
      os: "ios",
    });
  });

  it("Android の Instagram を見分ける", () => {
    expect(
      inAppBrowserOf(
        "Mozilla/5.0 (Linux; Android 15; Pixel 9 Build/AP4A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36 Instagram 400.0.0.0.0 Android",
      ),
    ).toEqual({ app: "other", os: "android" });
  });

  it("LINE を見分ける", () => {
    expect(inAppBrowserOf(`${IPHONE} Mobile/15E148 Safari Line/15.1.0`)).toEqual({
      app: "line",
      os: "ios",
    });
  });

  it("Safari と PC のブラウザは対象にしない", () => {
    expect(inAppBrowserOf(`${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`)).toBeNull();
    expect(
      inAppBrowserOf(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
      ),
    ).toBeNull();
  });
});

describe("externalBrowserHref", () => {
  const url = new URL("https://tidy.stream/puzzles/1234?x=1");

  it("iOS は Safari を開く URL、Android は intent の URL にする", () => {
    expect(externalBrowserHref({ app: "other", os: "ios" }, url)).toBe(
      "x-safari-https://tidy.stream/puzzles/1234?x=1",
    );
    expect(externalBrowserHref({ app: "other", os: "android" }, url)).toBe(
      "intent://tidy.stream/puzzles/1234?x=1#Intent;scheme=https;end",
    );
  });

  it("LINE は openExternalBrowser=1 を付けた URL にする", () => {
    expect(externalBrowserHref({ app: "line", os: "ios" }, url)).toBe(
      "https://tidy.stream/puzzles/1234?x=1&openExternalBrowser=1",
    );
  });

  it("X はリンクを出さない", () => {
    expect(externalBrowserHref({ app: "x", os: "ios" }, url)).toBeNull();
  });
});
