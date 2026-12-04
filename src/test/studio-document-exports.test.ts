// @vitest-environment node
import {parseServiceDocument} from "@/features/avyStudio/serviceDocuments";
import {expect,it} from "vitest";
import {strFromU8,unzipSync} from "fflate";
import {additionalDocumentFile} from "@/features/avyStudio/documentExports";

it("packages the book in reading order with navigation, escaped text and a stored mimetype",async()=>{
  const file=additionalDocumentFile({service:"carti-personalizate-copii",version:1,title:"Ana & Leo",entries:[["Grădina","O frunză <roșie>","Deseneaz-o"],["Drumul","La apus",""]]},"ro");
  const bytes=new Uint8Array(await file.arrayBuffer());expect(file.type).toBe("application/epub+zip");
  expect(bytes[8]).toBe(0);
  expect(strFromU8(bytes.slice(30,38))).toBe("mimetype");
  const files=unzipSync(bytes);
  expect(strFromU8(files.mimetype)).toBe("application/epub+zip");
  expect(strFromU8(files["Book/package.opf"])).toContain('<itemref idref="chapter-1"/><itemref idref="chapter-2"/>');
  expect(strFromU8(files["Book/contents.xhtml"])).toContain('href="chapter-2.xhtml"');
  expect(strFromU8(files["Book/chapter-1.xhtml"])).toContain("O frunză &lt;roșie&gt;");
});
it("exports register cells as literal spreadsheet text",async()=>{
  const file=additionalDocumentFile({service:"pasaport-auto",version:1,title:"Istoric",entries:[["=SUM(1,2)","2027","A, B","Filtre"]]},"en");
  expect(await file.text()).toContain('"\'=SUM(1,2)","2027","A, B","Filtre"');
});
it("keeps all designated contacts in a phone-readable file",async()=>{
  const file=additionalDocumentFile({service:"card-digital-urgenta",version:1,title:"Excursie",entries:[["Ana","+40 700 000 000","Română","Prima"],["Dan","La recepție","English","Rezervă"]]},"ro");
  const text=await file.text();expect(text.match(/BEGIN:VCARD/g)).toHaveLength(2);expect(text).toContain("TEL:+40700000000");expect(text).toContain("NOTE:La recepție");
});

it("preserves chapter images through JSON and EPUB and excludes non-album services",async()=>{
  const jpeg = btoa(String.fromCharCode(255,216,255,224,0,16,12,255,217));
  const source = {version:1,service:"cadouri-digitale",title:"Album",entries:[["Prima","Mesaj","Ana"],["A doua","",""]],photos:[null,jpeg]};
  const restored = parseServiceDocument(JSON.stringify(source),"cadouri-digitale");
  const files=unzipSync(new Uint8Array(await additionalDocumentFile(restored,"ro").arrayBuffer()));
  expect(files["Book/chapter-1.jpg"]).toBeUndefined();
  expect(files["Book/chapter-2.jpg"]).toEqual(Uint8Array.from(atob(jpeg),char=>char.charCodeAt(0)));
  expect(strFromU8(files["Book/chapter-2.xhtml"])).toContain('src="chapter-2.jpg"');
  expect(strFromU8(files["Book/package.opf"])).toContain('media-type="image/jpeg"');
  for(const photos of [[jpeg],["https://example.test/a.jpg",null],["/9j/bad=tail",null]]) {
    expect(()=>parseServiceDocument(JSON.stringify({...source,photos}),"cadouri-digitale")).toThrow();
  }
  expect(()=>parseServiceDocument(JSON.stringify({...source,service:"card-digital-urgenta",entries:[["a","b","c","d"]],photos:[jpeg]}),"card-digital-urgenta")).toThrow();
});
