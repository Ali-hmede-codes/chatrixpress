/**
 * Loading effect for slow connections, as one small script that runs
 * before the page content is read.
 *
 * Pictures: a box that waits for its picture shimmers (globals.css). When the
 * picture arrives the shimmer stops and the picture fades in.
 *
 * Opening the homepage: `data-opening` on <html> shows titles as shimmering
 * bars in their real place, until the main picture (the one that is not lazy)
 * is there. The limits below
 * keep a slow picture from holding back text that has already arrived. Not on
 * phones, and not for readers who asked for less motion.
 */

/** Longest wait for the main picture once the whole page has arrived. */
export const OPENING_PICTURE_MS = 1500
/** Longest wait in any case, also when the page itself stops half way. */
export const OPENING_MAX_MS = 4000

export const LOADING_EFFECT_SCRIPT = `(function(){try{
var d=document,root=d.documentElement;
function main(img){return img.loading!=='lazy'&&!!img.closest('main')}
function finish(){root.removeAttribute('data-opening')}
d.addEventListener('load',function(e){
var img=e.target;
if(!img||img.tagName!=='IMG'||!img.getAnimations)return;
if(main(img))finish();
var waited=false;
for(var box=img.parentElement,i=0;box&&i<3;i++,box=box.parentElement){
box.getAnimations().forEach(function(a){if(a.animationName==='picture-loading'){a.cancel();waited=true}})}
if(waited&&!main(img))img.animate([{opacity:0},{opacity:1}],{duration:300,easing:'ease-out'})
},true);
if(location.pathname!=='/'||!matchMedia('(min-width:700px) and (prefers-reduced-motion:no-preference)').matches)return;
root.setAttribute('data-opening','');
setTimeout(finish,${OPENING_MAX_MS});
d.addEventListener('DOMContentLoaded',function(){
var img=d.querySelector('main img:not([loading="lazy"])');
if(!img||img.complete)finish();else setTimeout(finish,${OPENING_PICTURE_MS})
})
}catch(e){}})()`
