import { readLink, readProjects } from "@/lib/projects";
import { useStore } from "@/lib/store";
import type { Project } from "@/lib/types";

const ARCHIVE="wb:other-projects";
export function archived(){
  const data=JSON.parse(localStorage.getItem(ARCHIVE)??"[]");
  if(!Array.isArray(data))throw Error("Invalid project list");
  return data.length?readProjects({pagecraftProjects:data}):[];
}

export function saveArchive(projects:Project[]){
  localStorage.setItem(ARCHIVE,JSON.stringify(projects));
}

// The current project keeps the original autosave key. Never discard the
// previous design on a failed switch, including when storage is full.
export function activate(next:Project,others:Project[]){
  const previous=localStorage.getItem(ARCHIVE);
  saveArchive(others);
  try{
    localStorage.setItem("wb:project",JSON.stringify(next));
  }catch(error){
    if(previous===null)localStorage.removeItem(ARCHIVE);
    else localStorage.setItem(ARCHIVE,previous);
    throw error;
  }
  const s=useStore.getState();
  s.setProject(next);
  s.setPage(next.pages[0].id);
  window.dispatchEvent(new Event('pagecraft:projects'));
}

export async function openShared(url:string,active:()=>boolean){
  try{
    const next=await readLink(url);
    if(!active())return;
    if(window.confirm("Open this shared design as a separate project? Only open trusted links. Projects may contain custom CSS or remote images.")){
      activate(next,[useStore.getState().project,...archived()]);
    }
    history.replaceState(null,"",location.pathname+location.search);
  }catch{
    if(active())useStore.getState().showToast("Cannot open link. Check the URL and storage space.","error");
  }
}
