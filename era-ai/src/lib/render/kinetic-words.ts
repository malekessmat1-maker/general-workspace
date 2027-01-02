/** Words too common to end a kinetic phrase on (sandbox/render/src/kinetic.ts has the renderer's own list for its big words). */
export const KINETIC_STOP = new Set(("a an the and or but so if of to in on at by for from with as is are was were be been am i me my we our us you your he she it its they them their this that these those " +
  "do does did have has had can could will would should may might must not just like really very much more most what who when where why how which there here than then because about into out up down over going gonna let also actually basically some any all").split(" "));

export const bareWord = (w: string) => w.replace(/^[^\p{L}\p{N}$€£%]+|[^\p{L}\p{N}%]+$/gu, "");
