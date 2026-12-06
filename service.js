/* UnhaTV local connection service. ES5 for TizenBrew's Node 4.4.3 runtime. */
(function () {
  'use strict';
  var http=require('http'),https=require('https'),dns=require('dns'),net=require('net'),url=require('url'),fs=require('fs'),crypto=require('crypto');
  var WebSocket;try{WebSocket=require(process.version==='v4.4.3'?'ws-old':'ws-new')}catch(ignore){WebSocket=require('ws')}
  var CLOUD='https://unitv-web-production-f56bc539.up.railway.app',PORT=4174,VERSION='1.1.0',ID_BYTES=12;
  var STATE='/home/owner/share/unhatv-cloud-session.json';
  function bytes(value,encoding){return Buffer.from?Buffer.from(value,encoding):new Buffer(value,encoding)}
  function publicAddress(value){
    var type=net.isIP(value),p;
    if(type===4){p=value.split('.').map(Number);return !(p[0]===0||p[0]===10||p[0]===127||p[0]>=224||p[0]===100&&p[1]>=64&&p[1]<=127||p[0]===169&&p[1]===254||p[0]===172&&p[1]>=16&&p[1]<=31||p[0]===192&&(p[1]===168||p[1]===0&&(p[2]===0||p[2]===2))||p[0]===198&&(p[1]===18||p[1]===19||p[1]===51&&p[2]===100)||p[0]===203&&p[1]===0&&p[2]===113)}
    if(type===6){p=value.split(':');var a=parseInt(p[0],16),b=parseInt(p[1]||'0',16);return (a&0xe000)===0x2000&&a!==0x2002&&!(a===0x2001&&(b===0||b===0x0db8))}
    return false;
  }
  function destination(value,kind){
    var u=url.parse(String(value));
    if(['http:','https:'].indexOf(u.protocol)<0||!u.hostname||u.auth||u.hash||u.port&&['80','443'].indexOf(u.port)<0||net.isIP(u.hostname)&&!publicAddress(u.hostname))throw Error('Invalid destination');
    if(kind==='api'&&(u.protocol!=='https:'||['aswkkm.nhhgdcj7.com','bypxdk.39zo5nsz.com'].indexOf(u.hostname)<0||!/^\/api\/portalCore\/[\w/-]+$/.test(u.pathname)||u.search))throw Error('Invalid API');
    return u;
  }
  var allowedRequest=['content-type','apk','apkver','spkgver','x-request-trace','x-client-meta','range','accept','user-agent'];
  function headersOnly(input,names){var out={};Object.keys(input||{}).forEach(function(key){var v=input[key];if(names.indexOf(key.toLowerCase())>=0&&typeof v==='string'&&!/[\r\n]/.test(v))out[key.toLowerCase()]=v});return out}
  function createJobs(peer){
    var jobs={};
    function send(value){if(peer.readyState===1)peer.send(JSON.stringify(value))}
    function finish(id,why){var j=jobs[id];if(!j)return;delete jobs[id];j.finished=true;if(why)send({type:'error',id:id,code:String(why.code||'NETWORK')});if(j.response)j.response.destroy();if(j.request)j.request.destroy()}
    function request(m){
      if(!/^[a-f0-9]{24}$/.test(m.id)||jobs[m.id]||Object.keys(jobs).length>=12||['api','media'].indexOf(m.kind)<0||['GET','POST'].indexOf(m.method)<0||m.kind==='media'&&m.method!=='GET'||typeof m.body!=='string'||bytes(m.body).length>4000000){send({type:'error',id:m.id,code:'REQUEST'});return}
      var u;try{u=destination(m.url,m.kind)}catch(e){send({type:'error',id:m.id,code:'DESTINATION'});return}
      var j=jobs[m.id]={paused:false,finished:false,sending:false,sourceEnded:false},header=bytes(m.id,'hex');
      function complete(){if(!j.finished){send({type:'end',id:m.id});j.finished=true;delete jobs[m.id]}}
      var options={protocol:u.protocol,hostname:u.hostname,port:u.port||(u.protocol==='https:'?443:80),path:u.path,method:m.method,headers:headersOnly(m.headers,allowedRequest),rejectUnauthorized:true,
        lookup:function(host,opts,done){dns.lookup(host,{all:true},function(error,list){if(error)return done(error);if(!list||!list.length||list.some(function(item){return !publicAddress(item.address)}))return done(Error('Private destination'));if(opts&&opts.all)return done(null,list);done(null,list[0].address,list[0].family)})}};
      if(m.body)options.headers['content-length']=bytes(m.body).length;
      j.request=(u.protocol==='https:'?https:http).request(options,function(response){
        if(j.finished){response.destroy();return}j.response=response;
        var h={};['content-type','content-length','content-range','accept-ranges','location'].forEach(function(k){if(typeof response.headers[k]==='string')h[k]=response.headers[k]});
        send({type:'headers',id:m.id,status:response.statusCode,headers:h});
        response.on('data',function(chunk){
          response.pause();if(j.finished||peer.readyState!==1){finish(m.id);return}j.sending=true;
          var offset=0;
          function next(){
            if(j.finished)return;if(offset>=chunk.length){j.sending=false;if(j.sourceEnded)complete();else if(!j.paused)response.resume();return}
            var part=chunk.slice(offset,offset+65536);offset+=part.length;
            peer.send(Buffer.concat([header,part]),{binary:true},function(error){if(error){finish(m.id,error);return}next()});
          }
          next();
        });
        response.on('end',function(){j.sourceEnded=true;if(!j.sending)complete()});
        response.on('error',function(error){finish(m.id,error)});
      });
      j.request.setTimeout(30000,function(){finish(m.id,{code:'TIMEOUT'})});
      j.request.on('error',function(error){finish(m.id,error)});
      j.request.end(m.body||undefined);
    }
    return {message:function(m){if(m.type==='request')request(m);else if(m.type==='cancel')finish(m.id);else if(jobs[m.id]&&m.type==='pause'){jobs[m.id].paused=true;if(jobs[m.id].response)jobs[m.id].response.pause()}else if(jobs[m.id]&&m.type==='resume'){jobs[m.id].paused=false;if(jobs[m.id].response)jobs[m.id].response.resume()}},close:function(){Object.keys(jobs).forEach(function(id){finish(id)})}};
  }

  function startService(options){
    options=options||{};var cloud=options.cloud||CLOUD,port=options.port||PORT,stateFile=options.stateFile||STATE;
    var cookies={},peer=null,worker=null,ready=false,connecting=null,retryTimer=null,lastError='',closing=false,localKey=crypto.randomBytes(24).toString('hex');
    try{var saved=JSON.parse(fs.readFileSync(stateFile,'utf8')).cookies||{};['uv_sid','uv_gate'].forEach(function(k){if(/^[a-f0-9]{64}$/.test(saved[k]||''))cookies[k]=saved[k]})}catch(ignore){}
    function saveCookies(){try{fs.writeFileSync(stateFile,JSON.stringify({cookies:cookies}),{mode:384});fs.chmodSync(stateFile,384)}catch(ignore){}}
    function remember(response){var list=response.headers['set-cookie']||[];list.forEach(function(line){var first=line.split(';')[0],at=first.indexOf('='),key=first.slice(0,at),v=first.slice(at+1);if(['uv_sid','uv_gate'].indexOf(key)<0)return;if(!v||/max-age=0(?:;|$)/i.test(line))delete cookies[key];else cookies[key]=v});if(list.length)saveCookies()}
    function cookieHeader(){return Object.keys(cookies).map(function(k){return k+'='+cookies[k]}).join('; ')}
    function cloudRequest(path,method,body,extra,callback){
      var u=url.parse(cloud),headers=extra||{};headers.cookie=cookieHeader();headers['accept-encoding']='identity';
      if(body&&body.length)headers['content-length']=body.length;
      var completed=false;
      var req=(u.protocol==='https:'?https:http).request({hostname:u.hostname,port:u.port||(u.protocol==='https:'?443:80),path:path,method:method,headers:headers,rejectUnauthorized:true},function(res){completed=true;remember(res);callback(null,res)});
      req.setTimeout(40000,function(){req.destroy()});req.on('error',function(e){if(!completed){completed=true;callback(e)}});req.end(body||undefined);return req;
    }
    function jsonRequest(path,method,data,callback){
      var payload=data===undefined?null:bytes(JSON.stringify(data));
      var completed=false;function finish(error,value){if(completed)return;completed=true;callback(error,value)}
      cloudRequest(path,method,payload,{'content-type':'application/json','x-unitv-request':'1'},function(error,res){if(error)return finish(error);var chunks=[],size=0;res.on('data',function(c){size+=c.length;if(size>16000){finish(Error('RESPONSE'));res.destroy()}else chunks.push(c)});res.on('error',finish);res.on('end',function(){try{var d=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(res.statusCode!==200)return finish(Error(d.error||'SERVER'));finish(null,d)}catch(e){finish(e)}})});
    }
    function ensureRelay(callback){
      if(ready&&peer&&peer.readyState===1)return callback(null);
      if(connecting){connecting.push(callback);return}connecting=[callback];
      function done(error){var waiting=connecting||[];connecting=null;lastError=error?'Conexão local indisponível':'';waiting.forEach(function(fn){fn(error)})}
      jsonRequest('/api/session','GET',undefined,function(error){
        if(error){done(error);return}
        jsonRequest('/api/tv-relay/ticket','POST',{},function(error,result){
          if(error){done(error);return}
          var socket=new WebSocket(cloud.replace(/^https:/,'wss:').replace(/^http:/,'ws:')+'/tv-relay',{rejectUnauthorized:true}),ownWorker=createJobs(socket);peer=socket;worker=ownWorker;
          var timer=setTimeout(function(){socket.close();done(Error('TIMEOUT'))},12000);
          socket.on('open',function(){socket.send(JSON.stringify({type:'hello',ticket:result.ticket}))});
          socket.on('message',function(data,flags){
            if(flags&&flags.binary)return;
            var m;try{m=JSON.parse(String(data))}catch(ignore){return}
            if(m.type==='ready'){clearTimeout(timer);ready=true;done(null)}else ownWorker.message(m);
          });
          socket.on('error',function(){clearTimeout(timer);if(socket===peer&&connecting)done(Error('NETWORK'))});
          socket.on('close',function(){clearTimeout(timer);ownWorker.close();if(socket!==peer)return;ready=false;if(connecting)done(Error('CLOSED'));if(!closing){clearTimeout(retryTimer);retryTimer=setTimeout(function(){ensureRelay(function(){})},15000)}});
        });
      });
    }
    function sendJson(res,status,value){var body=JSON.stringify(value);res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(body)}
    var server=http.createServer(function(req,res){
      var local=['127.0.0.1:'+port,'localhost:'+port],origin=req.headers.origin;
      if(local.indexOf(req.headers.host)<0){sendJson(res,403,{error:'HOST'});return}
      if(req.url==='/__health'&&req.method==='GET'){
        if(origin&&['http://127.0.0.1:8081','http://localhost:8081','null'].indexOf(origin)<0){sendJson(res,403,{error:'ORIGIN'});return}
        if(origin){res.setHeader('access-control-allow-origin',origin);res.setHeader('vary','Origin')}
        sendJson(res,200,{service:'unhatv-local',version:VERSION,protocol:1,relayReady:ready});return;
      }
      if(origin&&local.map(function(h){return 'http://'+h}).indexOf(origin)<0){sendJson(res,403,{error:'ORIGIN'});return}
      if(req.headers['sec-fetch-site']==='cross-site'){sendJson(res,403,{error:'ORIGIN'});return}
      if(!/^\/(?!\/)[^\r\n\\]*$/.test(req.url)||req.url.indexOf('/api/tv-relay/')===0){sendJson(res,404,{error:'NOT_FOUND'});return}
      if(['GET','HEAD','POST'].indexOf(req.method)<0){sendJson(res,405,{error:'METHOD'});return}
      var protectedPath=/^\/(?:api\/|media\/|vod\/|__gate)/.test(req.url),localCookie=String(req.headers.cookie||'').match(/(?:^|;\s*)uv_tv_local=([a-f0-9]{48})(?:;|$)/);
      if(protectedPath&&(!localCookie||localCookie[1]!==localKey)){sendJson(res,403,{error:'TV_ENTRY',message:'Abra o UnhaTV pelo TizenBrew para iniciar a conexão local.'});return}
      if(req.method==='GET'&&(req.url==='/'||req.url.indexOf('/?')===0))res.setHeader('set-cookie','uv_tv_local='+localKey+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000');
      var chunks=[],size=0,tooLarge=false;
      req.on('data',function(c){size+=c.length;if(size>4000000){tooLarge=true;req.destroy()}else chunks.push(c)});
      req.on('end',function(){if(tooLarge)return;var body=Buffer.concat(chunks);
        function proxy(){
          var h=headersOnly(req.headers,['content-type','range','accept','user-agent','if-none-match','x-unitv-request']);
          if(origin)h.origin=cloud;
          cloudRequest(req.url,req.method,body,h,function(error,upstream){
            if(error){if(!res.headersSent)sendJson(res,503,{error:'TV_CLOUD',message:'A TV não conseguiu acessar o site. Tente novamente.'});else res.destroy();return}
            var out={};['content-type','content-length','content-range','accept-ranges','cache-control','etag','vary','content-encoding','referrer-policy','x-content-type-options','location'].forEach(function(k){if(upstream.headers[k]!==undefined)out[k]=upstream.headers[k]});
            if(out.location&&out.location.indexOf(cloud)===0)out.location=out.location.slice(cloud.length)||'/';
            res.writeHead(upstream.statusCode,out);res.on('close',function(){upstream.destroy()});upstream.on('error',function(){res.destroy()});upstream.pipe(res);
          });
        }
        if(req.url.indexOf('/api/')===0||req.url.indexOf('/media/')===0||req.url.indexOf('/vod/')===0)ensureRelay(function(error){if(error){sendJson(res,503,{error:'TV_DISCONNECTED',message:'A conexão local da TV ainda não ficou pronta. Feche e abra o UnhaTV no TizenBrew.'});return}proxy()});else proxy();
      });
    });
    server.on('error',function(){lastError='Não foi possível iniciar a conexão local'});
    server.listen(port,'127.0.0.1',function(){ensureRelay(function(){})});
    return {server:server,close:function(callback){closing=true;clearTimeout(retryTimer);if(worker)worker.close();if(peer)peer.close();server.close(callback)},status:function(){return {ready:ready,error:lastError}}};
  }
  // Tests import the source; TizenBrew evaluates it inside its service sandbox.
  if(typeof module!=='undefined')module.exports={startService:startService,publicAddress:publicAddress,destination:destination,createJobs:createJobs};
  if(typeof tizen!=='undefined')startService();
})();
