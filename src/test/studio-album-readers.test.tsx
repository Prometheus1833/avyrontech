import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import AlbumReaders from "@/features/avyStudio/AlbumReaders";
import * as access from "@/features/avyStudio/studioFetch";

afterEach(()=>{cleanup(); vi.restoreAllMocks();});

it("grants one selected revision to an account and revokes that exact grant", async () => {
  const owner=crypto.randomUUID(), reader=crypto.randomUUID(), file=crypto.randomUUID();
  const original_name="avy-document--cadouri-digitale--Familie.json";
  let granted=false;
  const mock=vi.spyOn(access,"studioFetch").mockImplementation(async (path,init)=>{
    const url=new URL(path,"https://local.test");
    expect(url.pathname).toBe("/rest/v1/avy_studio_album_readers");
    if (init.method==="POST") {
      expect(JSON.parse(String(init.body))).toEqual({reader_id:reader,file_id:file,slot:1,original_name,expected_bytes:90});
      granted=true; return new Response(null,{status:201});
    }
    if (init.method==="DELETE") {
      expect(Object.fromEntries(url.searchParams)).toEqual({owner_id:"eq."+owner,reader_id:"eq."+reader,file_id:"eq."+file});
      granted=false; return new Response(null,{status:204});
    }
    return Response.json(granted ? [{owner_id:owner,reader_id:reader,file_id:file,slot:1,original_name,expected_bytes:90,expires_at:"2027-01-01"}]:[]);
  });
  render(<AlbumReaders owner={owner} ro files={[{request_id:file,original_name,state:"ready",expected_bytes:90}]}/>);
  fireEvent.change(screen.getByLabelText("Versiunea albumului"), {target:{value:file}});
  fireEvent.change(screen.getByLabelText("Codul contului invitat"), {target:{value:owner}});
  expect(screen.getByRole("button",{name:"Acordă acces la citire"})).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Codul contului invitat"), {target:{value:reader}});
  await waitFor(()=>expect(screen.getByRole("button",{name:"Acordă acces la citire"})).toBeEnabled());
  fireEvent.click(screen.getByRole("button",{name:"Acordă acces la citire"}));
  fireEvent.click(await screen.findByRole("button",{name:"Retrage accesul"}));
  await waitFor(()=>expect(screen.queryByRole("button",{name:"Retrage accesul"})).toBeNull());
  expect(mock.mock.calls.filter(([,init])=>init.method==="POST")).toHaveLength(1);
});
