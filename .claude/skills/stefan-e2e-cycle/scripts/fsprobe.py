import socket, struct, json, os, sys, array
def call(s, req):
    b=json.dumps(req).encode(); s.sendall(struct.pack('>I',len(b))+b)
    fds=array.array('i'); msg, anc, _, _ = s.recvmsg(4, socket.CMSG_LEN(16))
    for lvl,typ,data in anc:
        if lvl==socket.SOL_SOCKET and typ==socket.SCM_RIGHTS: fds.frombytes(data[:len(data)-len(data)%4])
    while len(msg)<4: msg+=s.recv(4-len(msg))
    n=struct.unpack('>I',msg)[0]; body=b''
    while len(body)<n: body+=s.recv(n-len(body))
    return json.loads(body), list(fds)
s=socket.socket(socket.AF_UNIX); s.connect(sys.argv[1]); home=sys.argv[2]
print('ping', call(s,{'op':'ping'})[0])
r,_=call(s,{'op':'stat','p':home+'/docker-data/volumes'}); print('stat volumes', r.get('st',{}).get('u'), r.get('e'))
r,_=call(s,{'op':'readdir','p':home+'/docker-data/volumes/testinguser_es_data'}); print('readdir 0700 subdir:', len(r.get('ents',[])), 'entries, errno', r.get('e'))
sub=[e for e in r.get('ents',[])]; print('owners there', sorted(set(e['u'] for e in sub))[:5])
r,fds=call(s,{'op':'open','p':home+'/docker-compose.yml','flag':0}); f=os.fdopen(fds[0],'rb'); print('open fd read', len(f.read()), 'bytes')
print('outside', call(s,{'op':'stat','p':'/etc/shadow'})[0].get('e'), call(s,{'op':'stat','p':'/home/testinguser2'})[0].get('e'))
