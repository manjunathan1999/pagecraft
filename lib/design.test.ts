// @vitest-environment node
import { expect, it } from "vitest";
import { brief, fromPlan } from "./design";
import { readLink, readProjects, shareLink } from "./projects";
import { LIBRARY } from "./library";

const data={name:"Example",screens:[
  {name:"Home",device:"phone",parts:[{part:"button",text:"Next",x:16,y:24,to:"About",transition:"fade"}]},
  {name:"About",device:"desktop",parts:[{part:"button",text:"Return",x:24,y:48,to:"@back"}]},
]};

it("round trips plans and rejects broken archive entries before opening",()=>{
  const project=fromPlan(data);
  const next=project.pages[0].root.children[0].children[0];
  expect(next.props.pageId).toBe(project.pages[1].id);
  expect(project.pages[1].root.children[0].children[0].props.back).toBe(true);
  expect(readProjects({pagecraftProjects:[project,project]})).toHaveLength(2);
  expect(()=>readProjects({pagecraftProjects:[project,{}]})).toThrow();
  expect(()=>fromPlan({...data,screens:[{name:"Home",device:"phone",parts:[{part:"unknown",x:0,y:0}]}]})).toThrow();
});

it("shares a complete unicode project with a fragment only",async()=>{
  const project=fromPlan({...data,name:"メモ · नमस्ते"});
  const link=await shareLink(project,"https://example.org/app/#old");
  expect(link).toMatch(/^https:\/\/example.org\/app\/#pc=[\w-]+$/);
  expect(await readLink(link)).toEqual(project);
  await expect(readLink("#pc=bad")).rejects.toThrow();
});

it("groups same-name screens and includes notes, navigation and layout",()=>{
  const project=fromPlan(data);
  project.pages[1].name="Home";
  project.pages[0].root.props.note="Example note";
  const text=brief(project);
  expect(text.match(/Screen · Home/g)).toHaveLength(1);
  for(const phrase of ["412×892","1280×800","Example note","fade","back"])expect(text).toContain(phrase);
  expect(brief(project,"ja","Android",project.pages[0].id)).not.toContain("1280×800");
});

it("keeps all parts valid in a native PageCraft project",()=>{
  const parts=LIBRARY.map((p,i)=>({part:p.key,x:16,y:i*100}));
  const project=fromPlan({name:"Parts",screens:[{name:"Home",device:"desktop",parts}]});
  expect(readProjects(project)[0].pages[0].root.children[0].children).toHaveLength(parts.length);
});
