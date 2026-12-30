import { colord } from "colord";
import { applyScheme, schemeFromSeed } from "@/lib/seed";
import type { Project } from "@/lib/types";
import { isFree, placeFree, styleAt } from "./freePlace";
import { bpOfWidth, currentPage, useStore } from "@/lib/store";
import { findNode, walk } from "@/lib/tree";
import type { Page, Transition } from "@/lib/types";

// Seed a missing breakpoint from the live positions. Keep manual overrides on return.
export function reflow(page:Page,device:NonNullable<Page["device"]>){
  const from=bpOfWidth(useStore.getState().width);
  const to=device==="phone"?"base":"lg";
  if(from===to)return;
  const doc=document.querySelector<HTMLIFrameElement>('[data-testid="canvas-frame"]')?.contentDocument;
  const width=device==="phone"?412:1280;
  const measured=new Map(Array.from(doc?.querySelectorAll<HTMLElement>("[data-wb-id]")??[],el=>[el.dataset.wbId,el]));
  walk(page.root,(n,_,parent)=>{
    if(!parent || n.props.locked || !isFree(n,from) || n.styles[to]?.position || n.props.part==="nav" || n.props.part==="bar" || n.props.part==="rail")return;
    const el=measured.get(n.id);
    if(!el || !el.parentElement?.clientWidth)return;
    const host=el.parentElement.clientWidth;
    const w=Math.min(width,el.offsetWidth);
    const x=Math.max(0,Math.min(1,el.offsetLeft/Math.max(1,host-el.offsetWidth)));
    const rail=device==="desktop" && parent.children.some(c=>c.props.part==="nav" || c.props.part==="rail")?88:0;
    const left=Math.max(0,Math.min(width-w,rail+x*(width-rail-w)));
    placeFree(n,to,100*left/width,el.offsetTop);
    if(styleAt(parent,from,"position")==="relative") (parent.styles[to]??={}).position="relative";
  });
}

let accentScheme:ReturnType<typeof schemeFromSeed>|undefined;
export function previewColors(project:Project){
  if(!project.dynamicColor || !CSS.supports("color","AccentColor"))return project;
  if(!accentScheme){
    const sample=document.createElement("span");
    sample.style.color="AccentColor";
    document.body.append(sample);
    const seed=colord(getComputedStyle(sample).color);
    sample.remove();
    if(!seed.isValid())return project;
    accentScheme=schemeFromSeed(seed.toHex());
  }
  return {...project,tokens:{...project.tokens,colors:applyScheme(project.tokens.colors,accentScheme)}};
}

export function prototypeCss(page:Page,play:boolean) {
  if(!page.device) return "";
  const phone=page.device==="phone";
  const h=phone?892:800;
  let css=".wb-page { min-height:"+Math.round(h*(page.length??1))+"px !important; }";
  walk(page.root,n=>{
    if(!/^[a-zA-Z0-9_-]+$/.test(n.id)) return;
    const kind=n.props.part;
    if(kind!=="bar" && kind!=="nav" && kind!=="rail") return;
    const rail=kind!=="bar"&&!phone;
    const top=kind==="bar";
    const pin=play?"fixed":"absolute";
    const edge=rail?"top:0!important;height:100%!important;width:88px!important;flex-direction:column!important":
      (top?"top:0!important;bottom:auto":"bottom:0!important;min-height:0!important;top:auto")+"!important;width:100%!important;flex-direction:row!important";
    css+="[data-wb-id="+JSON.stringify(n.id)+"]{position:"+pin+"!important;left:0!important;max-width:none!important;z-index:10;"+edge+"}";
  });
  return css;
}

function motionCurve(){
  const easing=useStore.getState().project.tokens.easings.find(e=>e.name==="standard")?.value;
  return easing && CSS.supports("animation-timing-function",easing) && /^(linear|ease|cubic-bezier)/.test(easing)?easing:"cubic-bezier(.2,0,0,1)";
}

export function previewController() {
  const history:{to:string;transition:Transition}[]=[];
  let pending:{transition:Transition;reverse:boolean}|undefined;
  function go(to:string,transition:Transition="none") {
    const s=useStore.getState();
    const reverse=to==="@back";
    const next=reverse?history.pop():{to,transition};
    if(!next || next.to===s.pageId || !s.project.pages.some(p=>p.id===next.to)) return;
    if(!reverse) history.push({to:s.pageId,transition});
    pending={transition:next.transition,reverse};
    s.setPage(next.to);
  }
  function tap(target:Element){
    const s=useStore.getState();
    const root=currentPage(s).root;
    for(let el:Element|null=target;el;el=el.parentElement){
      const id=el.getAttribute("data-wb-id");
      const n=id && findNode(root,id);
      if(n && (n.props.back||n.props.pageId)){
        go(n.props.back?"@back":n.props.pageId!,n.props.transition);
        return true;
      }
    }
    return false;
  }
  function listen(d:Document){
    let start:{x:number;y:number;time:number}|undefined;
    d.addEventListener("pointerdown",e=>{
      start=useStore.getState().play && e.isPrimary && !(e.target as Element).closest("input,textarea,select,[role=slider]") ? {x:e.clientX,y:e.clientY,time:e.timeStamp}:undefined;
    });
    d.addEventListener("pointercancel",()=>{start=undefined});
    d.addEventListener("pointerup",e=>{
      if(!start || !useStore.getState().play) return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y,ms=e.timeStamp-start.time;
      start=undefined;
      if(ms>850 || Math.max(Math.abs(dx),Math.abs(dy))<60) return;
      const dir=Math.abs(dx)>Math.abs(dy)?dx>0?"right":"left":dy>0?"down":"up";
      const trigger=currentPage(useStore.getState()).swipes?.[dir];
      if(trigger){
        const block=(event:Event)=>{event.preventDefault();event.stopImmediatePropagation()};
        d.addEventListener("click",block,{capture:true,once:true});
        setTimeout(()=>d.removeEventListener("click",block,true),250);
        go(trigger.to,trigger.transition);
      }
    });
  }
  function render(d:Document,play:boolean){
    if(!play){history.length=0;pending=undefined;return}
    if(!pending)return;
    d.defaultView?.scrollTo(0,0);
    const {transition:t,reverse}=pending;
    pending=undefined;
    if(t==="none"||d.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const sign=reverse?-1:1;
    const transform=t==="expand"?"scale("+(reverse?1.12:0.85)+")":
      t==="fade"?"none":t==="left"||t==="right"?"translateX("+sign*(t==="left"?100:-100)+"%)":
      "translateY("+sign*(t==="up"?100:-100)+"vh)";
    d.body.animate([{transform,opacity:t==="expand"||t==="fade"?0:1},{transform:"none",opacity:1}],
      {duration:360,easing:motionCurve()});
  }
  return {go,tap,listen,render};
}
