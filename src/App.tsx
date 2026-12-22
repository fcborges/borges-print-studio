import { useEffect, useRef, useState } from "react";
import { Box, Calculator, Download, FolderOpen, Home, LogIn, LogOut, Menu, Plus, Save, Sparkles } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import * as THREE from "three";

type Tab = "dashboard" | "modelador" | "precos" | "projetos";
type Saved = {id:string;name:string;kind:"keychain";created:string;settings:Keychain};
type Keychain = {name:string;width:number;height:number;thickness:number;hole:number;letterHeight:number};
const initial:Keychain={name:"Borges",width:80,height:30,thickness:3,hole:5,letterHeight:14};
const storageKey="borges-print-studio-projects-v1";
const money=(n:number)=>n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const clean=(s:string)=>s.trim().replace(/[^\p{L}\p{N} -]/gu,"").slice(0,26);
const num=(value:string,fallback:number)=>Number.isFinite(Number(value))?Number(value):fallback;

function buildKeychain(settings:Keychain):THREE.Group {
 const group=new THREE.Group();
 const {width,height,thickness,hole}=settings;
 const shape=new THREE.Shape();
 const rad=Math.min(height/2,9);
 shape.moveTo(-width/2+rad,-height/2);shape.lineTo(width/2-rad,-height/2);shape.quadraticCurveTo(width/2,-height/2,width/2,-height/2+rad);shape.lineTo(width/2,height/2-rad);shape.quadraticCurveTo(width/2,height/2,width/2-rad,height/2);shape.lineTo(-width/2+rad,height/2);shape.quadraticCurveTo(-width/2,height/2,-width/2,height/2-rad);shape.lineTo(-width/2,-height/2+rad);shape.quadraticCurveTo(-width/2,-height/2,-width/2+rad,-height/2);
 const opening=new THREE.Path();opening.absarc(-width/2+Math.max(6,hole/2+3),0,hole/2,0,Math.PI*2,true);shape.holes.push(opening);
 const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,curveSegments:24}),new THREE.MeshStandardMaterial({color:0xd39bad,metalness:0.05,roughness:0.6}));group.add(mesh);
 return group;
}

function Preview({settings}:{settings:Keychain}) {
 const mount=useRef<HTMLDivElement>(null);
 useEffect(()=>{
 const node=mount.current;if(!node)return;
 const scene=new THREE.Scene();scene.background=new THREE.Color("#fff9fb");
 const camera=new THREE.PerspectiveCamera(45,1,0.1,1000);camera.position.set(5,-65,135);camera.lookAt(0,0,0);
 const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));node.appendChild(renderer.domElement);
 scene.add(new THREE.AmbientLight(0xffffff,2));const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(-20,30,80);scene.add(light);
 const group=buildKeychain(settings);scene.add(group);
 let animation=0;const resize=()=>{const w=node.clientWidth,h=Math.max(node.clientHeight,260);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()};resize();
 const observer=new ResizeObserver(resize);observer.observe(node);
 const loop=()=>{animation=requestAnimationFrame(loop);renderer.render(scene,camera)};loop();
 return()=>{cancelAnimationFrame(animation);observer.disconnect();scene.remove(group);group.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();(o.material as THREE.Material).dispose()}});renderer.dispose();renderer.domElement.remove()};
 },[settings]);
 return <div className="preview" ref={mount} aria-label="Visualização tridimensional da base do chaveiro"/>;
}

function downloadSTL(settings:Keychain){
 const object=buildKeychain(settings);object.updateMatrixWorld(true);
 const triangles:string[]=["solid borges_print_studio"];
 object.traverse(child=>{if(!(child instanceof THREE.Mesh))return;const geometry=child.geometry.clone().toNonIndexed();const pos=geometry.getAttribute("position");const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),normal=new THREE.Vector3(),ab=new THREE.Vector3(),ac=new THREE.Vector3();
 for(let i=0;i<pos.count;i+=3){a.fromBufferAttribute(pos,i).applyMatrix4(child.matrixWorld);b.fromBufferAttribute(pos,i+1).applyMatrix4(child.matrixWorld);c.fromBufferAttribute(pos,i+2).applyMatrix4(child.matrixWorld);ab.subVectors(b,a);ac.subVectors(c,a);normal.crossVectors(ab,ac).normalize();triangles.push(`facet normal ${normal.x} ${normal.y} ${normal.z}\n outer loop\n  vertex ${a.x} ${a.y} ${a.z}\n  vertex ${b.x} ${b.y} ${b.z}\n  vertex ${c.x} ${c.y} ${c.z}\n endloop\nendfacet`)}geometry.dispose()});
 triangles.push("endsolid borges_print_studio");
 const blob=new Blob([triangles.join("\n")],{type:"model/stl"});const href=URL.createObjectURL(blob);const a=document.createElement("a");a.href=href;a.download="chaveiro-base-"+(clean(settings.name)||"modelo").replaceAll(" ","-")+".stl";a.click();setTimeout(()=>URL.revokeObjectURL(href),1500);
}

export default function App(){
 const [tab,setTab]=useState<Tab>("dashboard");const [menu,setMenu]=useState(false);const [session,setSession]=useState<Session|null>(null);const [settings,setSettings]=useState<Keychain>(initial);
 const [projects,setProjects]=useState<Saved[]>(()=>{try{return JSON.parse(localStorage.getItem(storageKey)||"[]")}catch{return[]}});
 const [material,setMaterial]=useState(50);const [kgPrice,setKgPrice]=useState(112);const [hours,setHours]=useState(2);const [hourly,setHourly]=useState(1.5);const [extras,setExtras]=useState(2);const [margin,setMargin]=useState(50);
 const cost=material*kgPrice/1000+hours*hourly+extras;const suggested=margin<100?cost/(1-margin/100):0;
 useEffect(()=>{localStorage.setItem(storageKey,JSON.stringify(projects))},[projects]);
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setSession(data.session));const {data}=supabase.auth.onAuthStateChange((_event,next)=>setSession(next));return()=>data.subscription.unsubscribe()},[]);
 async function login(provider:"google"|"facebook"){if(!supabase){alert("Configure as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para ativar o login.");return}const {error}=await supabase.auth.signInWithOAuth({provider,options:{redirectTo:window.location.origin}});if(error)alert(error.message)}
 function save(){const item:Saved={id:crypto.randomUUID(),name:clean(settings.name)||"Chaveiro",kind:"keychain",created:new Date().toLocaleDateString("pt-BR"),settings:{...settings}};setProjects(p=>[item,...p]);alert("Projeto salvo neste navegador. Sincronização na nuvem disponível na próxima etapa.")}
 const nav:[Tab,string,React.ReactNode][]=[["dashboard","Painel",<Home size={19}/>],["modelador","Modelador 3D",<Box size={19}/>],["precos","Precificação",<Calculator size={19}/>],["projetos","Meus projetos",<FolderOpen size={19}/>]];
 return <div className="layout">
 <aside className={menu?"sidebar open":"sidebar"}><div className="brand"><div className="logo"><img src="/favicon.svg" alt="" width="34" height="34"/></div><div><strong>Borges Print</strong><small>STUDIO</small></div></div><nav>{nav.map(([id,label,icon])=><button key={id} className={tab===id?"nav active":"nav"} onClick={()=>{setTab(id);setMenu(false)}}>{icon}{label}</button>)}</nav><div className="sidebar-foot">🌸 Crie com carinho, imprima com qualidade.</div></aside>
 <main><header><button className="mobile-menu icon-btn" onClick={()=>setMenu(!menu)} aria-label="Abrir menu"><Menu/></button><span className="eyebrow">BORGES PRINT LAB / STUDIO</span><div className="account">{session?<><span className="user">{session.user.email}</span><button className="subtle" onClick={()=>supabase?.auth.signOut()}><LogOut size={16}/> Sair</button></>:<><button className="subtle" onClick={()=>login("google")}><LogIn size={16}/> Google</button><button className="subtle" onClick={()=>login("facebook")}>Facebook</button></>}</div></header>
 <div className="content">{tab==="dashboard"&&<><div className="hero"><div><span className="pill">🌸 SEU ATELIÊ DIGITAL</span><h1>Transforme ideias em <em>criações.</em></h1><p>Personalize modelos 3D, organize projetos e descubra o preço ideal para cada peça.</p><button className="primary" onClick={()=>setTab("modelador")}><Plus size={18}/> Criar novo projeto</button></div><div className="hero-art"><div className="cube"><img src="/favicon.svg" alt="Símbolo Borges Print Lab" width="118" height="118"/></div><span>Feito para criar.</span></div></div><div className="stats"><article><span>Projetos salvos</span><strong>{projects.length}</strong><small>Somente neste navegador</small></article><article><span>Ferramentas disponíveis</span><strong>2</strong><small>Modelador + calculadora</small></article><article><span>Custo da plataforma</span><strong>R$ 0</strong><small>Protótipo em serviços gratuitos</small></article></div><h2>Comece por aqui</h2><div className="tool-grid"><button className="tool" onClick={()=>setTab("modelador")}><Box/><strong>Criar chaveiro 3D</strong><span>Personalize medidas e exporte a base em STL.</span></button><button className="tool" onClick={()=>setTab("precos")}><Calculator/><strong>Calcular preço de venda</strong><span>Materiais, máquina e margem de lucro.</span></button><button className="tool" onClick={()=>setTab("projetos")}><FolderOpen/><strong>Biblioteca de projetos</strong><span>Abra seus projetos neste dispositivo.</span></button></div></>}
 {tab==="modelador"&&<><div className="page-head"><div><span className="eyebrow">FERRAMENTAS / MODELAGEM</span><h1>Modelador de chaveiros</h1><p>Primeira versão: base arredondada com furo para argola. O texto ainda é uma identificação do projeto e não faz parte do STL.</p></div></div><div className="editor-grid"><section className="panel"><h3><Sparkles size={19}/> Personalização</h3><label>Nome do projeto<input value={settings.name} maxLength={26} onChange={e=>setSettings(s=>({...s,name:clean(e.target.value)}))}/></label><label>Largura (mm)<input type="number" min="35" max="160" value={settings.width} onChange={e=>setSettings(s=>({...s,width:Math.max(35,Math.min(160,num(e.target.value,80)))}))}/></label><label>Altura (mm)<input type="number" min="18" max="90" value={settings.height} onChange={e=>setSettings(s=>({...s,height:Math.max(18,Math.min(90,num(e.target.value,30)))}))}/></label><label>Espessura (mm)<input type="number" min="1.5" max="10" step=".5" value={settings.thickness} onChange={e=>setSettings(s=>({...s,thickness:Math.max(1.5,Math.min(10,num(e.target.value,3)))}))}/></label><label>Diâmetro do furo (mm)<input type="number" min="2" max="10" value={settings.hole} onChange={e=>setSettings(s=>({...s,hole:Math.max(2,Math.min(10,num(e.target.value,5)))}))}/></label><div className="actions"><button className="primary" onClick={()=>downloadSTL(settings)}><Download size={17}/> Baixar STL</button><button className="secondary" onClick={save}><Save size={17}/> Salvar</button></div></section><section className="panel preview-panel"><div className="preview-heading"><h3>Pré-visualização 3D</h3><span>Base do chaveiro</span></div><Preview settings={settings}/><div className="note">O arquivo STL contém apenas a base perfurada. Antes de imprimir, confira o modelo no Bambu Studio. As próximas versões incluirão nomes em relevo e mais formatos.</div></section></div></>}
 {tab==="precos"&&<><div className="page-head"><span className="eyebrow">FERRAMENTAS / NEGÓCIOS</span><h1>Calculadora de precificação</h1><p>Calcule o custo da sua peça e uma sugestão de venda com margem sobre o preço final.</p></div><div className="editor-grid"><section className="panel"><h3><Calculator size={19}/> Custos da produção</h3>{([["Filamento utilizado (g)",material,setMaterial],["Preço do filamento (R$/kg)",kgPrice,setKgPrice],["Tempo de impressão (horas)",hours,setHours],["Custo de máquina (R$/hora)",hourly,setHourly],["Embalagem e outros custos (R$)",extras,setExtras]] as const).map(([label,value,setValue])=><label key={label}>{label}<input type="number" min="0" step="any" value={value} onChange={e=>setValue(Math.max(0,num(e.target.value,0)))}/></label>)}<label>Margem de lucro: {margin}%<input type="range" min="10" max="80" step="5" value={margin} onChange={e=>setMargin(Number(e.target.value))}/></label></section><section className="panel price-result"><span className="eyebrow">RESULTADO ESTIMADO</span><div><small>Custo total</small><strong>{money(cost)}</strong></div><div><small>Lucro por unidade</small><strong>{money(suggested-cost)}</strong></div><div className="recommendation"><small>Preço sugerido</small><strong>{money(suggested)}</strong></div><p>Não inclui taxas de marketplace, impostos e eventuais perdas. Os valores são ilustrativos e editáveis.</p></section></div></>}
 {tab==="projetos"&&<><div className="page-head"><span className="eyebrow">BIBLIOTECA</span><h1>Meus projetos</h1><p>Dados armazenados localmente no navegador. Não há sincronização entre dispositivos nesta versão.</p></div>{projects.length===0?<section className="empty"><FolderOpen size={44}/><h3>Sua biblioteca está vazia</h3><p>Crie e salve uma base de chaveiro para começar.</p><button className="primary" onClick={()=>setTab("modelador")}><Plus size={17}/> Novo projeto</button></section>:<div className="projects">{projects.map(p=><div className="project" key={p.id}><div><strong>{p.name}</strong><small>Chaveiro • {p.created}</small></div><button className="secondary" onClick={()=>{setSettings(p.settings);setTab("modelador")}}>Abrir</button><button className="danger" onClick={()=>setProjects(all=>all.filter(item=>item.id!==p.id))}>Excluir</button></div>)}</div>}</>}
 </div></main></div>;
}
