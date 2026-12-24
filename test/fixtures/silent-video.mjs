// Construit un petit WebM muet à partir d’une image créée dans le navigateur.
// Les captures de canvas en temps réel peuvent ne produire aucune image en mode headless.
export async function makeSilentVideo(page){
  const data=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#2d5f3f';ctx.fillRect(0,0,160,90);
    ctx.fillStyle='#d4a853';ctx.fillRect(30,20,100,50);
    return canvas.toDataURL('image/webp',0.8).split(',')[1];
  });
  const webp=Buffer.from(data,'base64');let frame;
  for(let p=12;p+8<=webp.length;){
    const length=webp.readUInt32LE(p+4);
    if(webp.toString('ascii',p,p+4)==='VP8 '){frame=webp.subarray(p+8,p+8+length);break;}
    p+=8+length+(length%2);
  }
  if(!frame)throw new Error('Image VP8 indisponible.');
  function size(n){
    for(let length=1;length<=8;length++)if(n<2**(7*length)-1){
      const bytes=Buffer.alloc(length);let value=BigInt(n);
      for(let i=length-1;i>=0;i--){bytes[i]=Number(value&255n);value>>=8n;}
      bytes[0]|=1<<(8-length);return bytes;
    }
    throw new Error('Taille WebM invalide.');
  }
  const element=(id,body)=>Buffer.concat([Buffer.from(id,'hex'),size(body.length),body]);
  const integer=(id,value)=>element(id,Buffer.from(value.toString(16).padStart(Math.ceil(value.toString(16).length/2)*2,'0'),'hex'));
  const string=(id,value)=>element(id,Buffer.from(value));
  const header=element('1a45dfa3',Buffer.concat([integer('4286',1),integer('42f7',1),integer('42f2',4),
    integer('42f3',8),string('4282','webm'),integer('4287',2),integer('4285',2)]));
  const duration=Buffer.alloc(8);duration.writeDoubleBE(500);
  const info=element('1549a966',Buffer.concat([integer('2ad7b1',1000000),element('4489',duration),
    string('4d80','test'),string('5741','test')]));
  const track=element('ae',Buffer.concat([integer('d7',1),integer('73c5',1),integer('83',1),
    string('86','V_VP8'),integer('23e383',100000000),element('e0',Buffer.concat([integer('b0',160),integer('ba',90)]))]));
  const blocks=[];
  for(let i=0;i<5;i++){
    const prefix=Buffer.from([0x81,0,0,0x80]);prefix.writeInt16BE(i*100,1);
    blocks.push(element('a3',Buffer.concat([prefix,frame])));
  }
  const cluster=element('1f43b675',Buffer.concat([integer('e7',0),...blocks]));
  const segment=element('18538067',Buffer.concat([info,element('1654ae6b',track),cluster]));
  return Buffer.concat([header,segment]);
}
