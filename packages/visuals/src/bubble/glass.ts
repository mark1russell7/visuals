import { CircleGeometry, Color, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, type Object3D, type Texture } from "three";
import type { Point3 } from "@mark1russell7/layout-contract";
import type { Highlight } from "../highlight.ts";
import { BUBBLE_FLOOR } from "./fit.ts";

/** The colors of the bubbles of a stage. Each color is a CSS hex color, for example `#22364a`. */
export interface BubbleColors {
  /** The color of the edge of the glass. The middle of the glass is clear. */
  readonly glass: string;
  /** The color of the flat floor. */
  readonly floor: string;
  /** The color of the edge of a bubble that has a highlight. */
  readonly accent: string;
}

/** The part of the picture around the outline of a ball: the soft edge of the glass is in it. */
export const GLASS_MARGIN = 1.03;

/** The sequence of the parts of a bubble in one picture: the live content, then the glass with the picture of a far bubble. */
export const CONTENT_ORDER = 4;
const GLASS_ORDER = 5;

/** The part of the floor of the ball that the disc has. The disc does not go through the glass. */
const FLOOR_RADIUS = Math.sqrt(1 - BUBBLE_FLOOR ** 2) * 0.99;
/** The depth of the floor below the lowest point of the content, as a part of the radius. A content with a floor of its own thus hides the disc. */
const FLOOR_DROP = 0.004;

/** The strength of the edge of the glass for each highlight. */
const EDGE: readonly [number, number, number] = [0.5, 0.8, 1];

// Each ball is one square that touches the outline of the ball in the picture. A fragment calculates the angle between the glass and the sight line.
// The square has the same place for each distance as the picture of a far bubble, so the picture is in the glass with no error of the perspective.
// The square is behind the front of the ball. So each fragment has the depth of the front of the glass, and the floor and the content are behind it.
const GLASS_VERTEX = `
attribute vec4 ball;
attribute vec4 tint;
attribute vec4 tile;
varying vec2 vPlace;
varying vec2 vPicture;
varying vec4 vTint;
varying float vShow;
varying vec2 vBall;
varying vec3 vSight;
varying vec3 vCenter;
void main() {
  vec3 center = (modelViewMatrix * vec4(ball.xyz, 1.0)).xyz;
  float away = length(center);
  float free = away * away - ball.w * ball.w;
  vTint = tint;
  vCenter = center;
  vShow = tile.z > 0.0 ? 1.0 : 0.0;
  vPlace = position.xy * ${GLASS_MARGIN.toFixed(3)};
  vPicture = tile.xy + (position.xy * 0.5 + 0.5) * tile.zw;
  vBall = vec2(away, ball.w);
  // A camera in the ball does not see the outline of the glass.
  if (free <= 0.0001 * ball.w * ball.w) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec3 sight = center / away;
  vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
  vec3 right = cross(sight, up);
  float turn = length(right);
  right = turn > 0.00001 ? right / turn : vec3(1.0, 0.0, 0.0);
  up = cross(right, sight);
  float radius = ball.w * sqrt(free) / away;
  vec3 place = sight * (free / away) + (right * vPlace.x + up * vPlace.y) * radius;
  vSight = place;
  gl_Position = projectionMatrix * vec4(place, 1.0);
}`;

const GLASS_FRAGMENT = `
uniform sampler2D pictures;
uniform mat4 projectionMatrix;
varying vec2 vPlace;
varying vec2 vPicture;
varying vec4 vTint;
varying float vShow;
varying vec2 vBall;
varying vec3 vSight;
varying vec3 vCenter;
void main() {
  float radius = length(vPlace);
  float soft = max(fwidth(radius), 0.0001);
  float inside = 1.0 - smoothstep(1.0 - soft, 1.0, radius);
  // The angle between the glass and the sight line: 1 at the middle of the ball, and 0 at its outline.
  vec3 sight = normalize(vSight);
  float along = dot(sight, vCenter);
  float half2 = max(vBall.y * vBall.y - (vBall.x * vBall.x - along * along), 0.0);
  float facing = sqrt(half2) / vBall.y;
  vec4 front = projectionMatrix * vec4(sight * max(along - sqrt(half2), 0.0), 1.0);
  gl_FragDepth = front.w > 0.0 ? clamp(front.z / front.w * 0.5 + 0.5, 0.0, 1.0) : 0.0;
  float edge = pow(1.0 - facing, 3.0);
  // One small light on the glass, at the top left. It shows that the ball is glass, and it hides no content.
  vec3 out3 = (sight * (along - sqrt(half2)) - vCenter) / vBall.y;
  vec3 light = normalize((viewMatrix * vec4(-0.55, 1.0, 0.35, 0.0)).xyz);
  float shine = pow(max(dot(reflect(sight, out3), light), 0.0), 90.0);
  float glass = min(0.03 + edge * vTint.a, 1.0) * inside;
  float bright = shine * 0.75 * inside;
  vec4 under = vShow > 0.0 ? texture2D(pictures, vPicture) * inside : vec4(0.0);
  // Each color here has its alpha in it.
  vec4 color = vec4(vTint.rgb * glass, glass) + under * (1.0 - glass);
  color = vec4(bright) + color * (1.0 - bright);
  if (color.a <= 0.0) discard;
  gl_FragColor = vec4(color.rgb / color.a, color.a);
  #include <colorspace_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;
}`;

/** One ball in the picture. */
export interface GlassBall {
  readonly center: Point3;
  readonly radius: number;
  readonly highlight: Highlight;
  /** The part of the texture that has the picture of the content: its first corner, and its size. A ball with no picture has no tile. */
  readonly tile?: readonly [x: number, y: number, width: number, height: number] | undefined;
}

/** The glass and the floors of some balls. All of them are two draw calls. */
export interface Glass {
  readonly objects: readonly Object3D[];
  /** This function gives the glass its colors. The next `write` uses them. */
  paint(colors: BubbleColors): void;
  /** This function puts the balls in the picture, the farthest ball first. A list has no more balls than the glass has places. */
  write(balls: readonly GlassBall[]): void;
  /** This function sets the texture of the pictures. */
  setPictures(pictures: Texture | null): void;
  dispose(): void;
}

/** This function makes the glass and the floors for a count of balls. */
export function createGlass(count: number): Glass {
  const square = new PlaneGeometry(2, 2);
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", square.getAttribute("position"));
  geometry.setIndex(square.getIndex());
  const attribute = (name: string): InstancedBufferAttribute => {
    const made = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    geometry.setAttribute(name, made);
    return made;
  };
  const places = attribute("ball");
  const tints = attribute("tint");
  const tiles = attribute("tile");
  const pictures: { value: Texture | null } = { value: null };
  const material = new ShaderMaterial({
    uniforms: { pictures },
    vertexShader: GLASS_VERTEX,
    fragmentShader: GLASS_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    premultipliedAlpha: true,
  });
  const glass = new Mesh(geometry, material);
  glass.renderOrder = GLASS_ORDER;
  // The place of each ball comes from its attributes, so the bounds of the square tell nothing.
  glass.frustumCulled = false;

  const disc = new CircleGeometry(1, 48).rotateX(-Math.PI / 2);
  const flat = new MeshBasicMaterial({ side: DoubleSide });
  const floors = new InstancedMesh(disc, flat, count);
  floors.frustumCulled = false;
  const matrix = new Matrix4();
  const color = new Color();
  let colors: BubbleColors | undefined;

  return {
    objects: [floors, glass],
    paint(next): void {
      colors = next;
      flat.color.set(next.floor);
    },
    write(balls): void {
      const shown = Math.min(balls.length, count);
      geometry.instanceCount = shown;
      floors.count = shown;
      glass.visible = shown > 0;
      floors.visible = shown > 0;
      for (let at = 0; at < shown; at += 1) {
        const { center, radius, highlight, tile } = balls[at]!;
        places.setXYZW(at, center.x, center.y, center.z, radius);
        if (colors !== undefined) color.set(highlight === 0 ? colors.glass : colors.accent);
        tints.setXYZW(at, color.r, color.g, color.b, EDGE[highlight]);
        tiles.setXYZW(at, tile?.[0] ?? 0, tile?.[1] ?? 0, tile?.[2] ?? 0, tile?.[3] ?? 0);
        const wide = radius * FLOOR_RADIUS;
        floors.setMatrixAt(at, matrix.makeScale(wide, 1, wide).setPosition(center.x, center.y - radius * (BUBBLE_FLOOR + FLOOR_DROP), center.z));
      }
      places.needsUpdate = true;
      tints.needsUpdate = true;
      tiles.needsUpdate = true;
      floors.instanceMatrix.needsUpdate = true;
    },
    setPictures(next): void {
      pictures.value = next;
    },
    dispose(): void {
      square.dispose();
      geometry.dispose();
      material.dispose();
      disc.dispose();
      flat.dispose();
      floors.dispose();
    },
  };
}
