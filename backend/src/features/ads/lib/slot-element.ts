/**
 * The `<ad-slot>` element. Pages are cached at the edge for minutes, so the
 * server cannot decide alone which ad is live. The browser decides while the
 * page is being read, before the first paint, from the dates in `data-ads`:
 *
 * - an ad never shows before its start or after its end, even in old HTML;
 * - several live ads in one position take turns, one random pick per visit
 *   (only ads that shared a place before each place got a single ad);
 * - an ad that ends while the page is open is replaced at that moment;
 * - an ad that starts while the page is open waits for the next page view,
 *   so nothing jumps under the reader.
 *
 * It only sets `data-show`; globals.css shows the matching child. Without
 * JavaScript the server's own choice stays.
 */

// Text, not a compiled function, so bundling cannot change what runs in the
// page. tests/unit/ads-slot-element.test.ts runs it as it is.
export const AD_SLOT_SCRIPT = `(function(){
if(!window.customElements||customElements.get('ad-slot'))return;
function pick(ads,net,now,random){var live=[];for(var i=0;i<ads.length;i++)if(ads[i][0]<=now&&now<ads[i][1])live.push(i);return live.length?String(live[Math.floor(random*live.length)]):net?'net':'none'}
customElements.define('ad-slot',class extends HTMLElement{
static get observedAttributes(){return['data-ads']}
connectedCallback(){var s=this;s.skew=Math.max(0,(+s.dataset.now||0)-Date.now());s.wake=function(){if(s.end<=s.now())s.choose();else s.wait()};document.addEventListener('visibilitychange',s.wake);s.choose()}
disconnectedCallback(){clearTimeout(this.timer);document.removeEventListener('visibilitychange',this.wake)}
attributeChangedCallback(){if(this.wake&&this.isConnected)this.choose()}
now(){return Date.now()+this.skew}
choose(){var s=this,ads=[];try{ads=JSON.parse(s.dataset.ads||'[]')}catch(e){}
var show=pick(ads,s.dataset.net==='1',s.now(),Math.random());
s.end=ads[show]?ads[show][1]:Infinity;
if(s.dataset.show!==show)s.dataset.show=show;
s.dispatchEvent(new Event('ad-slot-change'));
s.wait()}
wait(){var s=this;clearTimeout(s.timer);if(s.end<Infinity)s.timer=setTimeout(s.wake,Math.min(s.end-s.now()+50,2147483647))}
})})()`
