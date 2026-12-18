type WhepOptions = {
  url: URL;
  token: string;
  onEnded: () => void;
};

export type WhepSession = { stream: MediaStream; close: () => void };

const ICE_GATHERING_TIMEOUT_MS = 2000;
const TRACK_TIMEOUT_MS = 15_000;

const waitForIceGathering = async (pc: RTCPeerConnection) => {
  if (pc.iceGatheringState === "complete") {
    return;
  }
  const listening = new AbortController();
  const { signal } = listening;
  try {
    await new Promise<void>((resolve) => {
      pc.addEventListener(
        "icegatheringstatechange",
        () => {
          if (pc.iceGatheringState === "complete") {
            resolve();
          }
        },
        { signal },
      );
      AbortSignal.timeout(ICE_GATHERING_TIMEOUT_MS).addEventListener(
        "abort",
        () => {
          resolve();
        },
        { signal },
      );
    });
  } finally {
    listening.abort();
  }
};

export const openWhepStream = async ({
  url,
  token,
  onEnded,
}: WhepOptions): Promise<WhepSession> => {
  const pc = new RTCPeerConnection({ bundlePolicy: "max-bundle" });
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  let resource: URL | null = null;
  const listening = new AbortController();
  const { signal } = listening;
  let closed = false;
  const close = () => {
    if (closed) {
      return;
    }
    closed = true;
    listening.abort();
    pc.close();
    if (resource) {
      fetch(resource, { headers, method: "DELETE" }).catch(() => {});
    }
  };

  try {
    pc.addTransceiver("video", { direction: "recvonly" });
    const track = new Promise<MediaStreamTrack>((resolve, reject) => {
      pc.addEventListener(
        "track",
        (event) => {
          resolve(event.track);
        },
        { once: true, signal },
      );
      AbortSignal.timeout(TRACK_TIMEOUT_MS).addEventListener(
        "abort",
        () => {
          reject(new Error("No video arrived over WebRTC"));
        },
        { signal },
      );
    });

    await pc.setLocalDescription(await pc.createOffer());
    await waitForIceGathering(pc);
    const response = await fetch(url, {
      body: pc.localDescription?.sdp,
      headers: { ...headers, "Content-Type": "application/sdp" },
      method: "POST",
    });
    if (response.status !== 201) {
      throw new Error(`The WHEP endpoint answered ${response.status}`);
    }
    const location = response.headers.get("Location");
    resource = location ? new URL(location, url) : null;
    await pc.setRemoteDescription({ sdp: await response.text(), type: "answer" });

    pc.addEventListener(
      "connectionstatechange",
      () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          onEnded();
        }
      },
      { signal },
    );
    const stream = new MediaStream([await track]);
    return { close, stream };
  } catch (error) {
    close();
    throw error;
  }
};
