// Required retreat along camera-local +Z. Points are in camera space, looking -Z.
// Asymmetric limits reserve the part of an oversized canvas that is actually visible.
export function perspectivePadding(point,tan,aspect,limits={left:.96,right:.96}) {
  const horizontal=Math.abs(point.x)/(tan*aspect*(point.x<0?limits.left:limits.right));
  const vertical=Math.abs(point.y)/(tan*.96);
  return Math.max(0,horizontal+point.z,vertical+point.z);
}
