const encoder=new TextEncoder();
const table=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
export function crc32(bytes){let crc=0xffffffff;for(const b of bytes)crc=table[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
// ZIP STORE: no compression, no Zip64. Intended for small browser-local projects (<100 MB).
export function zipBytes(files){
 const chunks=[],central=[];let offset=0;
 for(const [path,value] of Object.entries(files)){
  const name=encoder.encode(path),data=typeof value==='string'?encoder.encode(value):value,crc=crc32(data);
  const h=new Uint8Array(30+name.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);h.set(name,30);
  const c=new Uint8Array(46+name.length),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint32(16,crc,true);w.setUint32(20,data.length,true);w.setUint32(24,data.length,true);w.setUint16(28,name.length,true);w.setUint32(42,offset,true);c.set(name,46);central.push(c);chunks.push(h,data);offset+=h.length+data.length;
 }
 const size=central.reduce((n,c)=>n+c.length,0),end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,central.length,true);v.setUint16(10,central.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);
 const result=new Uint8Array(offset+size+22);let i=0;for(const chunk of [...chunks,...central,end]){result.set(chunk,i);i+=chunk.length;}return result;
}

/** Read only uncompressed, CRC-checked ZIP files produced by our portable format. */
export function readStoredZip(input,{maxFiles=1200,maxTotalBytes=220*1024*1024}={}){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
 if(bytes.length<22||bytes.length>maxTotalBytes)throw new Error('ZIP 文件大小不合法');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),text=new TextDecoder('utf-8',{fatal:true});
 let eocd=-1;for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--){if(view.getUint32(p,true)===0x06054b50&&p+22+view.getUint16(p+20,true)===bytes.length){eocd=p;break;}}
 if(eocd<0)throw new Error('ZIP 目录损坏或不是标准 ZIP');
 const total=view.getUint16(eocd+10,true),centralSize=view.getUint32(eocd+12,true),centralOffset=view.getUint32(eocd+16,true);
 if(total>maxFiles||view.getUint16(eocd+8,true)!==total||centralOffset+centralSize>eocd||view.getUint16(eocd+4,true)!==0||view.getUint16(eocd+6,true)!==0)throw new Error('ZIP 文件数或目录结构不受支持');
 let p=centralOffset,unzipped=0;const result=new Map();
 for(let index=0;index<total;index++){
  if(p+46>eocd||view.getUint32(p,true)!==0x02014b50)throw new Error('ZIP 目录条目损坏');
  const flags=view.getUint16(p+8,true),method=view.getUint16(p+10,true),crc=view.getUint32(p+16,true),length=view.getUint32(p+20,true),plain=view.getUint32(p+24,true),nameLen=view.getUint16(p+28,true),extra=view.getUint16(p+30,true),comment=view.getUint16(p+32,true),local=view.getUint32(p+42,true);
  if(method!==0||length!==plain||(flags&0x1)||!(flags&0x800))throw new Error('工程 ZIP 只支持未加密、未压缩的 UTF-8 文件');
  if(p+46+nameLen+extra+comment>eocd||local+30>centralOffset)throw new Error('ZIP 条目超出目录边界');
  const path=text.decode(bytes.subarray(p+46,p+46+nameLen));
  if(!path||path.startsWith('/')||path.includes('\\')||path.split('/').some(x=>!x||x==='.'||x==='..')||result.has(path))throw new Error('ZIP 包含不安全或重复的文件路径');
  if(view.getUint32(local,true)!==0x04034b50||view.getUint16(local+8,true)!==0||view.getUint32(local+14,true)!==crc)throw new Error('ZIP 本地条目损坏');
  const start=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);
  if(start+length>centralOffset)throw new Error('ZIP 文件超出有效范围');
  const content=bytes.subarray(start,start+length);
  if(crc32(content)!==crc)throw new Error('ZIP 文件校验失败：'+path);
  unzipped+=length;if(unzipped>maxTotalBytes)throw new Error('工程 ZIP 解包后超过安全大小');
  result.set(path,content);p+=46+nameLen+extra+comment;
 }
 if(p!==centralOffset+centralSize)throw new Error('ZIP 目录大小与内容不一致');
 return result;
}
