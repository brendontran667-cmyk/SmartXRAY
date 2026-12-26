// Lets another part of the page see every shown picture together with the joints found in it.
//  watch.frame(points, picture, screen, time)
//   points: the 33 body landmarks in parts of the picture, null where nothing is known
//   picture: canvas with the camera picture as it came, not mirrored. It is used again, so copy it to keep it.
//   screen: gives the place of a landmark in CSS pixels, as shown
export const watch={frame:null}
