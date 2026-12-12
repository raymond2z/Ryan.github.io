/*
 * Bounded-angle implementation for Derby Lab based on fdlibm.
 * https://netlib.org/fdlibm/k_sin.c
 * https://netlib.org/fdlibm/k_cos.c
 * https://netlib.org/fdlibm/s_atan.c
 *
 * Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 * Developed at SunSoft, a Sun Microsystems, Inc. business.
 * Permission to use, copy, modify, and distribute this
 * software is freely granted, provided that this notice
 * is preserved.
 */
(function(root){
'use strict';
// Reuse the same Math object throughout the contact loop, including in embedded viewers.
const {Math}=root;
// Different JS engines can round the same angle one bit apart. After repeated
// wheel impulses this changes the trajectory. Use the same binary64 operations
// everywhere. These functions are only for the finite, bounded inputs below.
function norm(a,b) {
  const scale = Math.max(Math.abs(a),Math.abs(b));
  if (scale === 0) return 0;
  const u=a/scale, v=b/scale;
  return scale*Math.sqrt(u*u+v*v);
}

// The front axle is always ahead of the rear axle when fitting a static pose.
function pitch(dz,dx) {
  const slope = Math.abs(dz/dx);
  let u=slope, base=0, tail=0;
  if(slope>=2.4375){
    u=-1/slope; base=Math.PI/2; tail=6.123233995736766e-17;
  }else if(slope>=1.1875){
    u=(slope-1.5)/(1+1.5*slope); base=.982793723247329; tail=1.3903311031230998e-17;
  }else if(slope>=.6875){
    u=(slope-1)/(slope+1); base=Math.PI/4; tail=3.061616997868383e-17;
  }else if(slope>=.4375){
    u=(2*slope-1)/(2+slope); base=.4636476090008061; tail=2.2698777452961687e-17;
  }
  const q=u*u, p=q*q;
  const a=q*(.3333333333333293+p*(.14285714272503466+p*(.09090887133436507+
    p*(.06661073137387531+p*(.049768779946159324+p*.016285820115365782)))));
  const b=p*(-.19999999999876483+p*(-.11111110405462356+p*(-.0769187620504483+
    p*(-.058335701337905735-p*.036531572744216916))));
  const theta=base-((u*(a+b)-tail)-u);
  return dz<0?-theta:theta;
}

function sine(x,tail) {
  const q=x*x,cube=q*x;
  const a=-.16666666666666632;
  const rest=.00833333333332249+q*(-.0001984126982985795+q*(.0000027557313707070068+
    q*(-2.5050760253406863e-8+q*1.58969099521155e-10)));
  return tail===0 ? x+cube*(a+q*rest) : x-((q*(tail/2-cube*rest)-tail)-cube*a);
}

function cosine(x,tail) {
  const q=x*x,m=Math.abs(x);
  const rest=q*(.0416666666666666+q*(-.001388888888887411+q*(.00002480158728947673+
    q*(-2.7557314351390663e-7+q*(2.087572321298175e-9-q*1.1359647557788195e-11)))));
  // A short binary fraction keeps both subtractions exact near pi/4.
  const offset=m<.3 ? 0 : m>.78125 ? .28125 :
    (m<.5 ? Math.floor(m*4194304)/16777216 : Math.floor(m*2097152)/8388608);
  return (1-offset)-((q/2-offset)-(q*rest-x*tail));
}

// Tilt and pitch are bounded by the solver. Reduce to the nearest quadrant.
function trig(angle,cosineRequested) {
  const k=Math.round(angle/(Math.PI/2));
  const hi=angle-k*1.5707963267341256, lo=k*6.077100506506192e-11;
  const x=hi-lo, tail=(hi-x)-lo;
  const quadrant=(k+cosineRequested)&3;
  const value=(quadrant&1)?cosine(x,tail):sine(x,tail);
  return quadrant<2?value:-value;
}

const api={norm,pitch,sin:x=>trig(x,0),cos:x=>trig(x,1)};
root.DerbyMath=api;
if(typeof module!=='undefined')module.exports=api;
})(globalThis);
