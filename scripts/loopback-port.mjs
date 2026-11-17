// Browser-restricted ports above 1023, from Chromium net/base/port_util.cc.
// https://github.com/chromium/chromium/blob/main/net/base/port_util.cc
const restricted=new Set([1719,1720,1723,2049,3659,4045,5060,5061,6000,6566,6665,6666,6667,6668,6669,6697,10080]);
export const isBrowserPort=port=>Number.isInteger(port)&&port>=1024&&port<=65535&&!restricted.has(port);
/** Bind OS-assigned loopback ports, releasing any port that HTTP browsers reject. */
export async function listenBrowserLoopback(server){
 for(let attempt=0;attempt<32;attempt++){
  await new Promise((resolve,reject)=>{const failed=error=>{server.off('error',failed);reject(error);};server.once('error',failed);server.listen(0,'127.0.0.1',()=>{server.off('error',failed);resolve();});});
  if(isBrowserPort(server.address().port))return;
  await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
 }
 throw new Error('无法分配浏览器可用的本地预览端口，请重试');
}
