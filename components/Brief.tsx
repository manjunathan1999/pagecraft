import { useMemo, useState } from "react";
import { brief,type Language } from "@/lib/design";
import { useStore } from "@/lib/store";
import { CopyButton } from "./ui";

export function Brief(){
  const project=useStore(s=>s.project);
  const id=useStore(s=>s.pageId);
  const [language,lang]=useState<Language>("en");
  const [target,platform]=useState("Web");
  const [single,scope]=useState(false);
  const result=useMemo(()=>{
    const frame=document.querySelector<HTMLIFrameElement>('[data-testid="canvas-frame"]');
    const elements=frame?.contentDocument?.querySelectorAll<HTMLElement>("[data-wb-id]");
    const canvas=frame && elements ? {pageId:id,width:frame.clientWidth,rects:new Map(Array.from(elements,n=>[
      n.dataset.wbId!,{x:n.offsetLeft,y:n.offsetTop,w:n.offsetWidth,h:n.offsetHeight}
    ] as const))}:undefined;
    return brief(project,language,target,single?id:undefined,canvas);
  },[project,language,target,single,id]);
  const [edited,edit]=useState<{original:string;value:string}>();
  const value=edited?.original===result?edited.value:result;
  return <>
    <div className="flex flex-wrap gap-2">
      <select aria-label="Prompt language" className="ui-select" value={language} onChange={e=>lang(e.target.value as Language)}>
        <option value="en">English</option><option value="ja">日本語</option><option value="zh">中文</option><option value="ko">한국어</option>
      </select>
      <select aria-label="Platform" className="ui-select" value={target} onChange={e=>platform(e.target.value)}><option>Web</option><option>Android</option></select>
      <label><input type="checkbox" checked={single} onChange={e=>scope(e.target.checked)}/> Current screen only</label>
    </div>
    <textarea aria-label="Design prompt" className="ui-textarea min-h-24 flex-1" value={value} onChange={e=>edit({original:result,value:e.target.value})}/>
    <CopyButton text={value} label="Copy prompt"/>
  </>
}
