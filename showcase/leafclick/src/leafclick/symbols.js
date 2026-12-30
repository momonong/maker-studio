export function profile(low){
  const y=low?14:6
  return `<svg width="43" height="35" viewBox="0 0 48 36" fill="none" stroke="#555963" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true">
  <path d="M5 31h38" stroke-linecap="round"/>
  <path d="M14 30V${y+9}h20V30" fill="#d8dce0"/>
  <path d="M20 30v-5h8v5"/>
  <path d="M8 ${y+9}l2.2-7q.7-2 3-2h21.6q2.3 0 3 2L40 ${y+9}q.45 2.5-2.3 2.5H10.3Q7.6 ${y+11.5} 8 ${y+9}Z" fill="#f9fafb"/>
  <path d="M10 ${y+8.7}H38" stroke="#d2d5d8" stroke-width="2.5"/></svg>`
}
export function switchIcon(c){
 return `<svg width="38" height="40" viewBox="0 0 44 44" fill="none" stroke-linejoin="round" aria-hidden="true">
 <ellipse cx="23" cy="36" rx="17" ry="4" fill="#000" opacity=".055"/>
 <g stroke="#73777d" stroke-opacity=".42" stroke-width=".8">
 <path d="M4 21v10l18 9 18-9V21" fill="#aab2b9"/>
 <path d="M22 40V25L4 20v11z" fill="#d6dce0"/>
 <path d="M3 20 22 11 41 20v6L22 35 3 26z" fill="#e6e9ea"/>
 <path d="M4 21l4-8 14-6 14 6 4 8-18 9z" fill="#f5f7f8"/>
 <path d="M22 30v5l19-9v-6l-5-7-14 7z" fill="#bfc6cc"/>
 <path d="M3 21l19 9v5L3 26z" fill="#d0d5d9"/>
 <path d="M8 13l14 7 14-7-14-7z" fill="white"/>
 <path d="M12 14l10 5 10-5-10-5z" fill="#85878c"/>
 <path d="M8 23v-4l5 2.5v4M29 27v5l6-3v-5" fill="#8f999f"/>
 </g>
 <g fill="${c}"><path d="M14 7l5 2v-4l4-2 4 2v4l4-2v6l-5 2v2l-5 2-4-2v-2l-3-2z"/>
 <path d="M14 7l4-2 3 1.5 3-2 4 2-2 1 5 .5-3 2-4-.4-3 2-4-2 2-1z"/>
 <path d="M21 11l10-4v6l-5 2v2l-5 2z" fill="black" opacity=".22"/>
 <path d="M14 7l4-2 3 1.5 3-2 4 2-2 1 5 .5-3 2-4-.4-3 2-4-2 2-1z" fill="white" opacity=".35"/>
 </g></svg>`
}
