import { api } from "./lib/api.ts";

export function Root() {
  return (
    <html lang="ja">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>karaokebu</title>
      </head>
      <body>
        <App />
      </body>
    </html>
  );
}

async function App() {
  const res = await api().api.hello.$get({ query: { name: "karaokebu" } });
  if (!res.ok) {
    return <p>API error: {res.status}</p>;
  }
  const { message } = await res.json();
  return <h1>{message}</h1>;
}
