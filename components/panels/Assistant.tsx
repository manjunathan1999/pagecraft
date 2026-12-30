import { useState } from "react";
import { fromPlan, instructions } from "@/lib/design";
import { currentPage, useStore } from "@/lib/store";
import { findNode } from "@/lib/tree";
import { locked } from "@/lib/selection";
import { Button, Field, Section } from "../ui";

const endpoints={
  OpenAI:"https://api.openai.com/v1/chat/completions",
  Claude:"https://api.anthropic.com/v1/messages",
  Gemini:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  DeepSeek:"https://api.deepseek.com/v1/chat/completions",
};
type Provider=keyof typeof endpoints;

export default function Assistant(){
  const [provider,setProvider]=useState<Provider>("OpenAI");
  const [model,setModel]=useState("");
  const [key,setKey]=useState("");
  const [prompt,setPrompt]=useState("");
  const [task,setTask]=useState("design");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const selected=useStore(s=>s.selection[0]);
  async function submit(){
    const s=useStore.getState();
    const page=currentPage(s);
    const node=task==="part"?findNode(page.root,selected):page.root;
    if(!node||locked(page.root,node.id))return setError("Choose an unlocked layer");
    const system=task==="design"?instructions:"Write only a concise "+(task==="part"?"behaviour note":"screen description")+" for "+node.name+".";
    setBusy(true);
    setError("");
    try{
      const claude=provider==="Claude";
      const headers:Record<string,string>={"Content-Type":"application/json"};
      if(claude) Object.assign(headers,{"x-api-key":key,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"});
      else headers.Authorization="Bearer "+key;
      const user={role:"user",content:prompt};
      const response=await fetch(endpoints[provider],{method:"POST",headers,redirect:"error",credentials:"omit",signal:AbortSignal.timeout(90000),
        body:JSON.stringify({model,...(claude?{system,max_tokens:4096,messages:[user]}:{messages:[{role:"system",content:system},user]})})});
      if(!response.ok)throw Error("Provider returned "+response.status+". Check key, model and quota.");
      const data=await response.json();
      const result=claude?data.content?.find((item:{type:string})=>item.type==="text")?.text:data.choices?.[0]?.message?.content;
      if(typeof result!=="string" || !result.trim())throw Error("Empty response");
      const latest=useStore.getState();
      if(s.project!==latest.project||s.pageId!==latest.pageId)throw Error("Project changed. Please retry.");
      if(task==="design"){
        const project=fromPlan(JSON.parse(result.trim().replace(/^```(?:json)?/,"").replace(/```$/,"")));
        s.replaceProject(project);
        s.setPage(project.pages[0].id);
      }else s.updateNodes([node.id],n=>{n.props.note=result.trim()});
      s.showToast("Applied · Undo with Ctrl/⌘ Z");
    }catch(err){setError(err instanceof Error?err.message.slice(0,180):"Request failed")}
    finally{setBusy(false)}
  }
  return <Section title="AI helper">
    <p className="text-xs">Sends your request and, for notes, the layer name directly to the selected provider. The key stays in memory. Provider fees may apply.</p>
    <fieldset disabled={busy} className="grid min-w-0 gap-2">
      <Field label="Provider"><select className="ui-select" value={provider} onChange={e=>{setKey("");setModel("");setProvider(e.target.value as Provider)}}>
        {Object.keys(endpoints).map(name=><option key={name}>{name}</option>)}
      </select></Field>
      <Field label="Model ID"><input className="ui-input" value={model} onChange={e=>setModel(e.target.value)}/></Field>
      <Field label="API key"><input autoComplete="off" type="password" className="ui-input" value={key} onChange={e=>setKey(e.target.value)}/></Field>
      <Field label="Task"><select className="ui-select" value={task} onChange={e=>setTask(e.target.value)}>
        <option value="design">Replace design (undoable)</option><option value="part" disabled={!selected}>Selected part note</option><option value="page">Screen description</option>
      </select></Field>
      <Field label="Request"><textarea className="ui-textarea" value={prompt} onChange={e=>setPrompt(e.target.value)}/></Field>
      <Button icon="auto_awesome" disabled={!key.trim()||!model.trim()||!prompt.trim()||(task==="part"&&!selected)} onClick={submit}>{busy?"Generating…":"Send to "+provider}</Button>
    </fieldset>
    {error&&<p role="alert">{error}</p>}
  </Section>
}
