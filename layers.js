// The layers of the picture and what the user has chosen. On its own, so that shaders can use it too.
export const layers=['Xương','Cơ','Động mạch','Tĩnh mạch','Thần kinh','Dây thần kinh','Mao mạch · minh họa','Gân','Dây chằng']
export const MUSCLE=1,TENDON=7,LIGAMENT=8
export const settings={index:-1,labels:false,opacity:[1,1,.95,.95,.95,.95,.85,1,1],enabled:layers.map((_,i)=>!i)}
