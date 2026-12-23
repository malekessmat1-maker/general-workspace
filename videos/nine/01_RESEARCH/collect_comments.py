import json,urllib.request,urllib.parse,sys,concurrent.futures as cf
B='https://www.googleapis.com/youtube/v3/'
def g(p,**k):
    try: return json.load(urllib.request.urlopen(B+p+'?'+urllib.parse.urlencode(k),timeout=30))
    except Exception as e: return {'err':str(e)}
Q=['افلام حماية السيارات PPF مصر تجربتي','فيلم حماية العربية يستاهل ولا لا','اول خدش في العربية الجديدة','نانو سيراميك ولا فيلم حماية','استلام عربية جديدة مصر','العزل الحراري للسيارات فاميه مصر','عيوب افلام الحماية PPF','السايس ركن العربية']
V=[]
for q in Q:
    d=g('search',part='snippet',q=q,type='video',maxResults=12,regionCode='EG',relevanceLanguage='ar')
    if 'err' in d: print(q,d['err'])
    V+=[(i['id']['videoId'],i['snippet']['title'],i['snippet']['channelTitle'],q) for i in d.get('items',[])]
S={v[0]:v for v in V}; 
def com(v):
    d=g('commentThreads',part='snippet',videoId=v,maxResults=100,order='relevance',textFormat='plainText')
    return v,[(i['snippet']['topLevelComment']['snippet']['likeCount'],i['snippet']['topLevelComment']['snippet']['textDisplay'].replace('\n',' ')) for i in d.get('items',[])]
with cf.ThreadPoolExecutor(8) as ex: R=dict(ex.map(com,S))
json.dump({'videos':S,'comments':R},open('owners.json','w'),ensure_ascii=False)
print(len(S),'videos',sum(map(len,R.values())),'comments')
T=['rcBJRafQqgI','xZPafUhm68s','58C6f1VECrY','0WSbs-2G3Bk','DOSEwnQ9ejY','oduat7XyrL4','pomZPc1zW5g','YjP2gNXxfsE','Z7_NSo1YWWQ','EUt4vyIhGoM','pkHoj8AopWY','UcGqWaQSvZo']
with cf.ThreadPoolExecutor(8) as ex: RT=dict(ex.map(com,T))
json.dump(RT,open('tahalip_comments.json','w'),ensure_ascii=False)
for v in T:
    print('##',v)
    for l,c in sorted(RT[v],reverse=True)[:9]: print(l,c[:230])
