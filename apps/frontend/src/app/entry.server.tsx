import { isbot } from "isbot";
import { renderToReadableStream } from "react-dom/server";
import { ServerRouter, type EntryContext } from "react-router";

const handleRequest = async (
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
) => {
  let status = responseStatusCode;
  let shellRendered = false;
  const body = await renderToReadableStream(
    <ServerRouter context={routerContext} url={request.url} />,
    {
      onError: (error: unknown) => {
        status = 500;
        // シェル描画前のエラーは React Router 側でログされる
        if (shellRendered) {
          console.error(error);
        }
      },
      signal: request.signal,
    },
  );
  shellRendered = true;

  // クローラーには全コンテンツの描画を待ってから返す
  const userAgent = request.headers.get("user-agent");
  if ((userAgent !== null && isbot(userAgent)) || routerContext.isSpaMode) {
    await body.allReady;
  }

  responseHeaders.set("Content-Type", "text/html");
  return new Response(body, { headers: responseHeaders, status });
};

export default handleRequest;
