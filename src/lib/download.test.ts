import { describe, expect, it } from "vitest";
import { dataUrlToBlob } from "./download";

describe("data url download helper", () => {
  it("converts base64 data urls into blobs with the right mime type", async () => {
    const pdf = dataUrlToBlob("data:application/pdf;base64,aGVsbG8=");
    expect(pdf.type).toBe("application/pdf");
    expect(await pdf.text()).toBe("hello");
  });

  it("converts plain (non-base64) data urls", async () => {
    const txt = dataUrlToBlob("data:text/plain;charset=utf-8,Hola%20mundo");
    expect(txt.type).toBe("text/plain");
    expect(await txt.text()).toBe("Hola mundo");
  });
});
