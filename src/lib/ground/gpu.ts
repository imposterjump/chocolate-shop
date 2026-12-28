import { FRAGMENT, VERTEX } from './shader';

/** What the shader wants to know for one picture, by the names it uses itself. */
type Values = Record<
  | ('uRes' | 'uShift' | 'uLight' | 'uFilm' | 'uT' | 'uPitch' | 'uZoom' | 'uRing' | 'uCalm' | 'uRib')
  | ('uDeep' | 'uBody' | 'uShine' | 'uAir' | 'uEdge' | 'uRibbon'),
  number[]
>;
export type Draw = (target: HTMLCanvasElement, values: Values) => void;

/**
 * One hidden WebGL canvas draws for every place, phones allow only a few of them. "change" gets the function that draws
 * as soon as it can, and null while the phone has taken the canvas away.
 */
export function openGpu(change: (draw: Draw | null) => void) {
  const shared = document.createElement('canvas');
  shared.addEventListener('webglcontextlost', (event) => {
    event.preventDefault(); // otherwise it never comes back
    change(null);
  });
  shared.addEventListener('webglcontextrestored', translate);
  translate();

  /** The shader, in the background. Whoever asks for the result too early waits for it, 0.1 s and more. */
  function translate() {
    const gl = shared.getContext('webgl', { alpha: false, antialias: false, depth: false });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) return;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);

    const background = gl.getExtension('KHR_parallel_shader_compile');
    const look = () => {
      if (background && gl.getProgramParameter(program, background.COMPLETION_STATUS_KHR) === false) {
        requestAnimationFrame(look);
      } else if (gl.getProgramParameter(program, gl.LINK_STATUS)) change(drawWith(gl, program));
    };
    look();
  }
}

function drawWith(gl: WebGLRenderingContext, program: WebGLProgram): Draw {
  // biome-ignore lint/correctness/useHookAtTopLevel: a function of WebGL, not a hook
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const { canvas } = gl;
  const where = new Map<string, WebGLUniformLocation | null>();
  return (target, values) => {
    const { width, height } = target;
    if (canvas.width < width) canvas.width = width;
    if (canvas.height < height) canvas.height = height;
    gl.viewport(0, 0, width, height);
    for (const [name, value] of Object.entries(values)) {
      if (!where.has(name)) where.set(name, gl.getUniformLocation(program, name));
      const location = where.get(name) ?? null;
      if (value.length === 1) gl.uniform1fv(location, value);
      else if (value.length === 2) gl.uniform2fv(location, value);
      else gl.uniform3fv(location, value);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (gl.isContextLost()) return; // the event comes a little later, and the picture would be gone
    target.getContext('2d')?.drawImage(canvas, 0, canvas.height - height, width, height, 0, 0, width, height);
  };
}
