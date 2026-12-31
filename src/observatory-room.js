import {createArena, getRoomCapacity, TICK} from '../dist/play/astrofall/co-op/arena.mjs';

const socketPath = /^\/play\/astrofall\/co-op\/socket\/(relay|runner|jump|platform|gravity|tanks|brawl|comets)\/([a-z0-9-]{3,24})$/;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf']);

function isPlainInput(value) {
 if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
 for (const key of Object.keys(value)) {
  if (FORBIDDEN_KEYS.has(key)) return false;
 }
 return true;
}

export async function handleObservatorySocket(request, env) {
 const url = new URL(request.url);
 const match = socketPath.exec(url.pathname);
 if (!match) return new Response('Room not found', {status:404});
 if (FORBIDDEN_KEYS.has(match[2])) return new Response('Invalid room code', {status:400});
 if (request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
  return new Response('WebSocket required', {status:426});
 }
 if (request.headers.get('Origin') !== url.origin) return new Response('Same-origin rooms only', {status:403});
 if (!env.OBSERVATORY_ROOMS) return new Response('Rooms are unavailable', {status:503});
 for (const key of url.searchParams.keys()) {
  if (key !== 'region') return new Response('Unknown room parameter', {status:400});
 }
 if (url.searchParams.getAll('region').length>1) return new Response('Ambiguous room region',{status:400});
 const region=url.searchParams.get('region');
 if(region!==null && region!=='apac') return new Response('Unknown room region',{status:400});
 const ip = request.headers.get('CF-Connecting-IP') || 'anonymous';
 if (env.OBSERVATORY_JOIN_LIMIT) {
  let allowed;
  try { allowed = await env.OBSERVATORY_JOIN_LIMIT.limit({key:ip}); }
  catch { return new Response('Room protection unavailable', {status:503}); }
  if (!allowed?.success) return new Response('Try joining again in a minute', {status:429});
 }
 const room=match[1]+'/'+match[2];
 // A separate room ID lets placement be tested without moving an active room.
 const id=env.OBSERVATORY_ROOMS.idFromName(region==='apac'?'apac-ne/'+room:room);
 const stub=region==='apac' ? env.OBSERVATORY_ROOMS.get(id,{locationHint:'apac-ne'}) : env.OBSERVATORY_ROOMS.get(id);
 return stub.fetch(request);
}

export class ObservatoryRoom {
 constructor(ctx) {
  this.ctx=ctx;
  this.lastTick=Date.now();
  this.lastBroadcast=0;
  this.remainder=0;
  this.rate=new WeakMap();
  ctx.blockConcurrencyWhile(async ()=>{
   const peers=ctx.getWebSockets();
   const active=peers.filter(peer=>peer.readyState===1).map(peer=>peer.deserializeAttachment()).filter(info=>info?.mode && info.id);
   const mode=active[0]?.mode;
   if (!mode) return;
   this.mode=mode;
   this.arena=createArena(mode,await ctx.storage.get('progress'));
   for (const info of active){
    if (info.mode===mode) this.arena.join(info.id);
   }
  });
 }

 async fetch(request) {
  const url=new URL(request.url);
  const match=socketPath.exec(url.pathname);
  if (request.headers.get('Origin')!==url.origin) return new Response('Same-origin rooms only',{status:403});
  if (!match || request.method!=='GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
   return new Response('WebSocket required',{status:426});
  }
  if (FORBIDDEN_KEYS.has(match[2])) return new Response('Invalid room code',{status:400});
  const mode=match[1];
  if (!this.arena?.size) {
   this.mode=mode;
   this.arena=createArena(mode);
   this.lastTick=Date.now();
   this.remainder=0;
  } else if (this.mode && this.mode !== mode) {
   return new Response('Room mode mismatch',{status:409});
  }
  if (this.arena.size>=getRoomCapacity(mode)) return new Response('Room full',{status:503});
  const pair=new WebSocketPair();
  const id=crypto.randomUUID();
  this.arena.join(id);
  this.ctx.acceptWebSocket(pair[1]);
  pair[1].serializeAttachment({id,mode});
  pair[1].send(JSON.stringify({type:'welcome',id}));
  this.broadcast();
  return new Response(null,{status:101,webSocket:pair[0]});
 }

 broadcast(snapshot=this.arena.snapshot()) {
  this.lastBroadcast=Date.now();
  const data=JSON.stringify(snapshot);
  for(const peer of this.ctx.getWebSockets()){
   if (peer.readyState!==1 || peer.bufferedAmount>32768) continue;
   try { peer.send(data); }
   catch {
    // A peer can close between checking readyState and writing a frame.
    try { peer.close(1011,'Transport unavailable'); } catch { /* already closed */ }
   }
  }
 }

 async webSocketMessage(socket, message) {
  if(!this.arena || socket.readyState!==1) return;
  let window=this.rate.get(socket);
  if(window?.closed) return;
  if(typeof message!=='string'){socket.close(1003,'Text only');return;}
  if(message.length>256 || new TextEncoder().encode(message).length>256){
   socket.close(1009,'Input too large');return;
  }
  const player=socket.deserializeAttachment();
  if(!player?.id) return;
  const now=Date.now();
  if(!window || now>=window.end){window={end:now+1000,count:0,closed:false};this.rate.set(socket,window);}
  if(++window.count>40){
   window.closed=true;
   this.arena?.leave(player.id);
   socket.close(1008,'Input rate exceeded');
   if(!this.arena?.size) await this.ctx.storage.delete?.('progress');
   else this.broadcast();
   return;
  }
  let input;
  try{input=JSON.parse(message);}catch{return;}
  if(!isPlainInput(input)) return;
  const before=this.arena.checkpoint, wasComplete=this.arena.complete;
  this.remainder+=Math.min(.2,Math.max(0,(now-this.lastTick)/1000));
  this.lastTick=now;
  let stepped=false;
  while(this.remainder>=TICK){
   this.arena.step(TICK);
   this.remainder-=TICK;
   stepped=true;
  }
  this.arena.input(player.id,input);
  const checkpoint=this.arena.checkpoint, complete=this.arena.complete;
  const progressed=checkpoint!==before || complete!==wasComplete;
  if(progressed || (stepped && now-this.lastBroadcast>=47)) this.broadcast();
  if(progressed) await this.ctx.storage.put('progress',{checkpoint,complete});
 }

 async webSocketClose(socket) {
  this.arena?.leave(socket.deserializeAttachment()?.id);
  try { socket.close(); } catch { /* transport already closed */ }
  if(!this.arena?.size) await this.ctx.storage.delete('progress');
  else this.broadcast();
 }

 webSocketError(socket) {
  return this.webSocketClose(socket);
 }
}
