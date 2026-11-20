/**
 * M6 public-delivery gate, run against the ACTUAL site output, not editor
 * records. No internet calls, no credentials, no silent "just ignore" override.
 * The scan is intentionally conservative about clear high-confidence secrets;
 * dynamic code, remote services and encrypted blobs cannot be proved safe.
 */
import {scanPublishedSiteAssets} from './project-preflight.js';

const secretFile=/(?:^|\/)(?:\.env(?:\.[^/]*)?|\.npmrc|\.git(?:\/|$)|\.ssh(?:\/|$)|id_rsa(?:\.pub)?|id_ed25519(?:\.pub)?|credentials(?:\.[a-z0-9]+)?|secrets?(?:\.[a-z0-9]+)?|webcraft-project\.json|homepage-studio-backup[^/]*|[^/]+\.hstudio\.json|[^/]+\.pem|[^/]+\.key)$/i;
const privateDirectory=/(?:^|\/)(?:editor|\.git|node_modules|private|backups)(?:\/|$)/i;
const critical=[
 {id:'private-key',reason:'检测到私钥或证书材料',pattern:/-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/},
 {id:'github-token',reason:'检测到疑似 GitHub 私人访问令牌',pattern:/\bgh[pousr]_[A-Za-z0-9_]{35,}\b/},
 {id:'stripe-secret',reason:'检测到疑似 Stripe 私钥',pattern:/\b(?:sk_live|rk_live)_[A-Za-z0-9]{20,}\b/},
 {id:'aws-key',reason:'检测到疑似 AWS 访问密钥 ID',pattern:/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/},
 {id:'google-private-key',reason:'检测到服务账号私钥字段',pattern:/"private_key"\s*:\s*"-----BEGIN/},
 {id:'webcraft-editor-backup',reason:'公开文件包含 Webcraft 可编辑工程/历史记录',pattern:/(?:webcraft-portable-project|homepage-studio-backup|homepage-studio-history|homepage-studio-source-authority)/}
];
const caution=[
 {id:'external-script',pattern:/<script\b[^>]*\bsrc\s*=\s*["']https?:\/\//i,reason:'包含第三方远程脚本，发布前需确认来源和授权'},
 {id:'inline-script',pattern:/<script\b(?![^>]*type\s*=\s*["'](?:application\/json|application\/ld\+json))[^>]*>[\s\S]*?<\/script>/i,reason:'包含脚本或导出兼容运行时，需在独立网站测试行为'},
 {id:'unsafe-redirect',pattern:/\b(?:location\.href|location\.replace|window\.open)\s*(?:=|\()/i,reason:'存在跳转脚本，发布前请测试是否指向预期网站'}
];
const textTypes=/\.(?:html?|js|mjs|css|json|txt|md|svg|xml|webmanifest|map)$/i;
const maxScanned=5*1024*1024;
const maxPublishFiles=5000;
export function analyzePublishedSite(files,{entry='index.html'}={}){
 if(!files||typeof files!=='object'||Array.isArray(files))throw Error('M6 发布文件清单无效');
 const list=Object.entries(files),blockers=[],warnings=[];
 if(!list.length||list.length>maxPublishFiles)throw Error('M6 发布文件数量不受支持');
 const names=new Set(list.map(([path])=>path));
 if(!names.has(entry))blockers.push({path:entry,code:'missing-entry',reason:'缺少网站首页，不能直接发布'});
 let scanned=0;
 for(const [path,content] of list){
  if(typeof path!=='string'||!path||/[\\\x00-\x1f]/.test(path)||path.split('/').some(item=>!item||item==='..'||item==='.'||item.startsWith('.'))){
   blockers.push({path:String(path).slice(0,120),code:'unsafe-path',reason:'发布资源路径不安全'});continue;
  }
  if(secretFile.test(path)||privateDirectory.test(path)){
   blockers.push({path,code:'private-file',reason:'疑似编辑器私有/凭证文件，不允许加入公开网站'});continue;
  }
  if(!textTypes.test(path))continue;
  const bytes=typeof content==='string'?new TextEncoder().encode(content):content;
  if(!(bytes instanceof Uint8Array))throw Error('M6 发布文件内容格式无效：'+path);
  if(bytes.byteLength>maxScanned){warnings.push({path,code:'large-file',reason:'文本文件超过自动隐私扫描上限，请手动检查'});continue;}
  scanned+=bytes.byteLength;
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{
   warnings.push({path,code:'encoding',reason:'文件不是 UTF-8，无法自动检查敏感内容'});continue;
  }
  for(const item of critical)if(item.pattern.test(text))blockers.push({path,code:item.id,reason:item.reason});
  if(/\.html?$/i.test(path)){
   // Explicit editor manifests are never public. A runtime-only static site
   // can contain a compatible fallback, but not the editing source journal.
   if(/data-studio-project-patches\s*(?:=|>)/i.test(text))
    blockers.push({path,code:'private-manifest',reason:'包含可逆编辑记录，需移除后再发布'});
   for(const item of caution)if(item.pattern.test(text))
    warnings.push({path,code:item.id,reason:item.reason});
  }
 }
 const assets=scanPublishedSiteAssets(files);
 for(const item of assets.warnings)
  warnings.push({path:item.file,code:'missing-asset',reason:'本地引用资源缺失：'+item.resolved});
 return {format:'webcraft-m6-publish-preflight',version:1,entry,
  files:list.length,scannedBytes:scanned,blockers,warnings,
  limitations:['未联网核验远程依赖、动态 JavaScript 请求、第三方授权及服务器运行行为。',
   '只能判断明显的本地凭证和编辑器元数据，不能证明任意页面不含其他个人信息。']};
}
export function requirePublishSafety(files,options){
 const result=analyzePublishedSite(files,options);
 if(result.blockers.length){
  const first=result.blockers[0];
  throw Error('公开网站导出被隐私检查阻止：'+first.path+'（'+first.reason+'）'+
   (result.blockers.length>1?'；另有 '+(result.blockers.length-1)+' 项':''));
 }
 return result;
}
