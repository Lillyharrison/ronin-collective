import { describe, it, expect, vi } from "vitest";
import { attachViewportReanchor } from "./useViewportReanchor";

describe("attachViewportReanchor", () => {
  it("does nothing without visualViewport", () => {
    const win = { visualViewport: undefined, addEventListener: vi.fn() } as unknown as Window;
    const off = attachViewportReanchor(document.createElement("nav"), win);
    expect(win.addEventListener).not.toHaveBeenCalled();
    expect(() => off()).not.toThrow();
  });
  it("removes its listeners on cleanup", () => {
    const vv = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
    const win = { visualViewport: vv, addEventListener: vi.fn(), removeEventListener: vi.fn() } as unknown as Window;
    const off = attachViewportReanchor(document.createElement("nav"), win);
    off();
    expect(vv.removeEventListener).toHaveBeenCalledWith("resize", vv.addEventListener.mock.calls[0][1]);
    expect(win.removeEventListener).toHaveBeenCalledWith("orientationchange", (win.addEventListener as any).mock.calls[0][1]);
  });
});
