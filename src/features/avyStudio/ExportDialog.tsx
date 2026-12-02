import type {ReactNode} from "react";
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "@/components/ui/dialog";

export default function ExportDialog({onClose,title,description,children}:{
  onClose:()=>void; title:string; description:string; children:ReactNode;
}) {
  return <Dialog open onOpenChange={open=>{if(!open)onClose();}}>
    <DialogContent>
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription>{description}</DialogDescription>
      {children}
    </DialogContent>
  </Dialog>;
}
