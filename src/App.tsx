import { useEffect, useRef, useState } from "react";
import { Box, Calculator, Download, FolderOpen, Home, LogOut, Menu, Plus, Save, Sparkles, Store } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { useInstallControl } from "./useInstallControl";
import Finance from "./Finance";
import * as THREE from "three";

type Tab = "dashboard" | "modelador" | "precos" | "projetos" | "financeiro";
type Saved = {id:string;name:string;kind:"keychain";created:string;updated?:string;settings:Keychain};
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
 const installControl=useInstallControl();
 const [session,setSession]=useState<Session|null>(null);
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState(()=>{const p=new URLSearchParams(window.location.search);return p.has("error")||p.has("error_code")?"Não foi possível concluir o login. Tente novamente.":""});
 useEffect(()=>{
  const client=supabase;
  if(!client){setReady(true);return}
  let active=true,receivedEvent=false;
  const {data}=client.auth.onAuthStateChange((_event,next)=>{
   if(!active)return;
   receivedEvent=true;setSession(next);setReady(true);setBusy(false);
   if(next)setError("");
  });
  client.auth.getSession().then(({data,error})=>{
   if(!active||receivedEvent)return;
   setSession(data.session);setReady(true);
   if(error)setError("Não foi possível recuperar a sessão. Entre novamente.");
  }).catch(()=>{if(active&&!receivedEvent){setReady(true);setError("Não foi possível verificar a sessão. Tente novamente.")}});
  return()=>{active=false;data.subscription.unsubscribe()};
 },[]);
 async function login(){
  if(!supabase||busy)return;
  setBusy(true);setError("");
  try{
   const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.origin+"/"}});
   if(error){setError("Não foi possível iniciar o login com Google. Tente novamente.");setBusy(false)}
  }catch{setError("Não foi possível conectar ao serviço de autenticação.");setBusy(false)}
 }
 async function signOut(){
  if(!supabase||busy)return;
  setBusy(true);setError("");
  try{
   const {error}=await supabase.auth.signOut({scope:"local"});
   if(error){setError("Não foi possível encerrar a sessão. Tente novamente.");return}
   setSession(null);
  }catch{setError("Não foi possível encerrar a sessão. Tente novamente.")}finally{setBusy(false)}
 }
 if(ready&&session)return <Studio key={session.user.id} session={session} onSignOut={signOut} signingOut={busy} authError={error} installControl={installControl}/>;
 return <main className="auth-page">
  <section className="auth-card" aria-labelledby="auth-title">
   <img className="auth-logo" src="/favicon.svg" width="84" height="84" alt=""/>
   <h1 id="auth-title">Borges Print Studio</h1>
   <p className="auth-intro">Seu espaço de criação e impressão 3D.</p>
   <div className="auth-form">
    <h2>Bem-vindo!</h2>
    <p>Entre com sua conta Google para acessar seus projetos.</p>
    {!ready?<p role="status" className="auth-status">Verificando sua sessão…</p>:!supabase?<p role="alert" className="auth-error">O serviço de autenticação ainda não está configurado. Contate o administrador.</p>:<button type="button" className="google-login" disabled={busy} onClick={login}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 48 48"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11c-.5 2.5-1.9 4.6-4.1 6l6.5 5c3.8-3.5 6.2-8.6 6.2-14.6z"/><path fill="#34A853" d="M24 44c5.4 0 10-1.8 13.4-4.9l-6.5-5c-1.8 1.2-4.1 2-6.9 2-5.2 0-9.6-3.5-11.2-8.2l-6.7 5.2C9.5 39.6 16.2 44 24 44z"/><path fill="#FBBC05" d="M12.8 27.9a12 12 0 0 1 0-7.8l-6.7-5.2a20 20 0 0 0 0 18.2z"/><path fill="#EA4335" d="M24 11.9c3 0 5.5 1 7.6 3L37.4 9C34 5.9 29.4 4 24 4 16.2 4 9.5 8.4 6.1 14.9l6.7 5.2C14.4 15.4 18.8 11.9 24 11.9z"/></svg>{busy?"Conectando…":"Continuar com Google"}</button>}
    {error&&<p className="auth-error" role="alert">{error}</p>}
    <p className="auth-privacy">A autenticação é gerenciada pelo Google e pelo Supabase. Não solicitamos sua senha.</p>
   </div>
   {installControl}
   <a className="auth-back" href="https://borgesprintlab.com.br">Voltar à Borges Print Lab</a>
  </section>
 </main>;
}

function Studio({session,onSignOut,signingOut,authError,installControl}:{session:Session;onSignOut:()=>Promise<void>;signingOut:boolean;authError:string;installControl:React.ReactNode}){
 const [tab,setTab]=useState<Tab>("dashboard");const [menu,setMenu]=useState(false);const [settings,setSettings]=useState<Keychain>(initial);const [editingId,setEditingId]=useState<string|null>(null);const [saveMessage,setSaveMessage]=useState("");const [saveError,setSaveError]=useState("");
 const accountStorageKey=storageKey+":"+session.user.id;
 const [projects,setProjects]=useState<Saved[]>(()=>{try{const value=JSON.parse(localStorage.getItem(accountStorageKey)||"[]");return Array.isArray(value)?value:[]}catch{return[]}});
 const [material,setMaterial]=useState(50);const [kgPrice,setKgPrice]=useState(112);const [hours,setHours]=useState(2);const [hourly,setHourly]=useState(1.5);const [extras,setExtras]=useState(2);const [margin,setMargin]=useState(50);
 const cost=material*kgPrice/1000+hours*hourly+extras;const suggested=margin<100?cost/(1-margin/100):0;
 const editingProject=projects.find(p=>p.id===editingId);
 const dirty=JSON.stringify(settings)!==JSON.stringify(editingProject?.settings??initial);
 useEffect(()=>{
  if(!dirty)return;
  const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=""};
  window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);
 },[dirty]);
 function persist(next:Saved[]){
  try{localStorage.setItem(accountStorageKey,JSON.stringify(next));setProjects(next);setSaveError("");return true}
  catch{setSaveError("Não foi possível gravar os projetos neste navegador. Libere espaço e tente novamente.");setSaveMessage("");return false}
 }
 function resetDraft(){setSettings({...initial});setEditingId(null);setSaveMessage("");setSaveError("")}
 function newProject(){if(dirty&&!window.confirm("Descartar as alterações ainda não salvas?"))return;resetDraft();setTab("modelador")}
 function openProject(p:Saved){if(p.id===editingId){setTab("modelador");return}if(dirty&&!window.confirm("Descartar as alterações ainda não salvas?"))return;setSettings({...p.settings});setEditingId(p.id);setSaveMessage("");setSaveError("");setTab("modelador")}
 function cancelEdit(){if(dirty&&!window.confirm("Descartar as alterações ainda não salvas?"))return;resetDraft();setTab("projetos")}
 function save(asCopy=false){
  const name=clean(settings.name)||"Chaveiro";
  const normalized={...settings,name};
  const now=new Date().toLocaleDateString("pt-BR");
  const previous=!asCopy?editingProject:undefined;
  const item:Saved=previous?{...previous,name,settings:normalized,updated:now}:{id:crypto.randomUUID(),name,kind:"keychain",created:now,settings:normalized};
  const next=previous?projects.map(p=>p.id===previous.id?item:p):[item,...projects];
  if(!persist(next))return;
  setSettings(normalized);setEditingId(item.id);
  setSaveMessage(previous?"Alterações salvas no projeto.":asCopy?"Cópia salva como um novo projeto.":"Novo projeto salvo.");
 }
 function deleteProject(p:Saved){
  if(!window.confirm("Excluir o projeto “"+p.name+"”? Esta ação não pode ser desfeita."))return;
  if(!persist(projects.filter(item=>item.id!==p.id)))return;
  if(editingId===p.id)resetDraft();
  setSaveMessage("Projeto excluído.");
 }
 const nav:[Tab,string,React.ReactNode][]=[["dashboard","Painel",<Home size={19}/>],["modelador","Modelador 3D",<Box size={19}/>],["precos","Precificação",<Calculator size={19}/>],["projetos","Meus projetos",<FolderOpen size={19}/>],["financeiro","Gestão financeira",<Calculator size={19}/>]];
 return <div className="layout">
 <aside className={menu?"sidebar open":"sidebar"}><div className="brand"><div className="logo"><img src="/favicon.svg" alt="" width="34" height="34"/></div><div><strong>Borges Print</strong><small>STUDIO</small></div></div><nav>{nav.map(([id,label,icon])=><button key={id} className={tab===id?"nav active":"nav"} onClick={()=>{setTab(id);setMenu(false)}}>{icon}{label}</button>)}<a className="nav store-link" href="https://borgesprintlab.com.br" aria-label="Voltar à loja Borges Print Lab"><Store size={19} aria-hidden="true"/> Loja Borges Print Lab</a>{installControl}</nav><div className="sidebar-foot">🌸 Crie com carinho, imprima com qualidade.</div></aside>
 <main><header><button className="mobile-menu icon-btn" onClick={()=>setMenu(!menu)} aria-label="Abrir menu"><Menu/></button><span className="eyebrow">BORGES PRINT LAB / STUDIO</span><div className="account"><span className="user">{session.user.email}</span><button className="subtle" disabled={signingOut} onClick={onSignOut}><LogOut size={16}/> {signingOut?"Saindo…":"Sair"}</button></div></header>
 <div className="content">{tab==="financeiro"&&<Finance accountId={session.user.id}/>}{authError&&<p role="alert" className="auth-error">{authError}</p>}{tab==="dashboard"&&<><div className="hero"><div><span className="pill">🌸 SEU ATELIÊ DIGITAL</span><h1>Transforme ideias em <em>criações.</em></h1><p>Personalize modelos 3D, organize projetos e descubra o preço ideal para cada peça.</p><button className="primary" onClick={newProject}><Plus size={18}/> Criar novo projeto</button></div><div className="hero-art"><div className="cube"><img src="/favicon.svg" alt="Símbolo Borges Print Lab" width="118" height="118"/></div><span>Feito para criar.</span></div></div><div className="stats"><article><span>Projetos salvos</span><strong>{projects.length}</strong><small>Nesta conta, neste navegador</small></article><article><span>Ferramentas disponíveis</span><strong>2</strong><small>Modelador + calculadora</small></article><article><span>Custo da plataforma</span><strong>R$ 0</strong><small>Protótipo em serviços gratuitos</small></article></div><h2>Comece por aqui</h2><div className="tool-grid"><button className="tool" onClick={newProject}><Box/><strong>Criar chaveiro 3D</strong><span>Personalize medidas e exporte a base em STL.</span></button><button className="tool" onClick={()=>setTab("precos")}><Calculator/><strong>Calcular preço de venda</strong><span>Materiais, máquina e margem de lucro.</span></button><button className="tool" onClick={()=>setTab("projetos")}><FolderOpen/><strong>Biblioteca de projetos</strong><span>Abra seus projetos neste dispositivo.</span></button></div></>}
 {tab==="modelador"&&<><div className="page-head"><div><span className="eyebrow">FERRAMENTAS / MODELAGEM</span><h1>{editingProject?"Editar projeto":"Modelador de chaveiros"}</h1>{editingProject&&<p className="editing-label">Editando: {editingProject.name}</p>}<p>Primeira versão: base arredondada com furo para argola. O texto ainda é uma identificação do projeto e não faz parte do STL.</p></div></div><div className="editor-grid"><section className="panel"><h3><Sparkles size={19}/> Personalização</h3><label>Nome do projeto<input value={settings.name} maxLength={26} onChange={e=>setSettings(s=>({...s,name:e.target.value.replace(/[^\p{L}\p{N} -]/gu,"").slice(0,26)}))}/></label><label>Largura (mm)<input type="number" min="35" max="160" value={settings.width} onChange={e=>setSettings(s=>({...s,width:Math.max(35,Math.min(160,num(e.target.value,80)))}))}/></label><label>Altura (mm)<input type="number" min="18" max="90" value={settings.height} onChange={e=>setSettings(s=>({...s,height:Math.max(18,Math.min(90,num(e.target.value,30)))}))}/></label><label>Espessura (mm)<input type="number" min="1.5" max="10" step=".5" value={settings.thickness} onChange={e=>setSettings(s=>({...s,thickness:Math.max(1.5,Math.min(10,num(e.target.value,3)))}))}/></label><label>Diâmetro do furo (mm)<input type="number" min="2" max="10" value={settings.hole} onChange={e=>setSettings(s=>({...s,hole:Math.max(2,Math.min(10,num(e.target.value,5)))}))}/></label><div className="actions project-actions"><button className="primary" onClick={()=>save()}><Save size={17}/> {editingProject?"Salvar alterações":"Salvar projeto"}</button>{editingProject&&<button className="secondary" onClick={()=>save(true)}><Plus size={17}/> Salvar como cópia</button>}<button className="secondary" onClick={()=>downloadSTL(settings)}><Download size={17}/> Baixar STL</button><button className="secondary" onClick={cancelEdit}>Voltar aos projetos</button></div>{saveError?<p role="alert" className="auth-error">{saveError}</p>:<p role="status" className="project-status">{dirty?"Alterações não salvas.":saveMessage|| (editingProject?"Projeto salvo.":"")}</p>}</section><section className="panel preview-panel"><div className="preview-heading"><h3>Pré-visualização 3D</h3><span>Base do chaveiro</span></div><Preview settings={settings}/><div className="note">O arquivo STL contém apenas a base perfurada. Antes de imprimir, confira o modelo no Bambu Studio. As próximas versões incluirão nomes em relevo e mais formatos.</div></section></div></>}
 {tab==="precos"&&<><div className="page-head"><span className="eyebrow">FERRAMENTAS / NEGÓCIOS</span><h1>Calculadora de precificação</h1><p>Calcule o custo da sua peça e uma sugestão de venda com margem sobre o preço final.</p></div><div className="editor-grid"><section className="panel"><h3><Calculator size={19}/> Custos da produção</h3>{([["Filamento utilizado (g)",material,setMaterial],["Preço do filamento (R$/kg)",kgPrice,setKgPrice],["Tempo de impressão (horas)",hours,setHours],["Custo de máquina (R$/hora)",hourly,setHourly],["Embalagem e outros custos (R$)",extras,setExtras]] as const).map(([label,value,setValue])=><label key={label}>{label}<input type="number" min="0" step="any" value={value} onChange={e=>setValue(Math.max(0,num(e.target.value,0)))}/></label>)}<label>Margem de lucro: {margin}%<input type="range" min="10" max="80" step="5" value={margin} onChange={e=>setMargin(Number(e.target.value))}/></label></section><section className="panel price-result"><span className="eyebrow">RESULTADO ESTIMADO</span><div><small>Custo total</small><strong>{money(cost)}</strong></div><div><small>Lucro por unidade</small><strong>{money(suggested-cost)}</strong></div><div className="recommendation"><small>Preço sugerido</small><strong>{money(suggested)}</strong></div><p>Não inclui taxas de marketplace, impostos e eventuais perdas. Os valores são ilustrativos e editáveis.</p></section></div></>}
 {tab==="projetos"&&<><div className="page-head"><span className="eyebrow">BIBLIOTECA</span><h1>Meus projetos</h1><button className="primary" onClick={newProject}><Plus size={17}/> Novo projeto</button><p>Os projetos desta conta ficam neste navegador. Não há sincronização entre dispositivos nesta versão.</p></div>{saveError&&<p role="alert" className="auth-error">{saveError}</p>}{saveMessage&&!saveError&&<p role="status" className="project-status">{saveMessage}</p>}{projects.length===0?<section className="empty"><FolderOpen size={44}/><h3>Sua biblioteca está vazia</h3><p>Crie e salve uma base de chaveiro para começar.</p><button className="primary" onClick={newProject}><Plus size={17}/> Novo projeto</button></section>:<div className="projects">{projects.map(p=><div className="project" key={p.id}><div><strong>{p.name}</strong><small>Chaveiro • Criado em {p.created}{p.updated?" • Editado em "+p.updated:""}</small></div><button className="secondary" onClick={()=>openProject(p)}>Editar</button><button className="danger" onClick={()=>deleteProject(p)}>Excluir</button></div>)}</div>}</>}
 </div></main></div>;
}

