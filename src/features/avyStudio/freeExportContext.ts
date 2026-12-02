import { createContext, useContext } from "react";

type ExportFile = (name:string, blob:Blob)=>void;
export const FreeExportContext = createContext<ExportFile>(()=>{throw Error("Studio export provider required");});
export const useFreeExport = ()=>useContext(FreeExportContext);
