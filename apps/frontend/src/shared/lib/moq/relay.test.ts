import { describe, expect, it } from "vitest";

import { relayEndpoint } from "#/shared/lib/moq/relay.ts";

describe("relayEndpoint", () => {
  it("appends the token to the relay URL as the last path segment", () => {
    expect(relayEndpoint({ relayToken: "abc", relayUrl: "https://relay.example.com" }).href).toBe(
      "https://relay.example.com/abc",
    );
    expect(
      relayEndpoint({ relayToken: "abc", relayUrl: "https://relay.example.com/moq/" }).href,
    ).toBe("https://relay.example.com/moq/abc");
  });

  it("leaves the URL as it is without a token", () => {
    expect(relayEndpoint({ relayToken: "", relayUrl: "https://relay.example.com/moq" }).href).toBe(
      "https://relay.example.com/moq",
    );
  });

  it("escapes characters that would change the path", () => {
    expect(relayEndpoint({ relayToken: "a/b?c", relayUrl: "https://relay.example.com" }).href).toBe(
      "https://relay.example.com/a%2Fb%3Fc",
    );
  });
});
