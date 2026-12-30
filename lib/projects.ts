import { parseProject } from "./schema";
import type { Project } from "./types";

export function readProjects(data:unknown):Project[]{
  const values=data && typeof data==="object" && "pagecraftProjects" in data?data.pagecraftProjects:[data];
  if(!Array.isArray(values)||!values.length)throw Error("Empty project file");
  return values.map(value=>{
    const result=parseProject(value);
    if(!result.ok) throw Error(result.error);
    return result.project;
  });
}

async function convert(bytes:Uint8Array<ArrayBuffer>,decode=false) {
  const stream=new Blob([bytes]).stream().pipeThrough(decode?new DecompressionStream("gzip"):new CompressionStream("gzip"));
  const reader=stream.getReader();
  let length=0;
  const chunks:Uint8Array<ArrayBuffer>[]=[];
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    length+=value.byteLength;
    if(length>8_000_000){await reader.cancel();throw Error("Design too large for links. Use JSON instead.");}
    chunks.push(value);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

export async function shareLink(project:Project,base:string) {
  const bytes=new TextEncoder().encode(JSON.stringify(project));
  if(bytes.length>8_000_000)throw Error("Use JSON for this project");
  const compressed=await convert(bytes);
  if(compressed.length>60000)throw Error("Use JSON for this project");
  let raw="";
  for(const byte of compressed) raw+=String.fromCharCode(byte);
  return base.split("#")[0]+"#pc="+btoa(raw).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
}

export async function readLink(url:string){
  const hash=url.split("#pc=")[1];
  if(!hash || hash.length>80000) throw Error("Invalid PageCraft link");
  const raw=atob(hash.replaceAll("-","+").replaceAll("_","/"));
  const bytes=await convert(Uint8Array.from(raw,ch=>ch.charCodeAt(0)),true);
  return readProjects(JSON.parse(new TextDecoder().decode(bytes)))[0];
}
