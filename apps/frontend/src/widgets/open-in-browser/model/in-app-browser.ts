export type InAppBrowser = { os: "ios" | "android"; app: "x" | "other" };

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
  return { app: userAgent.includes("Twitter") ? "x" : "other", os };
};

export const externalBrowserHref = (os: InAppBrowser["os"], url: URL) =>
  os === "ios"
    ? `x-safari-${url.href}`
    : `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;end`;
