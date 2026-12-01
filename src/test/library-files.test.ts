// @vitest-environment node
import {describe,expect,it} from "vitest";
import {unzipSync,strFromU8} from "fflate";
import {libraryFile} from "@/features/produse/lib/libraryFiles";

describe("standalone library downloads",()=>{
  it("includes each editable mark and a local preview",async()=>{
    const file=libraryFile("kit-monograme",true);
    const entries=unzipSync(new Uint8Array(await file.arrayBuffer()));
    const marks=Object.keys(entries).filter(name=>name.endsWith(".svg"));
    expect(marks).toHaveLength(48);
    const page=strFromU8(entries["index.html"]);
    for(const mark of marks) expect(page).toContain(mark);
  });
  it.each(["ghid-performanta-web","declaratie-accesibilitate"])("exports both languages of %s", async slug=>{
    const ro=libraryFile(slug,true), en=libraryFile(slug,false);
    expect(ro.name).toBe(slug+"-ro.md");
    expect(await ro.text()).not.toBe(await en.text());
    expect(await en.text()).toMatch(/^# /);
  });
});
