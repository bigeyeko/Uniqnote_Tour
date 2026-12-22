import { passport } from 'backend/uniqnotePass.web';
import wixWindowFrontend from 'wix-window-frontend';
$w.onReady(() => {
  const frame = $w('#html1');
  // Use the same published tour and shared passport on both sites.
  // Keep the editor preview on the read-only legacy bridge.
  if (wixWindowFrontend.viewMode === 'Site') {
    frame.src = 'https://bigeyeko.github.io/Uniqnote_Tour/';
  }
  frame.onMessage(async event => {
    const msg = event.data;
    if (!msg || msg.channel !== 'uq-pass-1' || !Number.isSafeInteger(msg.id)) return;
    const send = result => frame.postMessage({channel:'uq-reply-1',id:msg.id,result});
    if (wixWindowFrontend.viewMode === 'Preview' && msg.op==='write') {
      send({key:'preview'});
      return;
    }
    try {
      const result = await passport({op:msg.op,version:msg.version,state:msg.state || null});
      send(result);
    } catch (err) { send({key:'retry'}); }
  });
});
