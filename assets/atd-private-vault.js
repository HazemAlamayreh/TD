/* Private ATD vault: encrypts original book text in browser before cloud storage. */
import {getApp} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import {getFirestore,doc,getDoc,setDoc} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
const a=getApp(),auth=getAuth(a),db=getFirestore(a),encoder=new TextEncoder(),decoder=new TextDecoder();
let uid=null,pack=null,hasBackup=false,busy=false,err="";
const change=()=>dispatchEvent(new Event("atd-private-changed"));
const ref=(u,id)=>doc(db,"learners",u,"sync",id);
function requireUser(){if(!auth.currentUser||uid!==auth.currentUser.uid)throw Error("Please sign in first.");return uid;}
function valid(p){if(p?.format!=="atd-private-pack-v1"||!Array.isArray(p.manifest)||!p.texts||typeof p.texts!=="object")throw Error("Invalid original ATD source pack.");return p;}
const base64=bytes=>{let s="",a=new Uint8Array(bytes);for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s)};
const fromBase64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function derive(p,salt){const k=await crypto.subtle.importKey("raw",encoder.encode(p),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:310000},k,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function zip(bytes){if(!self.CompressionStream)return {data:bytes,mode:"raw"};const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));return {data:new Uint8Array(await new Response(stream).arrayBuffer()),mode:"gzip"}}
async function unzip(bytes,mode){if(mode==="raw")return bytes;if(mode!=="gzip"||!self.DecompressionStream)throw Error("Browser cannot decompress backup.");return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())}
async function store(p,password){const who=requireUser();if(busy)throw Error("Another operation is running.");if(password.length<12)throw Error("Use a passphrase with at least 12 characters.");valid(p);busy=true;err="";change();try{
const bytes=encoder.encode(JSON.stringify(p));if(bytes.length>5000000)throw Error("Source pack too large.");
const z=await zip(bytes),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
const key=await derive(password,salt),cipher=base64(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,z.data));
const chunks=cipher.match(/.{1,170000}/g)||[],version=Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,"0")).join("");
if(chunks.length>100)throw Error("Source pack too large.");
for(let i=0;i<chunks.length;i++){if(requireUser()!==who)throw Error("Account changed.");await setDoc(ref(who,"privateBook_"+version+"_"+i),{cipher:chunks[i],version:1})}
if(requireUser()!==who)throw Error("Account changed.");
await setDoc(ref(who,"privateBookIndex"),{version:1,revision:version,count:chunks.length,salt:base64(salt),iv:base64(iv),mode:z.mode,updatedAt:new Date().toISOString()});
pack=p;hasBackup=true;return {saved:true,chunks:chunks.length}
}catch(e){err=e.message;throw e}finally{busy=false;change()}}
async function unlock(password){const who=requireUser();if(busy)throw Error("Another operation is running.");busy=true;err="";change();try{
const s=await getDoc(ref(who,"privateBookIndex"));if(!s.exists())throw Error("No private ATD backup exists for this account.");
const x=s.data();if(x.version!==1||!Number.isInteger(x.count)||x.count<1||x.count>100||!/^[0-9a-f]{16}$/.test(x.revision))throw Error("Invalid backup metadata.");
let chunks=[];for(let i=0;i<x.count;i++){if(requireUser()!==who)throw Error("Account changed.");const c=await getDoc(ref(who,"privateBook_"+x.revision+"_"+i));if(!c.exists())throw Error("Backup chunk missing.");chunks.push(c.data().cipher)}
const k=await derive(password,fromBase64(x.salt));let clear;
try{clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:fromBase64(x.iv)},k,fromBase64(chunks.join("")))}catch{throw Error("Incorrect passphrase or damaged backup.")}
const bytes=await unzip(new Uint8Array(clear),x.mode);if(requireUser()!==who)throw Error("Account changed.");
pack=valid(JSON.parse(decoder.decode(bytes)));hasBackup=true;return {unlocked:true}
}catch(e){err=e.message;throw e}finally{busy=false;change()}}
const vault={current:()=>auth.currentUser?.uid===uid?pack:null,status:()=>({signedIn:!!auth.currentUser&&auth.currentUser.uid===uid,hasBackup,busy,error:err,unlocked:!!pack}),store,unlock,clear:()=>{pack=null;change()}};
window.ATDPrivateVault=vault;
onAuthStateChanged(auth,async u=>{const who=u?.uid||null;uid=who;pack=null;hasBackup=false;busy=false;err="";change();if(!who)return;try{const s=await getDoc(ref(who,"privateBookIndex"));if(uid===who)hasBackup=s.exists()}catch(e){if(uid===who)err=e.code||e.message}change()});
change();