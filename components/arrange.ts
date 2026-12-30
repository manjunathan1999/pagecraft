import { bpOfWidth, currentPage, useStore } from "@/lib/store";
import { findNode, findParent, wrapNodes } from "@/lib/tree";
import type { WNode } from "@/lib/types";
import { canContain } from "@/lib/types";
import { composite, locked } from "@/lib/selection";
import { joinRow } from "./magnet";
import { elOf } from "./dnd";
import { isFree, placeFree, styleAt } from "./freePlace";

export function layoutSelection(root: WNode, ids: string[], d: Document) {
  const parent = findParent(root,ids[0]);
  if (!parent || ids.some(id=>findParent(root,id)!==parent || locked(root,id))) return;
  const host = elOf(d,parent.id);
  if (!host?.clientWidth) return;
  if(ids.some(id=>!elOf(d,id))) return;
  const r = host.getBoundingClientRect();
  const items = parent.children.filter(n=>ids.includes(n.id)).map(n=>{
    const el=elOf(d,n.id)!;
    const b=el.getBoundingClientRect();
    return {id:n.id,x:b.left-r.left-host.clientLeft+host.scrollLeft,y:b.top-r.top-host.clientTop+host.scrollTop,w:b.width,h:b.height,el};
  });
  if (items.some(b=>!b.w || !b.h)) return;
  const x=Math.min(...items.map(b=>b.x)), y=Math.min(...items.map(b=>b.y));
  const w=Math.max(...items.map(b=>b.x+b.w))-x, h=Math.max(...items.map(b=>b.y+b.h))-y;
  return {items,x,y,w,h,parent,host,width:host.clientWidth};
}

export type Layout = NonNullable<ReturnType<typeof layoutSelection>>;
export function selectionHTML(layout: Layout) {
  const wrap=layout.host.ownerDocument.createElement("div");
  wrap.dataset.batch="";
  const horizontal=[...layout.items].sort((a,b)=>a.x-b.x || a.y-b.y);
  const vertical=[...layout.items].sort((a,b)=>a.y-b.y || a.x-b.x);
  for (const b of layout.items) {
    const copy=b.el.cloneNode(true) as HTMLElement;
    Object.assign(copy.style,{position:"absolute",left:b.x-layout.x+"px",top:b.y-layout.y+"px",width:b.w+"px",height:b.h+"px",margin:"0",maxWidth:"none"});
    copy.style.setProperty("--run-x",String(horizontal.indexOf(b)));
    copy.style.setProperty("--run-y",String(vertical.indexOf(b)));
    wrap.appendChild(copy);
  }
  return wrap.outerHTML;
}

export function arrange(action:"group"|"ungroup"|"front"|"back"|"tidy") {
  const s=useStore.getState();
  const root=currentPage(s).root;
  const bp=bpOfWidth(s.width);
  const ids=s.selection;
  const first=findNode(root,ids[0]);
  const d=document.querySelector<HTMLIFrameElement>('[data-testid="canvas-frame"]')?.contentDocument;
  if (!first || !d || !ids.length) return;
  const layout=layoutSelection(root,ids,d);
  if (!layout) return s.showToast("Select unlocked layers in one container","error");
  const {parent,items,x,y,w,h,width,host}=layout;
  const free=items.every(b=>isFree(findNode(root,b.id)!,bp));
  if(action==="group") {
    if(ids.length<2 || composite(parent) || parent.props.magnetic) return;
    if(!free) {
      if (items.some(b=>isFree(findNode(root,b.id)!,bp))) return s.showToast("Group flow and free layers separately");
      return s.groupSelection();
    }
    let id="";
    s.updateRoot(r=>{
      id=wrapNodes(r,ids) ?? "";
      const group=findNode(r,id);
      if(!group) return;
      group.props.composite=true;
      placeFree(group,bp,100*x/width,y);
      Object.assign(group.styles[bp]!,{width:w+"px",height:h+"px",display:"block"});
      for (const child of group.children) {
        const b=items.find(item=>item.id===child.id)!;
        placeFree(child,bp,100*(b.x-x)/w,b.y-y);
        groupSize(child,bp,b.w);
      }
    });
    if(id) s.select([id]);
    return;
  }
  if(action==="ungroup"){
    if(ids.length!==1 || first.type!=="container" || !first.children.length || first.children.some(n=>!canContain(parent.type,n.type)||n.props.locked)) return;
    const parts=first.children.map(n=>elOf(d,n.id)!.getBoundingClientRect());
    const base=host.getBoundingClientRect();
    s.updateRoot(r=>{
      const p=findNode(r,parent.id)!;
      const i=p.children.findIndex(n=>n.id===first.id);
      const children=p.children[i].children;
      if(free) children.forEach((child,j)=>{
        const b=parts[j];
        placeFree(child,bp,100*(b.left-base.left-host.clientLeft+host.scrollLeft)/width,b.top-base.top-host.clientTop+host.scrollTop);
      });
      p.children.splice(i,1,...children);
    });
    s.select(first.children.map(n=>n.id));
    return;
  }
  if(action==="tidy"){
    if(!free) return s.showToast("Tidy works on freely placed siblings");
    let left=x, top=y, height=0;
    const gap=16;
    s.updateRoot(r=>{
      for(const b of [...items].sort((a,other)=>Math.abs(a.y-other.y)<8?a.x-other.x:a.y-other.y)){
        if(left+b.w>width+0.5){left=0;top+=height?height+gap:0;height=0;}
        placeFree(findNode(r,b.id)!,bp,100*left/width,top);
        height=Math.max(height,b.h);
        left+=b.w+gap;
      }
      if(top+height>host.clientHeight) (findNode(r,parent.id)!.styles[bp]??={})["min-height"]=Math.ceil(top+height)+"px";
    });
    return;
  }
  const front=action==="front";
  const indices=parent.children.map(n=>parseInt(styleAt(n,bp,"z-index")??"0")||0);
  // Keep layers above the parent's background, even when sending to back.
  s.updateRoot(r=>{
    const p=findNode(r,parent.id)!;
    const ordered=p.children.map((n,i)=>({n,z:indices[i],selected:ids.includes(n.id)}))
      .sort((a,b)=>(Number(a.selected)-Number(b.selected))*(front?1:-1)||a.z-b.z);
    ordered.forEach(({n},i)=>{
      const m=n.styles[bp]??={};
      if(!styleAt(n,bp,"position")) m.position="relative";
      m["z-index"]=String(i);
    });
  });
}
function groupSize(n:WNode,bp:ReturnType<typeof bpOfWidth>,width:number) {
  (n.styles[bp]??={}).width=width+"px";
}

/** Only move free layers. Flow content, groups and locked subtrees keep their layout. */
export function tidyPage() {
  const s=useStore.getState();
  const bp=bpOfWidth(s.width);
  const key="tidy-"+s.pageId+"-"+bp;
  if (s.lastKey===key) return s.undo();
  const doc=document.querySelector<HTMLIFrameElement>('[data-testid="canvas-frame"]')?.contentDocument;
  if (!doc || s.play) return;
  const root=currentPage(s).root;
  const layouts:Layout[]=[];
  function collect(n:WNode) {
    if(n.props.locked || composite(n) || n.props.magnetic) return;
    const ids=n.children.filter(c=>!c.props.locked && isFree(c,bp)).map(c=>c.id);
    if(ids.length){
      const l=layoutSelection(root,ids,doc!);
      if(l) layouts.push(l);
    }
    for(const c of n.children) if(!isFree(c,bp)) collect(c);
  }
  collect(root);
  if(!layouts.length) return s.showToast("No free layers to tidy");
  s.updateRoot(tree=>{
    for(const {items,parent,width,host} of layouts){
      const box=findNode(tree,parent.id)!;
      const parts=items.map(i=>({...i,n:findNode(box,i.id)!})).sort((a,b)=>a.y-b.y);
      const put=(n:WNode,x:number,y:number)=>placeFree(n,bp,Math.max(0,x)*100/width,Math.round(y));
      let y=16;
      const bottom=parts.filter(p=>p.n.props.part==="nav" || p.n.name==="Navigation bar");
      const fabs=parts.filter(p=>p.n.type==="fab");
      for(const p of parts.filter(item=>item.n.props.part==="bar" || item.n.name==="Top app bar")){
        put(p.n,0,y-16);
        (p.n.styles[bp]??={}).width="100%";
        y+=p.h;
      }
      const rest=parts.filter(p=>!fabs.includes(p)&&!bottom.includes(p)&&p.n.props.part!=="bar"&&p.n.name!=="Top app bar");
      while(rest.length){
        const a=rest.shift()!;
        const row=[a];
        let right=a.x+a.w;
        if(a.n.type==="list" && a.n.props.magnetic){
          let last=a.y+a.h;
          for(const b of [...rest]){
            if(b.n.type!=="list" || !b.n.props.magnetic || Math.abs(a.x-b.x)>24 || Math.abs(b.y-last)>44) continue;
            a.n.children.push(...b.n.children);
            box.children=box.children.filter(n=>n.id!==b.id);
            rest.splice(rest.indexOf(b),1);
            last=b.y+b.h;
            a.h+=b.h+3;
          }
        }
        if(a.n.type==="button"||a.n.type==="chip"){
          const near=rest.filter(b=>b.n.type===a.n.type && Math.abs(b.y-a.y)<24).sort((b,c)=>b.x-c.x);
          let used=a.w;
          for(const b of near){
            if(b.x-right>44 || b.x+b.w<a.x-44 || used+3+b.w>width-32) continue;
            row.push(b);
            rest.splice(rest.indexOf(b),1);
            used+=3+b.w;
            right=Math.max(right,b.x+b.w);
          }
        }
        row.sort((b,c)=>b.x-c.x);
        const h=Math.max(...row.map(b=>b.h));
        if(row.length===1) put(a.n,16,y);
        else {
          const [head,...tail]=row;
          const ids=tail.map(b=>b.id);
          box.children=box.children.filter(n=>!ids.includes(n.id));
          joinRow(tree,box.id,tail[0].n,{id:head.id,index:1,left:1600/width,top:y,
            vertical:false,box:{x:16,y,w:head.w,h},start:0,last:true,pull:1,peers:[]},bp,null,tail.slice(1).map(b=>b.n));
        }
        y+=h+16;
      }
      for(const p of fabs){y=Math.max(y,host.clientHeight-bottom.reduce((v,b)=>v+b.h,0)-p.h-16);put(p.n,width-p.w-16,y);y+=p.h+16;}
      y=Math.max(y,host.clientHeight-bottom.reduce((v,b)=>v+b.h,0));
      for(const p of bottom){put(p.n,0,y);(p.n.styles[bp]??={}).width="100%";y+=p.h;}
      if(y>host.clientHeight) (box.styles[bp]??={})["min-height"]=Math.ceil(y)+"px";
    }
  },key);
}
