export type InAppBrowser = { os: "ios" | "android"; app: "x" | "line" | "other" };

export const inAppBrowserOf = (userAgent: string): InAppBrowser | null => {
  const os = /iPhone|iPad|iPod/.test(userAgent)
    ? "ios"
    : userAgent.includes("Android")
      ? "android"
      : null;
  if (
    os === null ||
    !/Line\/|Twitter|FBAN|FBAV|FB_IAB|Instagram|MicroMessenger|TikTok|musical_ly|LinkedIn|Snapchat|Telegram|Threads|Barcelona|WhatsApp/i.test(
      userAgent,
    )
  ) {
    return null;
  }
  return {
    app: userAgent.includes("Twitter") ? "x" : userAgent.includes("Line/") ? "line" : "other",
    os,
  };
};

export const lineExternalUrl = (url: URL) => {
  const external = new URL(url);
  external.searchParams.set("openExternalBrowser", "1");
  return external;
};

export const externalBrowserHref = ({ app, os }: InAppBrowser, url: URL) =>
  app === "x"
    ? null
    : app === "line"
      ? lineExternalUrl(url).href
      : os === "ios"
        ? `x-safari-${url.href}`
        : `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;end`;
