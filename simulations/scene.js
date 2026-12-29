// Один логический пиксель холста остаётся резким при увеличении в CSS.
// Изометрия 2:1. У граней общий порядок цветов: верх, фасад и правая сторона.
window.drawLab = function drawLab(canvas, scene, phase, count, failed, progress = 0) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const ink = '#232339';
  const blue = ['#93ceff', '#447bfa', '#2848b4'];
  const navy = ['#65709b', '#444e76', '#303653'];
  const white = ['#fffdf4', '#e5ebf5', '#a8bedf'];
  const glass = ['#d3fbff', '#5ad4f7', '#4690dc'];
  const gold = ['#fff389', '#ffc42a', '#ed8122'];
  const green = ['#bbf59e', '#53d999', '#159c7a'];
  const red = ['#ffb49a', '#ff694e', '#cc3950'];
  const purple = ['#ddccff', '#9676ff', '#5841c6'];
  const box = ['#ffda92', '#efad52', '#bb6b39'];
  const dark = [ink, ink, ink];
  const px = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const point = (x,y,z=0) => [120 + (x-y)*2, 35+x+y-z];
  // Заполняем ступенчатые столбцы, чтобы диагонали были без сглаживания.
  function block(x,y,z,w,d,h,colors,edge = ink) {
    const [left, top] = point(x,y+d,z+h);
    for (let i=0; i<w+d; i++) {
      const col = left + 2*i;
      const a = top - d + (i<d ? d-1-i : i-d);
      const b = top + (i<w ? i : 2*w-i-1);
      const side = i<w ? colors[1] : colors[2];
      px(col,a,2,b-a+1,colors[0]);
      if (h) px(col,b+1,2,h,side);
      if (edge) {
        px(col,a,2,1,edge);
        px(col,b+h,2,1,edge);
        if (h) px(col,b,2,1,edge);
        if (i===0 || i===w+d-1 || i===w) px(col+(i>=w?1:0),b,1,h,edge);
      }
    }
  }
  const floor = (x,y,w,d,color) => block(x,y,0,w,d,0,[color],null);
  function stripe(x,y,z,w,h,color,side=false) {
    const [u,v] = point(x,y,z);
    for(let i=0;i<w;i++) px(u+(side?-2*i-2:2*i),v+i,2,h,color);
  }
  function sprite(x,y,rows,colors,flip=false) {
    rows.forEach((s,j) => [...s].forEach((letter,i) => {
      if (letter!=='.') px(x+(flip ? s.length-i-1:i),y+j,1,1,colors[letter]);
    }));
  }
  function tree(x,y,small=false) {
    const w=small?4:6;
    floor(x-1,y-2,w+1,w+1,'#589861');
    block(x,y,0,2,2,10,['#ffd596','#a96342','#704431']);
    block(x-w/2+1,y-w/2+1,7,w,w,9,['#bdf978','#61c850','#2d985d']);
    block(x-w/2+2,y-w/2+2,16,w-2,w-2,small?5:7,['#deff94','#a7e65b','#5dbc5e']);
    const [u,v]=point(x,y,9);
    px(u-2*w+2,v+2,3,2,'#90ef66');
    px(u+1,v+2,2,2,'#8de45f');
    px(u-4,v-5,2,1,'#edffc3');
  }
  function crate(x,y,z=0,w=5) {
    block(x,y,z,w,w,w+2,box);
    stripe(x+1,y+w,z+w,1,w-1,'#fff0bd');
    stripe(x+w,y+w-2,z+w,2,2,'#f8e3b8',true);
    stripe(x+1,y+1,z+w+3,w-2,1,'#fffae5');
  }
  function cone(x,y) {
    block(x,y,0,2,2,1,navy);
    const [u,v]=point(x,y,4);
    px(u-2,v,4,5,ink);px(u-1,v-1,2,2,ink);px(u-1,v,2,4,'#ff7236');px(u-1,v+2,2,1,'#fff');
  }
  function van(x,y,color) {
    floor(x-1,y,17,9,'#8894b7');
    block(x,y,3,16,8,4,navy);
    block(x,y,7,10,8,12,white);
    stripe(x+1,y+8,11,8,3,color[1]);
    stripe(x+1,y+8,16,4,2,color[2]);
    block(x+10,y,6,6,8,6,color);
    block(x+10,y,12,5,8,5,glass);
    block(x+10,y,17,5,8,1,color);
    stripe(x+16,y+1,10,6,2,'#fff5b4',true);
    stripe(x+16,y+2,7,4,2,ink,true);
    for (const i of [3,13]) {
      const [u,v]=point(x+i,y+8,4);
      px(u-3,v-3,6,8,ink);px(u-4,v-2,8,6,ink);px(u-2,v-1,4,4,'#8188af');px(u-1,v-1,2,2,'#eef5ff');
    }
  }
  function building(color,shop=false) {
    floor(12,5,34,19,'#95a3c4');
    block(9,6,0,31,17,35,white);
    block(9,6,0,31,17,4,navy);
    stripe(10,23,32,29,6,color[1]);
    stripe(40,7,32,15,6,color[2],true);
    for(let i=0;i<2;i++){
      stripe(40,9+7*i,22,5,12,ink,true);
      stripe(40,10+7*i,21,3,10,'#4c8ed1',true);
      stripe(40,10+7*i,20,1,6,'#89e0fe',true);
      stripe(40,9+7*i,16,5,1,ink,true);
    }
    block(8,5,35,33,19,3,color);
    block(10,7,38,29,15,1,white);
    for(let i=0;i<3;i++) block(13+i*8,9,39,6,5,1,glass);
    block(34,8,39,3,3,5,navy);
    block(34,8,44,3,3,1,white);
    stripe(12,23,23,15,22,ink);
    stripe(13,23,22,13,20,'#394168');
    if(shop) {
      stripe(13,23,20,13,16,'#7cdafe');
      stripe(18,23,20,1,16,ink);
      stripe(23,23,20,1,16,ink);
      stripe(13,23,9,13,1,ink);
      for (let i=0;i<9;i++) block(11+i*3,23,22,3,4,4,i%2 ? white:color,null);
      stripe(11,27,22,27,1,ink);
    } else {
      crate(14,19,0,4);crate(19,19,0,4);crate(17,19,6,4);
      for (let z=23; z>14; z-=3) {
        stripe(13,23,z,13,3,ink);
        stripe(13,23,z,13,2,'#9daccc');
      }
      stripe(13,23,14,13,2,'#ffde49');
      stripe(12,23,28,8,1,'#fff');
      stripe(21,23,28,3,1,'#fffa98');
    }
    stripe(30,23,21,7,20,ink);
    stripe(31,23,20,5,18,color[2]);
    stripe(32,23,18,3,7,'#89e5ff');
    stripe(34,23,9,1,2,'#fff');
    block(30,23,0,7,2,2,white);
    if(!shop) block(29,23,22,9,3,2,color);
  }
  function server(x,y,h,tint) {
    floor(x,y,11,10,'#7d8fb5');
    block(x,y,0,10,8,h,navy);
    block(x,y,h,10,8,2,tint);
    for (let z=4;z<h;z+=6) {
      stripe(x+1,y+8,z+1,8,5,ink);
      stripe(x+2,y+8,z,4,1,'#838eb0');
      stripe(x+7,y+8,z,1,2,failed && phase===3 ? '#ff6148':'#5afeac');
    }
    stripe(x+10,y+2,h-2,3,3,tint[1],true);
  }
  function bot(accent) {
    block(19,13,1,10,9,10,navy);
    block(16,12,9,16,12,7,accent);
    const [x,y]=point(24,18,16);
    px(x-21,y-27,42,26,ink);px(x-18,y-30,36,32,ink);
    px(x-19,y-25,38,22,'#acb8d7');px(x-16,y-28,32,27,'#fffefa');
    px(x-17,y-24,34,19,'#fffefa');
    px(x-14,y-23,28,17,ink);px(x-16,y-21,32,13,ink);
    const glow = failed && phase===3 ? '#ff856e':'#64fad7';
    px(x-10,y-19,4,6,glow);px(x+6,y-19,4,6,glow);
    if (scene==='confirm') {
      px(x-5,y-12,2,2,glow);px(x+3,y-12,2,2,glow);px(x-3,y-10,6,2,glow);
    } else px(x-3,y-11,6,2,glow);
    px(x-1,y-36,2,6,ink);px(x-3,y-40,6,6,ink);px(x-2,y-39,4,4,'#ff694e');
    for (const side of [-26,18]) {
      px(x+side,y-21,8,16,ink);px(x+side+2,y-19,4,12,accent[1]);
    }
  }
  function customer(x,y,facing,tint,alt) {
    floor(x-2,y-2,5,4,'#8a99bf');
    const [u,v]=point(x,y,0);
    sprite(u-8,v-25,[
      '.....######.....','...##bbbbbb##...','..#bbbhhbbbbb#..','..#bhbbbbbbbb#..',
      '.#bbbbbbffbbbb#.','.#bbbfbbfffffb#.','.#bbffbfffffff#.','.#bbfffff#fff##.',
      '.#bffffff#fff#f#','.#bfssfffffff#f#','..#fffssfffffs#.','...##ffsssss##..',
      '....##fffff##...','...#ww##ff#ww#..','..#wwwww##wwww#.','..#wwwwwowwwww#.',
      '..#ccwwwwwowcc#.','..#ffcccccccff#.','..#ffcccccccff#.','...##ddddddd##..',
      '....#ddd#ddd#...','....#ddd#ddd#...','....#ddd#ddd#...','....#hhh#hhh##..',
      '....##########..'
    ],{'#':ink,b:alt?'#874031':'#39304b',h:alt?'#ff9b4c':'#856eac',f:'#ffdfb4',s:'#ef9764',w:tint[1],c:tint[2],d:'#394566',o:'#fff'},facing);
    if (alt) {
      px(u-10,v-20,4,8,ink);px(u-9,v-19,3,6,'#974530');
      px(u-8,v-22,3,2,'#ff455c');
    } else {
      px(u-7,v-25,12,4,ink);px(u-6,v-24,10,3,tint[1]);px(u-10,v-22,15,2,ink);px(u-9,v-22,12,1,tint[0]);
    }
    if (phase===3) {
      const symbol=failed ? ['...##...','...##...','...##...','...##...','........','...##...'] :
        ['......##','.....##.','##..##..','.####...','..##....','........'];
      px(u-6,v-39,13,11,ink);px(u-4,v-37,9,7,'#fff');px(u,v-28,2,2,ink);
      sprite(u-4,v-36,symbol,{'#':failed?'#d43429':'#009969'});
    }
  }
  // Небо остаётся неподвижным, даже во время запуска.
  for(const [x,y] of [[23,29],[198,12]]) {
    px(x,y,30,3,'#fff');px(x+6,y-3,18,4,'#fff');px(x+10,y-6,9,3,'#fff');
    px(x+5,y+3,28,1,'#a9c5e1');px(x-4,y+1,4,2,'#fff');px(x+15,y+6,10,1,'#fff');
  }
  block(0,0,-12,54,46,9,['#938398','#85738b','#62516d']);
  block(0,0,-4,54,46,4,['#b8ee7d','#6fc359','#49a462']);
  for(let i=2;i<51;i+=5) stripe(i,46,-5,2,2,'#aa94aa');
  for(let i=1;i<44;i+=7) stripe(54,i,-5,3,2,'#8d7e97',true);
  floor(4,4,45,38,'#d7e2ee');
  floor(37,3,13,39,'#7985a6');
  floor(4,30,46,11,'#8997b4');
  for(let i=0;i<5;i++) floor(5+7*i,35,4,1,'#fff9cb');
  for(let i=0;i<4;i++) floor(43,4+7*i,1,4,'#fff9cb');
  for(let i=0;i<5;i++) floor(38,30+2*i,9,1,'#f4fcff');
  for(let i=0;i<5;i++) floor(5+i*7,4,1,26,'#becde1');
  for(const [x,y] of [[2,13],[3,23],[5,43],[45,44],[51,21],[14,42],[33,43],[52,14]]) {
    const [u,v]=point(x,y);
    px(u,v-2,2,2,'#4fb566');px(u+2,v-1,2,2,'#63be68');px(u+1,v-3,2,1,'#fffbd9');
  }
  const tint = ({warehouse:blue,delivery:gold,checkout:red,shop:purple,returns:green,bank:blue,rollback:purple,search:green})[scene];
  const storefront = ['shop','checkout','bank','search'].includes(scene);
  const botColor = ({robot:gold,confirm:green,tokens:purple})[scene];
  tree(4,10);tree(4,19,true);
  tree(50,5);tree(51,11,true);
  if (tint) {
    building(tint, storefront);
  } else if (botColor) {
    server(9,8,25,botColor);server(31,6,26,blue);bot(botColor);
    if (scene==='tokens') {
      // Строки переписки в пузыре над терминалом.
      px(157,19,32,20,ink);px(159,21,28,16,'#fffefa');
      px(163,24,17,2,ink);px(163,28,21,2,ink);px(163,32,12,2,ink);
      px(161,39,5,3,ink);px(159,42,4,2,ink);
    }
  } else {
    const units=scene==='scale' ? Math.min(count,5):3;
    for(let i=0;i<units;i++){
      const x=8+(i%3)*12, y=i<3?6:17;
      server(x,y,i%2?42:34,scene==='data'?gold:scene==='nplusone'?green:blue);
    }
    if(units<=3) {
      block(15,18,0,17,5,6,white);
      block(19,19,6,9,2,12,navy);
      stripe(20,21,16,7,8,'#94fcdf');
      stripe(21,21,15,4,1,ink);stripe(21,21,12,3,1,ink);
    }
  }
  tree(4,35);
  const travel = Math.round(progress*4);
  if(scene==='rollback') { crate(11,24);crate(22,24); }
  else if(scene==='returns') { crate(12,25);crate(17,25);crate(14,25,7); }
  else if (scene==='delivery' || scene==='queue') {
    van(7+travel,28,scene==='delivery'?blue:red);crate(25,23);
  } else if (scene==='warehouse') {crate(11,24);crate(16,24);crate(13,24,7);}
  if(scene==='queue') {crate(35,21);crate(40,21);crate(45,21);}
  else van(35+travel,15,scene==='warehouse'?gold:botColor || blue);
  cone(36,27);cone(48,28);
  if(scene==='warehouse') {
    const points=[[24,36],[37,32],[17,39],[46,38],[10,37]];
    points.slice(0,count).forEach(([x,y],i)=> customer(x,y-travel,i%2===1,[red,blue,green,purple,gold][i],i%2===0));
  } else {
    customer(30,35-travel,true,blue,false);
    if(storefront) customer(16,32-travel,false,gold,true);
    if(scene==='delivery') customer(42,38,false,green,true);
  }
  tree(50,38,true);
};
