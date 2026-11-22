import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ja } from "../lib/copy/ja";

const fixture = vi.hoisted(() => ({ session: {} as Record<string, unknown> }));
vi.mock("@/lib/realtime/use-room", () => ({ useRoom: () => fixture.session }));
import { RoomLobby } from "./room-lobby";

const room = {
  id: "00000000-0000-4000-8000-000000000001", pin: "7303", teacher_name: null,
  status: "open", guest_view: { kind: "lobby" }, view_seq: 0,
};
function render(role: "sensei" | "seito" = "sensei") {
  return renderToStaticMarkup(createElement(RoomLobby, { roomId: room.id, role }));
}
beforeEach(() => {
  fixture.session = { room: null, view: null, hostState: null, peer: false, ready: false, error: null, noMore: false };
});
describe("teacher room setup transition", () => {
  it("never flashes the PIN while room data arrives before the private host snapshot", () => {
    fixture.session.room = room; fixture.session.view = { kind: "lobby" };
    const html = render();
    expect(html).toContain(ja.room.loading);
    expect(html).not.toContain(room.pin);
    expect(html).not.toContain(ja.room.tellSeito);
    expect(html).not.toContain(ja.room.waitingForSeito);
  });
  it("shows name entry after lobby restoration, without a PIN or waiting panel", () => {
    fixture.session.room = room; fixture.session.hostState = { stage: "lobby" };
    const html = render();
    expect(html).toContain(ja.room.nameTitle);
    expect(html).not.toContain(room.pin);
    expect(html).not.toContain(ja.room.tellSeito);
  });
  it("shows the PIN only after the teacher has saved a name", () => {
    fixture.session.room = { ...room, teacher_name: "佐藤" }; fixture.session.hostState = { stage: "lobby" };
    const html = render();
    expect(html).toContain(ja.room.tellSeito);
    expect(html).toContain(room.pin);
    expect(html).not.toContain(ja.room.nameTitle);
  });
  it("still renders closed rooms and learner waiting screens without a host snapshot", () => {
    fixture.session.room = { ...room, status: "closed" };
    expect(render()).toContain(ja.ended.title);
    fixture.session.room = { ...room, teacher_name: "佐藤" };
    expect(render("seito")).toContain("佐藤先生がゲームを選んでいます");
  });
});
