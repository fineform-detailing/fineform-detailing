// Server-injected metadata is presentation only; Worker validates every new request independently.
export const releaseMode=()=>document.querySelector('meta[name="ff-release-mode"]')?.content||'preview';
export const liveRelease=()=>releaseMode()==='live';
export const holdRelease=()=>releaseMode()==='hold';
