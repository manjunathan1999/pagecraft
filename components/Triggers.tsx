import { reflow } from "./prototype";
import { currentPage, useStore } from "@/lib/store";
import { transitions, type Direction, type Page, type Transition, type WNode } from "@/lib/types";
import { Field, Section } from "./ui";

function Target({value,change}:{value:{to:string;transition:Transition};change:(to:string,t:Transition)=>void}){
  const pages=useStore(s=>s.project.pages);
  return <div className="grid gap-1">
    <select aria-label="Destination" className="ui-select" value={value.to} onChange={e=>change(e.target.value,value.transition)}>
      <option value="">None</option><option value="@back">Back</option>
      {pages.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
    {value.to && <select aria-label="Transition" className="ui-select" value={value.transition} onChange={e=>change(value.to,e.target.value as Transition)}>
      {transitions.map(t=><option key={t} value={t}>{t}</option>)}
    </select>}
  </div>
}

export function Trigger({node}:{node:WNode}){
  const edit=useStore(s=>s.updateNodes);
  return <Section title="Trigger">
    <span>On tap</span>
    <Target value={{to:node.props.back?"@back":node.props.pageId??"",transition:node.props.transition??"none"}}
      change={(to,t)=>edit([node.id],n=>{
        n.props.pageId=to && to!=="@back"?to:undefined;
        n.props.back=to==="@back";
        n.props.transition=t;
      })}/>
    <Field label="Behaviour note"><textarea className="ui-input" value={node.props.note??""} onChange={e=>edit([node.id],n=>{n.props.note=e.target.value},"note-"+node.id)}/></Field>
  </Section>
}

export function ScreenOptions(){
  const page=useStore(currentPage);
  function edit(fn:(p:Page)=>void,key?:string){
    useStore.getState().update(project=>fn(project.pages.find(p=>p.id===page.id)!),key);
  }
  return <Section title="Screen & swipes">
    <Field label="Screen size">
      <select className="ui-select" value={page.device??""} onChange={e=>{
        const device=e.target.value as Page["device"];
        edit(p=>{if(device)reflow(p,device);p.device=device||undefined});
        if(device) useStore.getState().setPage(page.id);
      }}><option value="">Responsive</option><option value="phone">Phone · 412 × 892</option><option value="desktop">Desktop · 1280 × 800</option></select>
    </Field>
    {page.device && <Field label={"Scroll length · "+(page.length??1)+"×"}><input type="range" min={1} max={3} step={0.1} value={page.length??1} onChange={e=>edit(p=>{p.length=Number(e.target.value)},"length-"+page.id)}/></Field>}
    <Field label="Screen description"><textarea className="ui-input" value={page.root.props.note??""} onChange={e=>edit(p=>{p.root.props.note=e.target.value},"description-"+page.id)}/></Field>
    {(["left","right","up","down"] as Direction[]).map(dir=><div key={dir}>Swipe {dir}
      <Target value={page.swipes?.[dir]??{to:"",transition:dir}} change={(to,transition)=>edit(p=>{
        p.swipes??={};
        if(to)p.swipes[dir]={to,transition};else delete p.swipes[dir];
      })}/>
    </div>)}
  </Section>
}
