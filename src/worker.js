import {handleStudio} from './studio.js';
import {handleCommunity} from './community.js';
import {themePreference,stampTheme} from './theme-hint.js';
import {localizedAsset} from './language-hint.js';
import {handleObservatorySocket} from './observatory-room.js';
export {ObservatoryRoom} from './observatory-room.js';
const paths=new Set(['/v4/map/styles','/v3/config/district','/v3/place/text','/v3/place/around','/v3/geocode/geo','/v3/geocode/regeo']);
const publishedData=new Set(['/food-map/index.json','/data/bot-site.json','/data/site.json']);
const resourcesPage=/^\/(?:zh\/|en\/|ru\/|ja\/)?resources(?:\/(?:index\.html)?)?$/;
const mapCsp="default-src 'self'; script-src 'self' 'unsafe-eval' https://webapi.amap.com https://*.amap.com https://*.autonavi.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.amap.com https://*.autonavi.com https://tile.openstreetmap.org; connect-src 'self' https://*.amap.com https://*.autonavi.com https://*.amap.com.cn https://*.amapcdn.com; worker-src 'self' blob:; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'; object-src 'none'; upgrade-insecure-requests";
function json(data,status=200){return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'}});}
export function proxyTarget(url,env){
 const path=url.pathname.slice('/_AMapService'.length);
 if(!paths.has(path))throw new Error('Unsupported map service');
 const target=new URL(path,path==='/v4/map/styles'?'https://webapi.amap.com':'https://restapi.amap.com');
 target.search=url.search;
 target.searchParams.delete('jscode');target.searchParams.delete('key');
 target.searchParams.set('key',env.AMAP_JS_KEY);target.searchParams.set('jscode',env.AMAP_SECURITY_CODE);
 return target;
}
export async function handle(request,env,fetcher=fetch){
 const url=new URL(request.url);
 if(/[\x00-\x1f\x7f\\]/.test(url.pathname))return new Response('Invalid path',{status:400,headers:{'Cache-Control':'no-store'}});
 let assetPath=url.pathname;try{for(let i=0;i<4;i++){const decoded=decodeURIComponent(assetPath);if(decoded===assetPath)break;assetPath=decoded;}}catch{return new Response('Not found',{status:404});}
 if(/[\x00-\x1f\x7f\\]/.test(assetPath))return new Response('Invalid path',{status:400,headers:{'Cache-Control':'no-store'}});
 const canonicalPath=assetPath.replace(/\/{2,}/g,'/');
 if(canonicalPath.toLowerCase().includes('__studio'))return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
 if((canonicalPath.startsWith('/api/')||canonicalPath.startsWith('/_AMapService/')||canonicalPath.startsWith('/play/astrofall/co-op/socket/'))&&url.pathname!==canonicalPath){
  return json({error:'Invalid request path'},400);
 }
 if (url.pathname.startsWith('/play/astrofall/co-op/socket/')) return handleObservatorySocket(request,env);

 const oldGame = canonicalPath.match(/^\/(?:((?:zh|en|ru|ja))\/)?play\/astrofall\/classic(?:\/(?:index\.html)?)?$/);
 if(oldGame&&(request.method==='GET'||request.method==='HEAD')){
  const prefix=oldGame[1]?'/'+oldGame[1]:'';
  return Response.redirect(new URL(prefix+'/play/astrofall/',url),308);
 }
 if(url.pathname.startsWith('/api/community/')||['/api/studio/community','/api/studio/health'].includes(url.pathname))return handleCommunity(request,env);
 if(url.pathname.startsWith('/api/studio/'))return handleStudio(request,env,fetcher);
 if(url.pathname==='/api/map-config'){
  if(request.method!=='GET')return json({error:'Method not allowed'},405);
  const missing=['AMAP_JS_KEY','AMAP_SECURITY_CODE'].filter(name=>!env[name]);
  if(missing.length)return json({configured:false,missing},503);
  return json({configured:true,key:env.AMAP_JS_KEY,serviceHost:url.origin+'/_AMapService'});
 }
 if(url.pathname.startsWith('/_AMapService/')){
  if(request.method!=='GET'||url.search.length>8192)return json({error:'Invalid map request'},400);
  const rawOrigin=request.headers.get('Origin'),rawReferer=request.headers.get('Referer');
  let refererOrigin=null;
  if(rawReferer!==null){try{refererOrigin=new URL(rawReferer).origin;}catch{return json({error:'Same-origin map requests only'},403);}}
  if((rawOrigin===null&&refererOrigin===null)||(rawOrigin!==null&&rawOrigin!==url.origin)||(refererOrigin!==null&&refererOrigin!==url.origin))return json({error:'Same-origin map requests only'},403);
  if(!env.AMAP_JS_KEY||!env.AMAP_SECURITY_CODE)return json({error:'Map configuration is incomplete'},503);
  let target;try{target=proxyTarget(url,env);}catch{return json({error:'Unsupported map service'},404);}
  try{
   const upstream=await fetcher(target,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(10000),headers:{Accept:'*/*'}});
   if(upstream.status>=300&&upstream.status<400){await upstream.body?.cancel().catch(()=>{});return json({error:'Map provider redirect refused'},502);}
   const headers=new Headers({'Content-Type':upstream.headers.get('Content-Type')||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':upstream.ok?'private, max-age=120':'no-store'});
   return new Response(upstream.body,{status:upstream.status,headers});
  }catch{return json({error:'Map provider unavailable'},502);}
 }
 if(!['GET','HEAD'].includes(request.method))return json({error:'Read-only website'},405);
 if(/^\/(?:zh\/|en\/|ru\/|ja\/)?notes\/food\/dfcc77d1351fe216255412d3(?:\/(?:index\.html)?)?$/.test(canonicalPath)){
  url.pathname=canonicalPath.replace('dfcc77d1351fe216255412d3','c7332cb740e63a64b6650628');
  return Response.redirect(url,308);
 }
 const localized=localizedAsset(request);
 const coOpAsset=/^\/(?:zh\/|en\/|ru\/|ja\/)?play\/astrofall\/co-op(?:\/|$)/.test(canonicalPath);
 const feed=/^\/(?:(?:zh|en|ja|ru)\/)?feed\.xml$/.test(canonicalPath);
 const fresh=feed||/^\/data\/search\.(?:zh|en|ru|ja)\.json$/.test(canonicalPath)||coOpAsset||publishedData.has(canonicalPath)||resourcesPage.test(canonicalPath);
 let assetRequest=localized?new Request(localized,request):request;
 if(fresh){
  const headers=new Headers(assetRequest.headers);
  headers.delete('If-None-Match');headers.delete('If-Modified-Since');
  assetRequest=new Request(assetRequest,{headers});
 }
 const asset=await env.ASSETS.fetch(assetRequest);
 let response=new Response(asset.body,asset);
 if(asset.ok&&canonicalPath.startsWith('/assets/')&&/^[a-f0-9]{12}$/.test(url.searchParams.get('v')||'')){
  response.headers.set('Cache-Control','public, max-age=31536000, immutable');
 }
 if(localized){response.headers.set('Cache-Control','private, no-store');response.headers.append('Vary','Cookie, Accept-Language');}
 const preferred=themePreference(request);
 if(preferred&&asset.ok&&(asset.headers.get('Content-Type')||'').includes('text/html')){
  const headers=new Headers(response.headers);headers.set('Cache-Control','private, no-store');if(!localized)headers.append('Vary','Cookie');headers.delete('Content-Length');headers.delete('Content-Encoding');headers.delete('ETag');
  response=new Response(request.method==='HEAD'?null:stampTheme(await asset.text(),preferred),{status:asset.status,headers});
 }
 if(/^\/(?:zh\/|en\/|ru\/|ja\/)?studio\/(?:index\.html)?$/.test(canonicalPath)){
  response.headers.set('Cache-Control','private, no-store');response.headers.set('X-Robots-Tag','noindex, nofollow');response.headers.set('Referrer-Policy','no-referrer');response.headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src 'self' about:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'");
 }
 if(/^\/(?:zh\/|en\/|ru\/|ja\/)?about-secret(?:\/(?:index\.html)?)?$/.test(canonicalPath)){
  response.headers.set('Cache-Control','private, no-store');response.headers.set('X-Robots-Tag','noindex, nofollow, noarchive, nosnippet, noimageindex');response.headers.set('Referrer-Policy','no-referrer');
 }
 if(/^\/(?:zh\/|en\/|ru\/|ja\/)?food-map\/(?:index\.html)?$/.test(canonicalPath))response.headers.set('Content-Security-Policy',mapCsp);
 if(/^\/(?:zh\/|en\/|ru\/|ja\/)?legacy(?:\/|$)/.test(canonicalPath)&&asset.ok){
  response.headers.set('X-Robots-Tag','noindex, nofollow');
  const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'none'; object-src 'none'";
  if(/\/legacy\/(?:recording|talks\/\d{4}-\d{2}-\d{2})(?:\/index\.html|\/)?$/.test(canonicalPath)){
   response.headers.set('Content-Security-Policy',csp+'; frame-src https://player.bilibili.com https://www.bilibili.com/blackboard/webplayer/mbplayer.html');
  }
 }
 if(canonicalPath==='/food-map/index.json'){
  response.headers.set('Content-Type','application/json; charset=utf-8');
  response.headers.set('Access-Control-Allow-Origin','*');
 }
 if(feed&&asset.ok)response.headers.set('Content-Type','application/atom+xml; charset=utf-8');
 if(fresh){
  response.headers.set('Cache-Control',resourcesPage.test(canonicalPath)?'private, no-store':'no-store');
  response.headers.set('Cloudflare-CDN-Cache-Control','no-store');
 }
 return response;
}
export default {fetch:(request,env)=>handle(request,env)};
