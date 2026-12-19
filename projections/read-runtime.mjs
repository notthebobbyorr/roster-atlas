// Main snapshots ship as gzip. Older JSON-only snapshots remain readable.
export async function readRuntime(ready, load) {
  if (ready.runtime_encoding !== 'gzip' && Array.isArray(ready.files) &&
      ready.files.includes('runtime.json') && !ready.files.includes('runtime.json.gz')) {
    return (await load('runtime.json')).json();
  }
  const response = await load('runtime.json.gz');
  if (typeof DecompressionStream === 'function' && response.body?.pipeThrough) {
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
  }
  const {gunzipSync} = await import('./fflate-0.8.2.mjs');
  const bytes = gunzipSync(new Uint8Array(await response.arrayBuffer()));
  return JSON.parse(new TextDecoder().decode(bytes));
}
