export const INTRO=Object.freeze({seenKey:'ff-drive-seen-v8',motionKey:'ff-motion-paused',bootDeadline:6500,activeDeadline:4360});
export const normalizePath=path=>path.replace(/\/index\.html$/,'/').replace(/\/?$/,'/');
export function browserStorage(w,n){try{return w[n]}catch{return null}}
export function readStorage(s,k){try{return s?.getItem(k)||null}catch{return null}}
export function writeStorage(s,k,v){try{s?.setItem(k,v);return true}catch{return false}}
export function introMode({location,reduced,paused,seen,navigationType,saveData}){if(reduced||paused||saveData)return null;return 'first'}
