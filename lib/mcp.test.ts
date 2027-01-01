import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";
import { fromPlan } from "./design";
const plan={name:"Smoke",screens:[{name:"Home",device:"desktop",parts:[{part:"button",text:"Hello",x:20,y:20}]}]};
const req=(id:number,method:string,params?:object)=>({jsonrpc:"2.0",id,method,params});
it("serves PageCraft designs and website exports over MCP",()=>{
      const project=fromPlan(plan);
        const source=JSON.stringify(project);
          const input=[req(1,"initialize",{}),req(2,"tools/list"),req(3,"tools/call",{name:"get_guide",arguments:{}}),req(4,"tools/call",{name:"design",arguments:plan}),req(5,"tools/call",{name:"read_design",arguments:{design:source}}),req(6,"tools/call",{name:"export_website",arguments:{design:source,format:"html"}}),req(7,"tools/call",{name:"export_website",arguments:{design:source,format:"react"}}),req(8,"tools/call",{name:"design",arguments:{name:"Bad",screens:[{name:"Home",device:"desktop",parts:[{part:"button"}]}]}})].map(x=>JSON.stringify(x)).join("\n")+"\n";
          const child=spawnSync("npm run --silent mcp",{shell:true,input,encoding:"utf8",timeout:30000});
          expect(child.status,child.stderr).toBe(0);
          const replies=child.stdout.trim().split("\n").map(line=>JSON.parse(line));
          expect(replies[0].result.serverInfo.name).toBe("pagecraft");
          expect(replies[1].result.tools.find((t:{name:string})=>t.name==="design").inputSchema.properties.screens.items.properties.parts.items.required).toEqual(["part","x","y"]);
          expect(replies[2].result.content[0].text).toContain("button");
          expect(replies[3].result.content[0].text).toContain("#");
          expect(JSON.parse(replies[4].result.content[0].text).name).toBe("Smoke");
          expect(JSON.parse(replies[5].result.content[0].text).some((f:{path:string;content:string})=>f.path==="index.html"&&f.content.includes("Hello"))).toBe(true);
          expect(JSON.parse(replies[6].result.content[0].text).some((f:{path:string})=>f.path.endsWith(".jsx"))).toBe(true);
          expect(replies[7].result.isError).toBe(true);

},40000);
it("saves and reads project files without overwriting",()=>{
    const dir=mkdtempSync(join(tmpdir(),"pagecraft-mcp-"));
    const path=join(dir,"site.json");
    try{
        const input=[req(1,"tools/list"),req(2,"tools/call",{name:"save_design_file",arguments:{plan,path}}),req(3,"tools/call",{name:"read_design_file",arguments:{path}}),req(4,"tools/call",{name:"save_design_file",arguments:{plan,path}}),req(5,"tools/call",{name:"save_design_file",arguments:{plan,path:join(dir,"bad.txt")}})].map(v=>JSON.stringify(v)).join("\n")+"\n";
        const child=spawnSync("npm run --silent mcp",{shell:true,input,encoding:"utf8",timeout:30000});
        expect(child.status,child.stderr).toBe(0);
        const replies=child.stdout.trim().split("\n").map(line=>JSON.parse(line));
        expect(replies[0].result.tools.map((t:{name:string})=>t.name)).toContain("save_design_file");
        expect(replies[1].result.content[0].text).toBe(path);
        expect(JSON.parse(replies[2].result.content[0].text).name).toBe("Smoke");
        expect(replies[3].result.isError).toBe(true);
        expect(replies[4].result.isError).toBe(true);
        expect(JSON.parse(readFileSync(path,"utf8")).name).toBe("Smoke");
    }finally{rmSync(dir,{recursive:true,force:true});}
},40000);
it("launches from another working directory without stdout noise",()=>{const result=spawnSync(process.execPath,[join(process.cwd(),"scripts","mcp-launch.cjs")],{cwd:tmpdir(),input:JSON.stringify(req(1,"initialize"))+"\n",encoding:"utf8",timeout:30000});expect(result.status).toBe(0);expect(result.stderr).toBe("");expect(JSON.parse(result.stdout.trim()).result.serverInfo.name).toBe("pagecraft");},40000);