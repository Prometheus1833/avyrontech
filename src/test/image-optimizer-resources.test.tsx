import { fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ImageOptimizer from "../features/produse/source/ImageOptimizer";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("releases decoded bitmaps and removes download URLs after replacement and unmount", async () => {
  const close = vi.fn();
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({width:160,height:90,close})));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({drawImage:vi.fn()} as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(callback => callback(new Blob(["data"],{type:"image/webp"})));
  const revoke = vi.fn();
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = vi.fn().mockReturnValueOnce("blob:first").mockReturnValueOnce("blob:second");
    static revokeObjectURL = revoke;
  });
  const view = render(<ImageOptimizer />);
  const input = view.container.querySelector("input")!;
  for (const name of ["one.png","two.png"]) {
    fireEvent.change(input, {target:{files:[new File(["pixels"],name,{type:"image/png"})]}});
    await waitFor(() => expect(view.container.querySelector("a")?.download).toBe(name.replace(".png",".webp")));
  }
  expect(revoke).toHaveBeenCalledWith("blob:first");
  view.unmount();
  expect(revoke).toHaveBeenCalledWith("blob:second");
  expect(close).toHaveBeenCalledTimes(2);
});
