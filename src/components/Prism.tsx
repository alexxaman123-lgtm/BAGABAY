import { useEffect, useRef } from 'react';

export function Brand() {
  return <span className="bb-brand"><svg width="32" height="32" viewBox="0 0 36 36" aria-hidden>
    <defs><linearGradient id="brand-light" x1="0%" y1="0%" x2="80%" y2="100%"><stop stopColor="#ffd5ff"/><stop offset=".52" stopColor="#bb98ff"/><stop offset="1" stopColor="#7654ff"/></linearGradient></defs>
    <path d="M4 8q0-5 5-5h12a8 8 0 0 1 5 14L12 26V14l9-6H9L4 11Z" fill="url(#brand-light)"/>
    <path d="M4 14 13 8h8L4 20Zm0 9 19-12a11 11 0 0 1 4 6L4 32Z" fill="#9f78ff"/>
    <path d="M7 33 27 19a7.6 7.6 0 0 1-3.5 14H14l10-7.5L12 33Z" fill="url(#brand-light)"/>
  </svg>BAGABAY</span>;
}

/** A moving field of filaments projected from a twisted torus. No texture or video downloads. */
export function Prism() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const el = ref.current!, ctx=el.getContext('2d');
    if (!ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let raf=0,last=-100,x=0,y=0,tx=0,ty=0;
    const pointer=(e:PointerEvent)=>{tx=e.clientX/innerWidth-.5;ty=e.clientY/innerHeight-.5;};
    function frame(ms:number) {
      if (!ctx) return;
      if (!reduced.matches) raf=requestAnimationFrame(frame);
      if (ms-last<32 && !reduced.matches) return;
      last=ms;
      const t=reduced.matches?0:ms/1000;
      x+=(tx-x)*.05; y+=(ty-y)*.05;
      const {width:w,height:h}=el;
      ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);
      ctx.globalCompositeOperation='lighter';
      ctx.rotate(-.6+.25*Math.sin(t*.37)+x*.6);
      const radius=Math.min(w,h)*.287;
      const gradient=ctx.createLinearGradient(-radius,-radius,radius,radius);
      ['#5fffea','#4d91ff','#8255ff','#cd60fc','#ff5485','#ffb277'].forEach((c,i)=>gradient.addColorStop(i/5,c));
      ctx.strokeStyle=gradient;
      const count=w<840?88:126, steps=230;
      for (let j=0;j<count;j++) {
        const v=j/count*Math.PI*2, a=Math.sin(v), b=Math.cos(v);
        ctx.beginPath();
        for (let i=0;i<=steps;i++) {
          const u=i/steps*Math.PI*2, phi=3*u-.55*t;
          const twist=2*u+.39*t, r=1+.14*Math.cos(phi)+.34*a*Math.cos(twist)+.13*b*Math.sin(twist);
          const z=.41*Math.sin(phi)+.35*a*Math.sin(twist)-.15*b*Math.cos(twist);
          const l=r*Math.cos(u), m=r*Math.sin(u), theta=.64+.25*Math.cos(t*.32)+y*.7;
          const d=radius/(1-.17*(z*Math.cos(theta)+m*Math.sin(theta)));
          ctx.lineTo(d*l,d*(m*Math.cos(theta)-z*Math.sin(theta)));
        }
        ctx.closePath();
        ctx.lineWidth=Math.max(.65,radius*.0029);
        ctx.globalAlpha=.16+.29*Math.pow(Math.cos(v*4+t*.5),8);
        ctx.stroke();
      }
      ctx.restore();
    }
    function resize(){
      el.width=Math.max(1,el.clientWidth*Math.min(devicePixelRatio,2)); el.height=Math.max(1,el.clientHeight*Math.min(devicePixelRatio,2));
      cancelAnimationFrame(raf);last=-100; frame(performance.now());
    }
    const size=new ResizeObserver(resize);size.observe(el);
    window.addEventListener('pointermove',pointer); reduced.addEventListener('change',resize);
    return ()=>{cancelAnimationFrame(raf);size.disconnect();window.removeEventListener('pointermove',pointer);reduced.removeEventListener('change',resize);};
  },[]);
  return <div className="bb-orbit" aria-hidden><canvas ref={ref}/></div>;
}
