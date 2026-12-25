// replay-35: every enabled transition with FLAG_FROM_NESTED_STATE_ID_IS_VALID in DefaultMale's
// graphs, and the machines nested under its source state. Names and counts only (I152).
//   node tools/slice/nested-count.ts      (from projects/skyrim)
import { homedir } from "node:os";
import { Loader, events, graphClosure, graphNodes, references } from "../../model/src/index.ts";
const loader = new Loader(homedir() + "/skyrim-data-extracted/xml");
const bf = loader.project("meshes/actors/character/defaultmale.xml").characters[0].behavior;
const closure=graphClosure(bf);
const fileOf=new Map<any,any>(); for(const g of closure) for(const o of graphNodes(g)) fileOf.set(o,g);
// outermost machines under a generator, with the path of classes to each
function machines(start:any){ const out:{sm:any,path:string[]}[]=[]; const seen=new Set<any>();
  const go=(o:any,path:string[])=>{ if(!o||seen.has(o))return; seen.add(o);
    if(o.$class==="hkbStateMachine"){ out.push({sm:o,path}); return; }
    if(o.$class==="hkbBehaviorReferenceGenerator"){ const r=fileOf.get(o)?.references.find((r:any)=>r.node===o); if(r?.target) go(r.target.graph.rootGenerator,[...path,"ref"]); else out.push({sm:null,path:[...path,"unresolved"]}); return; }
    for(const c of references(o)) if(!/hkbStateMachine(TransitionInfoArray|StateInfo|EventPropertyArray)|Modifier|hkbClipTriggerArray|VariableBinding|BoneWeight|TransitionEffect|Condition|StringEventPayload/.test(c.$class) || /ModifierGenerator/.test(c.$class)) go(c,[...path,o.$class.replace(/^hkb|^BS/,"")]); };
  go(start,[]); return out; }
const all:any={own:0,wild:0};
for(const g of closure){ const f=g.path.split("/").pop(); const ev=events(g).map((e:any)=>e.name);
  for(const sm of graphNodes(g) as any[]) if(sm.$class==="hkbStateMachine"){
    const one=(t:any,from:any,kind:string)=>{ if(!t.flags.includes("FLAG_FROM_NESTED_STATE_ID_IS_VALID")||t.flags.includes("FLAG_DISABLED"))return; all[kind]++;
      const to=sm.states.find((s:any)=>s.stateId===t.toStateId)?.name;
      const froms=from?[from]:sm.states;
      for(const s of froms){ const under=machines(s.generator);
        console.log(f,sm.name,kind,s.name,"-",ev[t.eventId],"->",to,"nested",t.fromNestedStateId,t.flags.filter((x:string)=>/INTERVAL|SELF|TO_NESTED|LOCAL|GLOBAL/.test(x)).map((x:string)=>x.slice(5)).join(","),
          "| under:",under.map(u=>`${u.sm?.name}[${u.path.join(">")||"direct"}] ${u.sm?.states.some((q:any)=>q.stateId===t.fromNestedStateId)?"has:"+u.sm.states.find((q:any)=>q.stateId===t.fromNestedStateId).name:"NO-SUCH-ID"}`).join(" ; ")||"none"); if(!from) break; } };
    for(const s of sm.states) for(const t of s.transitions?.transitions??[]) one(t,s,"own");
    for(const t of sm.wildcardTransitions?.transitions??[]) one(t,null,"wild");
  }
}
console.log(all);
