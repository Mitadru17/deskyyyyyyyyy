/* Subtle idle-only 2D skin. The supplied art remains the rest pose.
 * Upper-body joint displacements are sampled on a shared triangular mesh;
 * the shoe/ground pixels are never deformed. No effect on physics or inputs.
 */
const WIDTH = 192, HEIGHT = 224;
const X = [0, 60, 92, 130, 192], Y = [0, 14, 46, 82, 109, 134];
const WAIST = 134, PHASES = 8, CYCLE_SECONDS = 1.44;
const grids = new WeakMap();

function makeCanvas() {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(WIDTH, HEIGHT);
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = WIDTH; c.height = HEIGHT; return c;
  }
  return null;
}

function initialize(image) {
  try {
    const c = makeCanvas(), ctx = c?.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0);
    const original = ctx.getImageData(0, 0, WIDTH, HEIGHT).data;
    let left = WIDTH - 1, right = 0;
    for (let y = 0; y < WAIST; y++) for (let x = 0; x < WIDTH; x++) {
      if (original[(y * WIDTH + x) * 4 + 3]) { left = Math.min(left,x); right = Math.max(right,x); }
    }
    return { original, left: Math.max(0,left - 4), right: Math.min(WIDTH - 1,right + 4), poses: [] };
  } catch { return null; }
}

// Three normalized skin weights per mesh row: pinned root, lifted chest, quieter hood.
const ROWS = [[0,0,1], [0,0,1], [0,.16,.84], [0,.88,.12], [.61,.39,0], [1,0,0]];
const activeColumns = [.65,.88,1,.92,.68];

function bake(image, batch, phase) {
  const out = makeCanvas(), ctx = out?.getContext('2d');
  if (!ctx) return image;
  ctx.drawImage(image, 0, 0);
  const next = ctx.createImageData(WIDTH, WAIST);
  next.data.set(batch.original.subarray(0,WIDTH*WAIST*4));

  const lift = phase / PHASES;
  const chest = { x: .60 * lift, y: -2.7 * lift };
  const hood = { x: -.90 * lift, y: -1.65 * lift };
  const dx = (row,col) => activeColumns[col] * (ROWS[row][1]*chest.x + ROWS[row][2]*hood.x);
  const dy = (row,col) => activeColumns[col] * (ROWS[row][1]*chest.y + ROWS[row][2]*hood.y);
  const sampleA = batch.original, dst = next.data;
  let j = 0;
  for (let y = 0; y < WAIST; y++) {
    if (y >= Y[j+1]) j++;
    const v = (y-Y[j])/(Y[j+1]-Y[j]);
    let i=0;
    for (let x = batch.left; x <= batch.right; x++) {
      while (x >= X[i+1]) i++;
      const u = (x-X[i])/(X[i+1]-X[i]);
      // Barycentric displacement over each of two triangles in the mesh cell.
      let dX,dY;
      if (u+v <= 1) {
        const q = 1-u-v;
        dX=q*dx(j,i)+u*dx(j,i+1)+v*dx(j+1,i);
        dY=q*dy(j,i)+u*dy(j,i+1)+v*dy(j+1,i);
      } else {
        const q=u+v-1;
        dX=q*dx(j+1,i+1)+(1-u)*dx(j+1,i)+(1-v)*dx(j,i+1);
        dY=q*dy(j+1,i+1)+(1-u)*dy(j+1,i)+(1-v)*dy(j,i+1);
      }
      const sx=Math.min(WIDTH-1.001, Math.max(0,x-dX));
      const sy=Math.min(HEIGHT-1.001, Math.max(0,y-dY));
      const x0=Math.floor(sx),y0=Math.floor(sy),fx=sx-x0,fy=sy-y0;
      const p=(y0*WIDTH+x0)*4, r=p+WIDTH*4, q=(y*WIDTH+x)*4;
      // Premultiplied bilinear sampling prevents dark transparent fringes.
      const a=sampleA[p+3]*(1-fx)*(1-fy), b=sampleA[p+7]*fx*(1-fy);
      const c=sampleA[r+3]*(1-fx)*fy, d=sampleA[r+7]*fx*fy, sum=a+b+c+d;
      dst[q+3]=sum;
      if (sum<.5) { dst[q]=dst[q+1]=dst[q+2]=0; continue; }
      for(let ch=0; ch<3; ch++) dst[q+ch]=(a*sampleA[p+ch]+b*sampleA[p+4+ch]+c*sampleA[r+ch]+d*sampleA[r+4+ch])/sum;
    }
  }
  ctx.putImageData(next,0,0);
  return out;
}

/**
 * Returns an identically sized CanvasImageSource, preserving the original
 * source for neutral/reduced motion, and if Canvas cannot read the image.
 */
export function idleRigFrame(image, elapsedSeconds, motionReduced=false) {
  if (!image || motionReduced || !Number.isFinite(elapsedSeconds)) return image;
  if ((image.naturalWidth ?? image.width) !== WIDTH || (image.naturalHeight ?? image.height) !== HEIGHT) return image;
  const phase=Math.round((.5-.5*Math.cos(2*Math.PI*elapsedSeconds/CYCLE_SECONDS))*PHASES);
  if (phase===0) return image;
  let batch=grids.get(image);
  if (batch===undefined) { batch=initialize(image); grids.set(image,batch); }
  if (!batch) return image;
  if (batch.poses[phase]===undefined) {
    try { batch.poses[phase]=bake(image,batch,phase); } catch { batch.poses[phase]=image; }
  }
  return batch.poses[phase];
}

