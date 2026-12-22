import custom from './styles.json';
/** Facade styles shared by the exterior shader, exterior geometry and interior window cutting, so openings line up. */
export interface Style{bay:number;w:number;sill:number;h:number;mx:number;my:number;inset:number;arch:number;layer:number;store:number;frame:string;trim:string}
export const LAYERS=['brick','brickold','stone','concrete','stucco','siding','metal','panel','shingle','gravelroof','carpet','plaster','planks'] as const;
export const layer=(n:typeof LAYERS[number])=>LAYERS.indexOf(n);
const S=(bay:number,w:number,sill:number,h:number,mx:number,my:number,inset:number,arch:number,l:typeof LAYERS[number],store=0,frame='#e8e4da',trim='#cfc6b2'):Style=>({bay,w,sill,h,mx,my,inset,arch,layer:layer(l),store,frame,trim});
export const STYLES:Record<string,Style>={
 house:S(3.1,1.15,.95,1.35,2,2,.1,0,'siding'),
 brick:S(3,1.5,.9,1.5,2,2,.16,0,'brick'),
 panel:S(3.2,1.9,.55,2,2,1,.14,0,'panel',0,'#2d3236','#8b8d8e'),
 store:S(3.6,1.7,.9,1.6,2,1,.15,0,'stucco',1,'#23282b','#b9b2a4'),
 glass:S(1.7,1.58,.12,3.1,1,2,.07,0,'panel',0,'#7d868c','#9aa1a5'),
 gothic:S(3.5,2,.85,2.5,3,3,.34,1,'brick',0,'#4a4f4c','#d8cdb3'),
 concrete:S(2.7,1.4,.75,2,1,2,.45,0,'concrete',0,'#3a3d3e','#aaa598'),
 brickmod:S(3.6,2.1,.8,1.9,3,1,.22,0,'brick',0,'#3b4042','#c2b9a6'),
 industrial:S(6,2.2,2.1,1,3,1,.08,0,'metal',0,'#555b5e','#84898a'),
 garage:S(8.2,7.5,1.05,1.5,1,1,3,0,'concrete',2,'#8d8a82','#a09c92'),
 stone:S(3.6,1.6,.9,2.5,2,3,.3,2,'stone',0,'#43484a','#cabf9f'),
 brickold:S(3.2,1.35,.85,2.3,2,2,.26,2,'brickold',0,'#e9e3d2','#b9a98a'),
 shed:S(50,0,0,0,1,1,0,0,'siding'),
 reading:S(5.36,3.1,8.2,12.2,4,5,.55,1,'stone',0,'#3b4245','#ddd2b4'),
 gothicstone:S(3.6,2,.85,2.7,3,3,.36,1,'stone',0,'#3b4245','#ddd0b4'),
 precast:S(3.1,1.9,.75,2,2,1,.34,0,'concrete',0,'#3a4044','#c9c6bd'),
 ribbon:S(4.2,4.05,1,1.7,4,1,.2,0,'brick',0,'#2f3437','#b9b1a2'),
 ribbonc:S(4.2,4.05,1,1.7,4,1,.2,0,'concrete',0,'#33383b','#c9bda8'),
 arcade:S(2.6,1.35,.35,3,1,2,.7,0,'brick',0,'#33302c','#b0a692'),
 blank:S(11,1.5,.9,2.4,1,2,.3,0,'brick',0,'#2c2f31','#a39b8d'),
 darkglass:S(3.1,2.35,.1,3.6,1,2,.1,0,'panel',0,'#1d2226','#3a3f43'),
 timber:S(5.2,1.9,.5,2.7,1,1,.12,0,'planks',0,'#23282b','#8f9496'),
 brickglass:S(2.5,1.75,.3,3.1,1,2,.16,0,'brick',0,'#33383b','#85898b'),
 fins:S(1.5,1.42,.1,3.4,1,2,.06,0,'panel',0,'#8d969b','#cfd4d6'),
 oak:S(3.1,1.5,.75,1.65,2,1,.1,0,'brick',0,'#cfd0cc','#4a3a35'),
 slats:S(3.3,1.6,.7,2,2,1,.14,0,'planks',0,'#33312f','#2b2a2a'),
 lantern:S(1.55,1.4,.12,9,1,2,.07,0,'metal',0,'#191b1d','#1d1f21'),
 tudor:S(4.1,2.3,.85,1.75,3,2,.2,0,'brick',0,'#4a4f4c','#cdc0a4'),
 hall:S(6.4,3.6,5.2,8.5,4,4,.45,1,'brick',0,'#3f4542','#cdc0a4'),
 roman:S(3.4,1.15,.8,1.95,1,2,.18,0,'brick',0,'#4c5148','#a3957a'),
 pier:S(5.2,2.7,.02,9,3,1,.22,0,'brick',0,'#8f8f8b','#9d9c97'),
 finhall:S(1.45,.82,.3,2.6,1,1,.4,1,'concrete',0,'#4b4641','#b9b4a6'),
 patch:S(2.5,1.2,.7,1.9,1,1,.12,0,'panel',0,'#2b2d2f','#93583a'),
 /** Sports halls (Hec Ed, the pool): one tall storey of brick with big arched windows high up. */
 sport:S(9,5,9,5.5,1,1,.35,1,'brick',0,'#2f3437','#c2b9a6'),
};
/** Facades matched to one real building, from tools/looks.json via tools/apply_looks.py. Each starts from a base style and overrides what differs. */
for(const [k,o] of Object.entries(custom as Record<string,Partial<Style>&{base:string;mat?:typeof LAYERS[number]}>)){const{base,mat,...r}=o;STYLES[k]={...STYLES[base],...r,...(mat?{layer:layer(mat)}:{})};}
export const SID=Object.keys(STYLES);
if(SID.length>=990)throw new Error('Too many facade styles: ids from 990 up are glass, signs and plain materials');
/** Codes above every facade style: a plain material (PLAIN + layer), lit window glass, and sign lettering. */
export const PLAIN=1000,GLASS=990,SIGN=992;
/** Split a wall of length L into window bays. */
export const bays=(st:Style,L:number)=>L<st.w+.9?0:Math.max(1,Math.round(L/st.bay));
/** Ground-floor elevation: the terrain height at the main entrance, or the low corner. */
export const fitH=(st:Style,fh:number)=>Math.min(st.h,fh-st.sill-.35);
