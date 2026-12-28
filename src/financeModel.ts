export type Status="realizada"|"encomenda"|"conferir";
export type Sale={id:string;month:string;date:string;product:string;quantity:number|null;total:number;status:Status;grams:number|null;kgPrice:number|null;hours:number|null;hourRate:number|null;extras:number|null;notes:string};
export type Ledger={sales:Sale[];goal:number};
const validNumber=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=1e9;
const optionalNumber=(v:unknown)=>v===null||validNumber(v);
export function isSale(x:unknown):x is Sale{
 if(!x||typeof x!=="object")return false;const s=x as Sale;
 return typeof s.id==="string"&&s.id.length>0&&s.id.length<=128&&typeof s.month==="string"&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s.month)&&typeof s.date==="string"&&(!s.date||(/^\d{4}-\d{2}-\d{2}$/.test(s.date)&&s.date.slice(0,7)===s.month&&Number.isFinite(Date.parse(s.date))&&new Date(s.date).toISOString().slice(0,10)===s.date))&&typeof s.product==="string"&&s.product.trim().length>0&&s.product.length<=150&& optionalNumber(s.quantity)&&(s.quantity===null||(Number.isInteger(s.quantity)&&s.quantity>0))&&validNumber(s.total)&&["realizada","encomenda","conferir"].includes(s.status)&&[s.grams,s.kgPrice,s.hours,s.hourRate,s.extras].every(optionalNumber)&&typeof s.notes==="string"&&s.notes.length<=1500;
}
export function parseLedger(raw:unknown):Ledger{
 if(!raw||typeof raw!=="object")throw Error("Arquivo inválido.");
 const a=raw as Ledger;if(!Array.isArray(a.sales)||a.sales.length>10000||!a.sales.every(isSale)||!validNumber(a.goal)||new Set(a.sales.map(s=>s.id)).size!==a.sales.length)throw Error("O arquivo contém registros inválidos ou duplicados.");
 return {sales:a.sales,goal:a.goal};
}
export function materialCost(s:Sale){return s.grams===null||s.kgPrice===null?null:Math.round(s.grams*s.kgPrice/10)/100}
export function fullCost(s:Sale){const m=materialCost(s);return m===null||s.hours===null||s.hourRate===null||s.extras===null?null:Math.round((m+s.hours*s.hourRate+s.extras)*100)/100}
const sum=(n:number[])=>Math.round(n.reduce((a,b)=>a+b,0)*100)/100;
export function summarize(sales:Sale[]){
 const done=sales.filter(s=>s.status==="realizada");const costs=done.map(fullCost);
 return {revenue:sum(done.map(s=>s.total)),pending:sum(sales.filter(s=>s.status==="conferir").map(s=>s.total)),orders:sum(sales.filter(s=>s.status==="encomenda").map(s=>s.total)),material:sum(done.map(s=>materialCost(s)??0)),knownCost:sum(costs.map(c=>c??0)),complete:costs.filter(c=>c!==null).length,count:done.length,profit:done.length>0&&costs.every(c=>c!==null)?sum(done.map((s,i)=>s.total-(costs[i]??0))):null};
}
export function mergeLedgers(current:Ledger,other:Ledger):Ledger{
 const seen=new Set(current.sales.map(s=>s.id));return {goal:current.goal,sales:[...current.sales,...other.sales.filter(s=>!seen.has(s.id))]};
}
