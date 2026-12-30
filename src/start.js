// Capture the pristine, self-contained document before the app creates UI.
const initial = document.documentElement.dataset.initial
delete document.documentElement.dataset.initial
const original='<!doctype html>\n'+document.documentElement.outerHTML
if(initial && !location.hash && /^[a-z0-9-]{12,55}$/.test(initial)) {
 try {history.replaceState(null,'','#leaf='+initial)}catch{location.hash='leaf='+initial}
}
