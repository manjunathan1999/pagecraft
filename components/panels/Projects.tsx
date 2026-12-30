import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { readLink, readProjects, shareLink } from "@/lib/projects";
import type { Project } from "@/lib/types";
import { download,fileSlug } from "@/lib/exporter";
import { TEMPLATES } from "@/lib/templates";
import { activate, archived, saveArchive } from "../projects";
import { Button, Section } from "../ui";

export default function Projects(){
  const current=useStore(s=>s.project);
  const toast=useStore(s=>s.showToast);
  const [list,setList]=useState<Project[]|null>(()=>{try{return archived()}catch{return null}});
  const [link,setLink]=useState("");
  useEffect(()=>{
    const refresh=()=>{try{setList(archived())}catch{setList(null)}};
    window.addEventListener("pagecraft:projects",refresh);
    return ()=>window.removeEventListener("pagecraft:projects",refresh);
  },[]);
  if(!list)return <p>Project storage unavailable. Save a JSON copy.</p>;
  const all=[current,...list];
  const save=(p:Project)=>download(fileSlug(p.name)+".json",JSON.stringify(p),"application/json");
  async function run(task:()=>void|Promise<void>){
    try{await task();setList(archived())}
    catch(error){toast(error instanceof Error?error.message:"Project action failed","error")}
  }
  return <Section title="Projects">
    <Button icon="add" onClick={()=>run(()=>activate(TEMPLATES.find(t=>t.key==="blank")!.make(),all))}>New project</Button>
    {all.map((project,i)=>{
      const others=all.filter((_,j)=>j!==i);
      return <div className="grid gap-1" key={i}>
        <strong>{project.name}{!i?" · open":""}</strong>
        <div className="flex flex-wrap gap-2 text-xs text-ui-primary">
          {!!i && <button onClick={()=>run(()=>activate(project,others))}>Open</button>}
          <button onClick={()=>run(()=>{
            const name=prompt("Project name",project.name)?.trim();
            if(!name)return;
            if(!i)useStore.getState().update(d=>{d.name=name});
            else saveArchive(list.map((p,j)=>j===i-1?{...p,name}:p));
          })}>Rename</button>
          <button onClick={()=>run(()=>saveArchive([...list,{...project,name:project.name+" copy"}]))}>Duplicate</button>
          <button onClick={()=>save(project)}>Save JSON</button>
          <button onClick={()=>run(()=>{
            if(!confirm("Delete "+project.name+"?"))return;
            if(i)saveArchive(others.slice(1));
            else activate(others[0]??TEMPLATES.find(t=>t.key==="blank")!.make(),others.slice(1));
          })}>Delete</button>
        </div>
      </div>;
    })}
    <Button icon="download" onClick={()=>download("pagecraft-projects.json",JSON.stringify({pagecraftProjects:all}),"application/json")}>Export all</Button>
    <label className="ui-label">Add projects from JSON
      <input className="w-full" type="file" accept=".json" onChange={e=>{
        const file=e.target.files?.[0];e.target.value="";
        if(file)void run(async()=>{
          const [first,...rest]=readProjects(JSON.parse(await file.text()));
          activate(first,[...rest,useStore.getState().project,...archived()]);
        });
      }}/>
    </label>
    <Button icon="share" onClick={()=>run(async()=>{
      const url=await shareLink(current,location.href);
      setLink(url);
      await navigator.clipboard.writeText(url);
      toast("Link copied · contains the full project");
    })}>Copy share link</Button>
    <Button icon="content_copy" onClick={()=>run(async()=>{
      const guide=new URL("agent.md",location.href).href;
      const instruction="Read "+guide+" and use the PageCraft design tool to sketch the following app. Return the share link or project JSON.\n";
      await navigator.clipboard.writeText(instruction);
      toast("Agent instructions copied");
    })}>Copy agent instructions</Button>
    <input aria-label="Project link" className="ui-input" placeholder="Paste a trusted project link" value={link} onChange={e=>setLink(e.target.value)}/>
    <Button icon="add" disabled={!link} onClick={()=>run(async()=>{
      const project=await readLink(link);
      activate(project,[useStore.getState().project,...archived()]);
      setLink("");
    })}>Add from link</Button>
  </Section>
}
