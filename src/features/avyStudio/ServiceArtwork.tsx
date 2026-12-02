import {useEffect,useRef,useState} from "react";
import "./serviceArtwork.css";

export default function ServiceArtwork({src,icon,ro}:{src:string;icon:string;ro:boolean}){
  const img=useRef<HTMLImageElement>(null);
  const [ready,setReady]=useState(false);
  useEffect(()=>{if(img.current?.complete)setReady(true);},[src]);
  return <div className="studio-artwork" data-ready={ready}>
    <img ref={img} src={src} width={720} height={480} fetchPriority="high" onLoad={()=>setReady(true)} onError={()=>setReady(true)} alt="" className="studio-artwork-image"/>
    {!ready && <div className="studio-artwork-loading" role="status"><img src={icon} width={42} height={42} alt=""/><span>{ro?"Se încarcă previzualizarea…":"Loading preview…"}</span></div>}
  </div>;
}
