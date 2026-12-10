import {
  renderToReadableStream,
  createTemporaryReferenceSet,
  decodeReply,
  loadServerAction,
  decodeAction,
  decodeFormState,
} from "@vitejs/plugin-rsc/rsc/server";

import { Root } from "#/root.tsx";

import { parseRenderRequest } from "./request.tsx";

import type { ReactFormState } from "react-dom/client";

// The schema of payload which is serialized into RSC stream on rsc environment
// And deserialized on ssr/client environments.
export type RscPayload = {
  // This demo renders/serializes/deserializes the entire root HTML element
  // But this mechanism can be changed to render/fetch different parts of components
  // Based on your own route conventions.
  root: React.ReactNode;
  // Server action return value of non-progressive enhancement case
  returnValue?: { ok: boolean; data: unknown };
  // Server action form state (e.g. useActionState) of progressive enhancement case
  formState?: ReactFormState;
};

// The plugin assumes by default that the `rsc` entry has a default export of a request handler.
// However, server entries can be executed differently by registering your own server handler.
export default { fetch: handler };

async function handler(request: Request): Promise<Response> {
  // Differentiate RSC, SSR, action, etc.
  const renderRequest = parseRenderRequest(request);
  request = renderRequest.request;

  // Handle server function request
  let returnValue: RscPayload["returnValue"] | undefined;
  let formState: ReactFormState | undefined;
  let temporaryReferences: unknown | undefined;
  let actionStatus: number | undefined;
  if (renderRequest.isAction) {
    if (renderRequest.actionId) {
      // Action is called via `ReactClient.setServerCallback`.
      const contentType = request.headers.get("content-type");
      const body = contentType?.startsWith("multipart/form-data")
        ? await request.formData()
        : await request.text();
      temporaryReferences = createTemporaryReferenceSet();
      const args = await decodeReply(body, { temporaryReferences });
      const action = await loadServerAction(renderRequest.actionId);
      try {
        const data = await action(...args);
        returnValue = { data, ok: true };
      } catch (error) {
        returnValue = { ok: false, data: error };
        actionStatus = 500;
      }
    } else {
      // Otherwise server function is called via `<form action={...}>`
      // Before hydration (e.g. when javascript is disabled).
      // Aka progressive enhancement.
      const formData = await request.formData();
      const decodedAction = await decodeAction(formData);
      try {
        const result = await decodedAction();
        formState = await decodeFormState(result, formData);
      } catch {
        // There's no single general obvious way to surface this error,
        // So explicitly return classic 500 response.
        return new Response("Internal Server Error: server action failed", {
          status: 500,
        });
      }
    }
  }

  // Serialization from React VDOM tree to RSC stream.
  // We render RSC stream after handling server function request
  // So that new render reflects updated state from server function call
  // To achieve single round trip to mutate and fetch from server.
  const rscPayload: RscPayload = {
    formState,
    returnValue,
    root: <Root />,
  };
  const rscOptions = { temporaryReferences };
  const rscStream = renderToReadableStream<RscPayload>(rscPayload, rscOptions);

  // Respond RSC stream without HTML rendering as decided by `RenderRequest`
  if (renderRequest.isRsc) {
    return new Response(rscStream, {
      headers: {
        "content-type": "text/x-component;charset=utf-8",
      },
      status: actionStatus,
    });
  }

  // Delegate to SSR environment for html rendering.
  // The plugin provides `loadModule` helper to allow loading SSR environment entry module
  // In RSC environment. however this can be customized by implementing own runtime communication
  // E.g. `@cloudflare/vite-plugin`'s service binding.
  const ssrEntryModule = await import.meta.viteRsc.loadModule<typeof import("./entry.ssr.tsx")>(
    "ssr",
    "index",
  );
  const ssrResult = await ssrEntryModule.renderHTML(rscStream, {
    formState,
    // Allow quick simulation of javascript disabled browser
    debugNojs: renderRequest.url.searchParams.has("__nojs"),
  });

  // Respond html
  return new Response(ssrResult.stream, {
    headers: {
      "Content-type": "text/html",
    },
    status: ssrResult.status,
  });
}

if (import.meta.hot) {
  import.meta.hot.accept();
}
