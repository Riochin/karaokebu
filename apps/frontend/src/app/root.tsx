import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/700.css";

import "#/shared/styles/tokens.css";
import "#/app/styles/global.css";
import faviconUrl from "#/app/favicon.png";
import { FluidBackdrop } from "#/shared/ui/index.ts";

import type { Route } from "./+types/root";

export const links: Route.LinksFunction = () => [
  { href: faviconUrl, rel: "icon", type: "image/png" },
];

export const Layout = ({ children }: { children: React.ReactNode }) => (
  <html lang="en">
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      <Meta />
      <Links />
    </head>
    <body>
      <FluidBackdrop />
      {children}
      <ScrollRestoration />
      <Scripts />
    </body>
  </html>
);

const App = () => <Outlet />;

export default App;

export const ErrorBoundary = ({ error }: Route.ErrorBoundaryProps) => {
  if (isRouteErrorResponse(error)) {
    return (
      <main>
        <h1>{error.status}</h1>
        <p>{error.statusText}</p>
      </main>
    );
  }
  return (
    <main>
      <h1>Error</h1>
      <p>
        {import.meta.env.DEV && error instanceof Error ? error.message : "Something went wrong"}
      </p>
    </main>
  );
};
