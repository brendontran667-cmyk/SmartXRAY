// Upright square around a face from MoveNet's nose, eyes and ears, in pixels. Null when the
// face is turned away, too small or not found.
export function faceBox(points,w,h){
 const [nose,left,right,earL,earR]=points.map(p=>({x:p.x*w,y:p.y*h,score:p.score}))
 if([nose,left,right].some(p=>!(p.score>.45)))return null
 const dx=left.x-right.x,dy=left.y-right.y,eyes=Math.hypot(dx,dy)
 // MoveNet names the sides of the person, so the left eye is on the right of the picture.
 if(eyes<9||dx<=0)return null
 const angle=Math.atan2(dy,dx),mx=(left.x+right.x)/2,my=(left.y+right.y)/2
 const along=(nose.x-mx)*Math.cos(angle)+(nose.y-my)*Math.sin(angle),down=(nose.y-my)*Math.cos(angle)-(nose.x-mx)*Math.sin(angle)
 if(Math.abs(along)>.55*eyes||down<.1*eyes)return null
 const ears=earL?.score>.3&&earR?.score>.3?Math.hypot(earL.x-earR.x,earL.y-earR.y):0
 const side=Math.max(3.8*eyes,1.65*ears)
 const x=mx+.4*along*Math.cos(angle)-down*Math.sin(angle)*.9,y=my+down*Math.cos(angle)*.9+.4*along*Math.sin(angle)
 return x<0||y<0||x>w||y>h?null:{x,y,side,angle}
}
