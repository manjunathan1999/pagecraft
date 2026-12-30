import { z } from "zod";
import { LIBRARY } from "./library";
import { makePage, newProject } from "./templates";
import { transitions, type Page, type Project, type WNode } from "./types";
import { makeNode } from "./tree";

const piece=z.object({
  part:z.string(),text:z.string().max(4000).optional(),note:z.string().max(4000).optional(),
  x:z.number().nonnegative(),y:z.number().nonnegative().max(12000),width:z.number().positive().optional(),
  to:z.string().optional(),transition:z.enum(transitions).optional(),
});
const plan=z.object({name:z.string().min(1),screens:z.array(z.object({
  name:z.string().min(1),device:z.enum(["phone","desktop"]),parts:z.array(piece).max(150),note:z.string().optional(),
})).min(1).max(32)});

export const instructions='Return only JSON {"name":"Project","screens":[{"name":"Home","device":"phone","parts":[{"part":"button","text":"Next","x":16,"y":120,"width":140,"to":"Detail","transition":"left"}]}]}. Phone 412x892 or desktop 1280x800. Coordinates in pixels. Optional text, width, note, to (screen name or @back) and transition ('+transitions.join(", ")+'). Use only these part keys: '+LIBRARY.map(p=>p.key).join(", ");

export function fromPlan(data:unknown){
  const design=plan.parse(data);
  const pages=design.screens.map((screen,i)=>{
    const page=makePage(screen.name);
    page.slug=i===0?"index":page.slug+"-"+i;
    page.device=screen.device;
    page.root.props.note=screen.note;
    return page;
  });
  design.screens.forEach((screen,i)=>{
    const page=pages[i],width=screen.device==="phone"?412:1280;
    let height=width===412?892:800;
    const children=screen.parts.map(p=>{
      const part=LIBRARY.find(item=>item.key===p.part);
      if(!part)throw Error("Unknown part "+p.part);
      let n=part.make();
      if(p.text!==undefined){
        if(n.props.label!==undefined)n.props.label=p.text;
        else if(n.props.trigger!==undefined)n.props.trigger=p.text;
        else n.props.text=p.text;
      }
      n.props.note=p.note;
      n.props.pageId=pages.find(target=>target.name===p.to)?.id;
      if(p.to==="@back")n.props.back=true;
      n.props.transition=p.transition;
      if(n.type==="listitem")n=makeNode("list","Connected list",{magnetic:true},[n],{padding:"0",gap:"3px","list-style":"none"});
      const x=Math.min(p.x,width-16);
      const style=n.styles.base??={};
      Object.assign(style,{position:"absolute",left:x*100/width+"%",top:p.y+"px","max-width":width-x+"px"});
      if(p.width)style.width=Math.min(width-x,p.width)+"px";
      height=Math.max(height,p.y+80);
      return n;
    });
    page.root.children=[makeNode("section","Main",{tag:"main"},children,{position:"relative","min-height":height+"px",flex:"1"})];
  });
  return newProject(design.name,pages);
}

const words={
  en:["Build","Screen","row","grid","overlap","swipe","back","Theme","column","tap"],
  ja:["作成してください","画面","横並び","グリッド","重なり","スワイプ","戻る","テーマ","縦並び","タップ"],
  zh:["请创建","屏幕","横排","网格","重叠","滑动","返回","主题","纵列","点击"],
  ko:["만들기","화면","행","그리드","겹침","스와이프","뒤로","테마","열","탭"],
};
export type Language=keyof typeof words;

export type Bounds={x:number;y:number;w:number;h:number};
export function brief(project:Project,language:Language="en",target="Web",single?:string,canvas?:{pageId:string;width:number;rects:Map<string,Bounds>}){
  const [build,screen,row,grid,overlap,swipe,back,theme,column,tap]=words[language];
  const primary=project.tokens.colors.find(c=>c.name==="primary");
  const lines=[build+" "+target+" · "+project.name,project.description,theme+" · "+project.themeMode+" · "+[primary?.light,primary?.dark,project.tokens.fonts[0]?.stack].filter(Boolean).join(" / ")];
  if(project.dynamicColor)lines.push({
    en:"Use the system accent color when available. Fall back to the supplied palette.",
    ja:"システムのアクセントカラーが使えない場合は指定の配色を使用。",
    zh:"优先使用系统强调色，否则使用指定配色。",
    ko:"시스템 강조색을 사용할 수 없으면 지정한 팔레트를 사용하세요.",
  }[language]);
  const name=(id:string)=>id==="@back"?back:project.pages.find(p=>p.id===id)?.name??id;
  const groups=new Map<string,Page[]>();
  for(const page of project.pages){
    if(single && page.id!==single)continue;
    const list=groups.get(page.name)??[];
    list.push(page);
    groups.set(page.name,list);
  }
  for(const [title,pages] of groups){
    lines.push("\n"+screen+" · "+title);
    for(const p of pages){
      const measured=canvas?.pageId===p.id?canvas:undefined;
      const width=p.device==="phone"?412:p.device==="desktop"?1280:measured?.width??1280;
      const styles=(node:WNode)=>({...node.styles.base,...(width>=768?node.styles.md:{}),...(width>=1280?node.styles.lg:{})});
      lines.push(p.device?width+"×"+(width===412?892:800)+" · "+(p.length??1)+"×":"Responsive · "+width+"px");
      for(const [dir,action] of Object.entries(p.swipes??{})) if(action) lines.push(swipe+" "+dir+" → "+name(action.to)+" / "+action.transition);
      function visit(n:WNode,indent:string){
        const a=n.props,s=styles(n);
        const layout=s.display==="grid"?grid+" "+(s["grid-template-columns"]??""):s.display?.includes("flex")?s["flex-direction"]==="column"?column:row:"";
        const text=[a.text,a.label,a.trigger,a.summary,a.alt,a.icon].filter(Boolean).join(" ");
        const dest=a.back?back:a.pageId?name(a.pageId):a.href;
        const pos=s.left||s.top?"@"+(s.left??0)+","+(s.top??0):"";
        lines.push(indent+[n.name,text,layout,pos,s.width,s.height,s.gap?"gap "+s.gap:"",dest?tap+" → "+dest+" "+(a.transition??""):"",a.note].filter(Boolean).join(" · "));
        const placed=n.children.flatMap(c=>{
          const style=styles(c);
          if(style.position!=="absolute")return [];
          const rect=measured?.rects.get(c.id);
          if(rect)return [{name:c.name,...rect}];
          const size=(v:string|undefined)=>v?.endsWith("px")?parseFloat(v):v?.endsWith("%")&&width?parseFloat(v)*width/100:NaN;
          return [{name:c.name,x:size(style.left),y:size(style.top),w:size(style.width),h:size(style.height)}];
        });
        const rows:number[][]=[];
        for(const part of placed){
          if(!Number.isFinite(part.x)||!Number.isFinite(part.y))continue;
          let line=rows.find(r=>Math.abs(r[0]-part.y)<4);
          if(!line){line=[part.y];rows.push(line)}
          line.push(part.x);
        }
        for(const r of rows)r.splice(1,r.length-1,...r.slice(1).sort((left,right)=>left-right));
        if(rows.length>1 && rows[0].length>=3 && rows.every(r=>r.length===rows[0].length && r.slice(1).every((x,i)=>Math.abs(x-rows[0][i+1])<4)))
          lines.push(indent+grid+" · "+(rows[0].length-1)+" × "+rows.length);
        for(let i=0;i<placed.length;i++){
          const b=placed[i];
          const siblings=placed.slice(i+1);
          const same=siblings.filter(c=>Math.abs(c.y-b.y)<4);
          if(same.length && !placed.slice(0,i).some(c=>Math.abs(c.y-b.y)<4))lines.push(indent+row+" · "+[b,...same].sort((l,r)=>l.x-r.x).map(c=>c.name).join(", "));
          for(const c of siblings)if(b.x<c.x+c.w && c.x<b.x+b.w && b.y<c.y+c.h && c.y<b.y+b.h)lines.push(indent+overlap+" · "+b.name+" / "+c.name);
        }
        for(const c of n.children)visit(c,indent+"  ");
      }
      visit(p.root,"");
    }
  }
  return lines.filter(Boolean).join("\n");
}
