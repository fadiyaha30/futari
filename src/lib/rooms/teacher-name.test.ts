import { describe, expect, it } from "vitest";
import { TeacherName } from "./teacher-name";
import { ja } from "../copy/ja";

describe("teacher display names", () => {
  it("adds the honorific once, including when it was entered by the teacher", () => {
    for (const value of ["高橋", " 高橋先生 ", "高橋先生先生"]) {
      expect(ja.room.teacherDisplayName(TeacherName.parse(value))).toBe("高橋先生");
    }
  });
  it("preserves the chosen spelling instead of guessing kanji", () => {
    expect(TeacherName.parse("takahashi")).toBe("takahashi");
    expect(TeacherName.parse("髙橋")).toBe("髙橋");
  });
  it("rejects empty, honorific-only, oversized and control-character names", () => {
    for (const value of ["", "　 ", "先生", "あ".repeat(33), "高\n橋"]) expect(TeacherName.safeParse(value).success).toBe(false);
  });
});
