import { isStudioQuoteService } from "@/shared/studioQuoteServices";
import {describe,it,expect} from "vitest";
import {studioCategories} from "@/features/avyStudio/registry";
import {serviceDocuments,parseServiceDocument,documentFormat,type DocumentService} from "@/features/avyStudio/serviceDocuments";
import {publicStudioFormats} from "@/features/avyStudio/exportGuides";

describe("service documents",()=>{
  it("supplies a bilingual document and editable backup for each advertised document editor",()=>{
    const expected=studioCategories.filter(c=>c.stage==="document-editor").map(c=>c.id);
    expect(Object.keys(serviceDocuments).sort()).toEqual(expected.sort());
    for(const id of Object.keys(serviceDocuments) as DocumentService[]){
      const layout=serviceDocuments[id];
      expect(layout.document.every(Boolean)).toBe(true);
      expect(layout.fields.every(pair=>pair.length===2 && pair.every(Boolean))).toBe(true);
      const value={version:1,service:id,title:"Fișă",entries:[layout.fields.map((_,n)=>String(n))]};
      expect(parseServiceDocument(JSON.stringify(value),id)).toEqual(value);
      const expectedFormats = isStudioQuoteService(id) ? [] : ["html", "json", documentFormat(id)];
      expect(new Set(publicStudioFormats(id))).toEqual(new Set(expectedFormats));
      expect(()=>parseServiceDocument(JSON.stringify({...value,entries:[["wrong shape"]]}),id)).toThrow();
      expect(()=>parseServiceDocument(JSON.stringify({...value,service:"other"}),id)).toThrow();
    }
  });
});
