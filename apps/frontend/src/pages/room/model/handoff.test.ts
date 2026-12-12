import { describe, expect, it } from "vitest";

import {
  beginHandoff,
  estimateClockOffset,
  extrapolateBall,
  observeSeq,
  receiveAck,
  receiveHandoff,
  RESEND_INTERVAL_MS,
  tickHandoff,
} from "#/pages/room/model/handoff.ts";

const ball = { vx: 100, vy: -50, x: 10, y: 20 };
const present = () => true;

describe("受け渡しの送信と確認", () => {
  it("送るたびに連番が増え、確認が来るまで送信中として保持する", () => {
    const { state, message } = beginHandoff(
      { lastSeq: 3, outgoing: null },
      {
        ball,
        localNow: 0,
        serverNow: 5000,
        to: "b",
      },
    );
    expect(message).toEqual({ handoff: { ball, sentAt: 5000, seq: 4 }, to: "b" });
    expect(state.outgoing?.to).toBe("b");
    expect(state.lastSeq).toBe(4);
  });

  it("確認が来ないと一定間隔で再送し、確認が来たら再送をやめる", () => {
    const sent = beginHandoff(
      { lastSeq: 0, outgoing: null },
      {
        ball,
        localNow: 0,
        serverNow: 0,
        to: "b",
      },
    ).state;
    expect(tickHandoff(sent, { isPresent: present, localNow: RESEND_INTERVAL_MS - 1 }).resend).toBe(
      null,
    );
    const retried = tickHandoff(sent, { isPresent: present, localNow: RESEND_INTERVAL_MS });
    expect(retried.resend?.handoff.seq).toBe(1);
    expect(
      tickHandoff(retried.state, { isPresent: present, localNow: RESEND_INTERVAL_MS + 10 }).resend,
    ).toBeNull();

    const acked = receiveAck(retried.state, { from: "b", seq: 1 });
    expect(acked.outgoing).toBeNull();
    expect(tickHandoff(acked, { isPresent: present, localNow: 10_000 }).resend).toBeNull();
  });

  it("別の端末や古い連番の確認では送信中を解除しない", () => {
    const sent = beginHandoff(
      { lastSeq: 5, outgoing: null },
      {
        ball,
        localNow: 0,
        serverNow: 0,
        to: "b",
      },
    ).state;
    expect(receiveAck(sent, { from: "c", seq: 6 }).outgoing).not.toBeNull();
    expect(receiveAck(sent, { from: "b", seq: 5 }).outgoing).not.toBeNull();
  });

  it("送り先が部屋からいなくなったらボールを取り戻す", () => {
    const sent = beginHandoff(
      { lastSeq: 0, outgoing: null },
      {
        ball,
        localNow: 0,
        serverNow: 0,
        to: "b",
      },
    ).state;
    const result = tickHandoff(sent, { isPresent: () => false, localNow: 1 });
    expect(result.reclaimed).toEqual(ball);
    expect(result.state.outgoing).toBeNull();
  });
});

describe("受け渡しの受信", () => {
  it("新しい連番なら受け取り、送り主に確認を返す", () => {
    const result = receiveHandoff(
      { lastSeq: 0, outgoing: null },
      {
        from: "a",
        handoff: { ball, sentAt: 0, seq: 1 },
      },
    );
    expect(result.accepted?.ball).toEqual(ball);
    expect(result.ack).toEqual({ seq: 1, to: "a" });
    expect(result.state.lastSeq).toBe(1);
  });

  it("再送で同じ連番が届いても、確認だけ返してボールを増やさない", () => {
    const handoff = { ball, sentAt: 0, seq: 1 };
    const first = receiveHandoff({ lastSeq: 0, outgoing: null }, { from: "a", handoff });
    const second = receiveHandoff(first.state, { from: "a", handoff });
    expect(second.accepted).toBeNull();
    expect(second.ack).toEqual({ seq: 1, to: "a" });
  });

  it("ボールが行って戻ってきた場合は、より大きい連番なので受け取る", () => {
    const sent = beginHandoff(
      { lastSeq: 0, outgoing: null },
      {
        ball,
        localNow: 0,
        serverNow: 0,
        to: "b",
      },
    );
    const acked = receiveAck(sent.state, { from: "b", seq: 1 });
    const back = receiveHandoff(acked, { from: "b", handoff: { ball, sentAt: 0, seq: 2 } });
    expect(back.accepted).not.toBeNull();
  });

  it("ほかの端末がボールを取った連番を知ったら、それ以前の受け渡しは捨てる", () => {
    const state = observeSeq({ lastSeq: 0, outgoing: null }, 7);
    const stale = receiveHandoff(state, { from: "a", handoff: { ball, sentAt: 0, seq: 6 } });
    expect(stale.accepted).toBeNull();
  });

  it("送信中のボールより新しい連番を知ったら送信中を解除する", () => {
    const sent = beginHandoff(
      { lastSeq: 0, outgoing: null },
      {
        ball,
        localNow: 0,
        serverNow: 0,
        to: "b",
      },
    ).state;
    expect(observeSeq(sent, 1).outgoing).toBeNull();
    expect(observeSeq(sent, 0).outgoing).not.toBeNull();
  });
});

describe("extrapolateBall", () => {
  it("遅延の分だけ速度方向に進める", () => {
    expect(extrapolateBall(ball, 200)).toEqual({ ...ball, x: 30, y: 10 });
  });

  it("負の遅延は 0、長すぎる遅延は上限で打ち切る", () => {
    expect(extrapolateBall(ball, -50)).toEqual(ball);
    expect(extrapolateBall(ball, 60_000)).toEqual({ ...ball, x: 110, y: -30 });
  });
});

describe("estimateClockOffset", () => {
  it("往復の中間時刻とサーバー時刻の差をずれとする", () => {
    expect(estimateClockOffset([{ receivedAt: 1100, sentAt: 1000, serverTime: 6050 }])).toBe(5000);
  });

  it("往復時間が最も短い計測を採用する", () => {
    const offset = estimateClockOffset([
      { receivedAt: 1400, sentAt: 1000, serverTime: 4300 },
      { receivedAt: 2020, sentAt: 2000, serverTime: 5010 },
      { receivedAt: 3200, sentAt: 3000, serverTime: 6000 },
    ]);
    expect(offset).toBe(3000);
  });

  it("計測がなければ null", () => {
    expect(estimateClockOffset([])).toBeNull();
  });
});
