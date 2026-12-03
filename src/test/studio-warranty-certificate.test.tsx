import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProductPassport from "../features/avyStudio/ProductPassport";
import { FreeExportContext } from "../features/avyStudio/freeExportContext";

vi.mock("../features/avyStudio/SmartLink", () => ({
  SmartLink: ({ source }: { source: { content: string } }) =>
    <output data-testid="qr-source">{source.content}</output>,
}));

afterEach(cleanup);

async function readFile(blob: Blob): Promise<string> {
  const reader = new FileReader();
  return new Promise((resolve, reject) => {
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

describe("private warranty certificate", () => {
  it.each([true, false])("exports a standalone certificate and isolates the holder (ro=%s)", async ro => {
    const deliver = vi.fn<(name: string, file: Blob) => void>();
    const page = render(<FreeExportContext.Provider value={deliver}>
      <ProductPassport ro={ro} />
    </FreeExportContext.Provider>);
    const details = page.container.querySelector("details")!;
    details.open = true;
    const warranty = within(details);
    const button = warranty.getByRole("button");
    const fill = (label: string, value: string) =>
      fireEvent.change(warranty.getByLabelText(label), { target: { value } });
    fill(ro ? "Produs și model" : "Product and model", "Model A");
    fill(ro ? "Emitent" : "Issuer", "Example Co");
    fill(ro ? "Beneficiar" : "Warranty holder", "Customer <A>");
    fill(ro ? "Data achiziției" : "Purchase date", "2026-12-02");
    fill(ro ? "Durata garanției" : "Warranty duration", "24");
    const terms = ro ? "Condițiile garanției" : "Warranty terms";
    fill(terms, "   ");
    expect(button).toBeDisabled();
    fill(terms, "A & B\n<script>example</script>");
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(deliver).toHaveBeenCalledTimes(1);
    const [filename, file] = deliver.mock.calls[0];
    expect(filename).toBe(ro ? "certificat-garantie.html" : "warranty-certificate.html");
    const doc = new DOMParser().parseFromString(await readFile(file), "text/html");
    expect(doc.documentElement.lang).toBe(ro ? "ro" : "en");
    expect(Array.from(doc.querySelectorAll("dd"), el => el.textContent)).toEqual([
      "Model A", "Example Co", "Customer <A>", "2026-12-02", "24", "A & B\n<script>example</script>",
    ]);
    expect(doc.querySelector("script")).toBeNull();
    fill(ro ? "Număr de serie (opțional)" : "Serial number (optional)", "00019");
    fireEvent.click(button);
    expect(await readFile(deliver.mock.calls[1][1])).toContain("<dd>00019</dd>");

    fireEvent.change(page.getByLabelText(ro ? /Denumirea produsului/ : /Product name/), {
      target: { value: "Public product" },
    });
    expect(page.container.querySelector("article")?.textContent).not.toContain("Customer");
    expect(page.getByTestId("qr-source").textContent).not.toContain("Customer");
    fireEvent.click(page.getByRole("button", { name: /JSON-LD/ }));
    const data = await readFile(deliver.mock.calls[2][1]);
    expect(JSON.parse(data).name).toBe("Public product");
    expect(data).not.toContain("Customer");

    fireEvent.click(page.getByRole("button", {
      name: ro ? "Descarcă pașaportul HTML" : "Download HTML passport",
    }));
    const passport = new DOMParser().parseFromString(await readFile(deliver.mock.calls[3][1]), "text/html");
    expect(passport.body.textContent).toContain("Public product");
    expect(passport.body.textContent).not.toContain("Customer");
    expect(passport.body.textContent).not.toContain("00019");
  });
});

describe("local service request", () => {
  it.each([true, false])("exports the request separately from the certificate and QR source (ro=%s)", async ro => {
    const deliver = vi.fn<(name: string, file: Blob) => void>();
    const page = render(<FreeExportContext.Provider value={deliver}>
      <ProductPassport ro={ro} />
    </FreeExportContext.Provider>);
    const details = page.getByText(ro ? "Solicitare de service" : "Service request", {selector: "summary"}).closest("details")!;
    details.open = true;
    const request = within(details);
    const fill = (label: string, value: string) =>
      fireEvent.change(request.getByLabelText(label), {target: {value}});
    fill(ro ? "Produs și model" : "Product and model", "Model A");
    fill(ro ? "Emitent" : "Issuer", "Example Co");
    fill(ro ? "Beneficiar" : "Warranty holder", "Customer B");
    fill(ro ? "Data solicitării" : "Request date", "2026-12-03");
    const issue = ro ? "Problema observată" : "Observed problem";
    fill(issue, "   ");
    const download = request.getByRole("button");
    expect(download).toBeDisabled();
    fill(issue, "Panel <A>\nLoose hinge");
    fireEvent.click(download);
    expect(deliver).toHaveBeenCalledTimes(1);
    const [filename, file] = deliver.mock.calls[0];
    expect(filename).toBe(ro ? "solicitare-service.html" : "service-request.html");
    const doc = new DOMParser().parseFromString(await readFile(file), "text/html");
    expect(doc.documentElement.lang).toBe(ro ? "ro" : "en");
    expect(Array.from(doc.querySelectorAll("dd"), el => el.textContent)).toEqual([
      "Model A", "Example Co", "Customer B", "2026-12-03", "Panel <A>\nLoose hinge",
    ]);
    const cert = page.getByText(ro ? "Certificat de garanție" : "Warranty certificate", {selector: "summary"}).closest("details")!;
    cert.open = true;
    expect(within(cert).getByLabelText(ro ? "Beneficiar" : "Warranty holder")).toHaveValue("");
    expect(within(cert).getByRole("button")).toBeDisabled();
    expect(page.getByTestId("qr-source")).not.toHaveTextContent("Loose hinge");
    expect(page.container.querySelector("article")).not.toHaveTextContent("Customer B");
  });
});
