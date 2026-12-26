// Récepteur SMTP local. Aucun relais ni accès à un serveur extérieur.
const net=require('node:net');
const http=require('node:http');
let received=0;
net.createServer(socket=>{
  let buffer='',data=false;
  socket.setEncoding('utf8');socket.write('220 local ESMTP\r\n');
  socket.on('data',chunk=>{
    buffer+=chunk;
    let end;
    while((end=buffer.indexOf('\r\n'))!==-1){
      const line=buffer.slice(0,end);buffer=buffer.slice(end+2);
      if(data){if(line==='.'){received++;data=false;socket.write('250 Accepted\r\n');}}
      else if(/^DATA/i.test(line)){data=true;socket.write('354 End with dot\r\n');}
      else if(/^QUIT/i.test(line)){socket.end('221 Bye\r\n');}
      else socket.write('250 OK\r\n');
    }
  });
}).listen(2525,'0.0.0.0');
http.createServer((_req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify({received}));})
  .listen(2526,'0.0.0.0');
