export const INTRO=Object.freeze({seenKey:'ff-drive-seen-v8',motionKey:'ff-motion-paused',bootDeadline:2375,activeDeadline:2375});
export const normalizePath=path=>path.replace(/\/index\.html$/,'/').replace(/\/?$/,'/');
export function browserStorage(w,n){try{return w[n]}catch{return null}}
export function readStorage(s,k){try{return s?.getItem(k)||null}catch{return null}}
export function writeStorage(s,k,v){try{s?.setItem(k,v);return true}catch{return false}}
export function introMode({location,reduced,paused,seen,navigationType,saveData}){if(reduced||paused||saveData||seen||navigationType==='reload'||navigationType==='back_forward'||!['/','/painel/','/links/','/admin/'].includes(normalizePath(location.pathname))||location.search||location.hash)return null;return 'first'}
