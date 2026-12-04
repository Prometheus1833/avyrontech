import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import PhysicalQualification from "@/components/dashboard/PhysicalQualification";
import { cfAuth } from "@/lib/cfAuth";

afterEach(()=>{cleanup();vi.restoreAllMocks();});

it("loads real checks on demand and records a confirmed operator decision with its original revision",async()=>{
  const checks = ["supplier","division","service","variant"].map(scope=>({scope,revision:0,decision:"pending",evidence:""}));
  const read={checks,qualified:false};
  const request = vi.spyOn(cfAuth,"request").mockResolvedValueOnce(read).mockResolvedValueOnce({ok:true}).mockResolvedValueOnce({
    ...read,checks:checks.map(c=>c.scope==="supplier"?{...c,decision:"approved",revision:1,evidence:"TEST-AGREEMENT"}:c)
  });
  const {container}=render(<PhysicalQualification row={{sku:"STUDIO",supplier:"gelato",variant_key:"mat",service:"carte-de-vizita",stage:"sample_verified",revision:7}}/>);
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(container.querySelector("summary")!);
  await screen.findByText("Aprobări pentru această configurație");
  fireEvent.change(screen.getByLabelText("Nivelul deciziei"),{target:{value:"supplier"}});
  fireEvent.change(screen.getByLabelText("Decizie",{exact:true}),{target:{value:"approved"}});
  fireEvent.change(screen.getByLabelText("Referința documentului justificativ"),{target:{value:"TEST-AGREEMENT"}});
  fireEvent.click(screen.getByLabelText(/Confirm dovezile/));
  fireEvent.click(screen.getByRole("button",{name:"Înregistrează decizia"}));
  await waitFor(()=>expect(screen.getByRole("status")).toHaveTextContent("Decizia a fost înregistrată."));
  expect(request.mock.calls[0][0]).toContain("revision=7");
  expect(JSON.parse(String(request.mock.calls[1][1]?.body))).toEqual({sku:"STUDIO",supplier:"gelato",key:"mat",revision:7,scope:"supplier",decision:"approved",expected:0,evidence:"TEST-AGREEMENT",confirmed:true});
  expect(await screen.findByText(/Furnizor · Aprobat · TEST-AGREEMENT/)).toBeVisible();
});
