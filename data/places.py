"""Named places and metro lines: Overture places + named buildings + a hand-made list -> site/places.json (metres, x east, y north)"""
import sys,json,math,re,heapq,collections;sys.argv=['x'];exec(open('data/city.py').read().split("if __name__=='__main__'")[0])
# hand-checked: category, then name|x|y. The first ones of every group are the famous ones
TOP=dict(
madaniyat='''Mustaqillik maydoni|-900|640;Ezgulik arkasi|-886|518;Amir Temur haykali|4|20;Temuriylar tarixi muzeyi|-55|281;O‘zbekiston tarixi muzeyi|-862|45;O‘zbekiston san’at muzeyi|-143|-928;Tasviriy san’at galereyasi|-702|485;Amaliy san’at muzeyi|-1695|-1111;Navoiy teatri|-679|-215;Milliy akademik drama teatri|-2874|1285;Toshkent sirki|-3067|1510;O‘zbekiston davlat konservatoriyasi|-2052|342;Turkiston saroyi|-843|1090;Xalqlar do‘stligi saroyi|-3204|-278;Anjumanlar saroyi|245|-179;Milliy kutubxona|-429|662;Islom sivilizatsiyasi markazi|-3285|2675;Hazrati Imom majmuasi|-3213|2922;Ko‘kaldosh madrasasi|-3630|1356;Minor masjidi|-357|2705;Shayx Zayniddin masjidi|-6250|1305;Toshkent tarixi muzeyi|-3445|-961;Tabiat muzeyi|-3418|2050;Qo‘g‘irchoq teatri|-1565|-447;Yosh tomoshabinlar teatri|-2123|1436;Yoshlar teatri|-2002|969;Ilhom teatri|-1532|804;Rus drama teatri|-579|-73;Toshkent kurantlari|16|-171;Jasorat monumenti|-541|1378;Shahidlar xotirasi xiyoboni|788|4079;Planetariy|-3133|1718;Toshkent planetariysi|-2697|444;Temir yo‘l texnikasi muzeyi|978|-1693;Abdulla Qodiriy muzeyi|-3023|2097;Qurolli Kuchlari muzeyi|4521|2256;Zangiota majmuasi|-10175|-12680;Uspenskiy sobori|-166|-2252;Karimov muzeyi|-1569|-339;Politexnika muzeyi|-91|-410;Musiqa saroyi|2529|-576;Mukimiy teatri|-2745|-545;Operetta teatri|-5733|-3108;Oqtepa Yunusobod masjidi|3164|5834''',
davlat='''Prezident qarorgohi|-1189|377;Vazirlar Mahkamasi|-1071|173;Oliy Majlis Senati|-615|-424;Oliy Majlis Qonunchilik palatasi|-3422|-619;Toshkent shahar hokimligi|-2638|-85;Moliya vazirligi|-666|595;Tashqi ishlar vazirligi|28|-343;Adliya vazirligi|-218|50;Sog‘liqni saqlash vazirligi|-1407|1101;Oliy ta’lim vazirligi|-5746|4742;Mudofaa vazirligi|4676|2424;Investitsiyalar, sanoat va savdo vazirligi|-234|-591;Iqtisodiyot vazirligi|-1875|-90;Qishloq xo‘jaligi vazirligi|-1127|1067;Maktabgacha ta’lim vazirligi|-2231|-1876;Madaniyat vazirligi|-813|450;Energetika vazirligi|16668|-975;Transport vazirligi|16600|-1100;Bandlik vazirligi|-969|-1231;Markaziy bank|-424|-292;Soliq qo‘mitasi|-2229|1499;Bojxona qo‘mitasi|-6590|-4760;Statistika agentligi|3198|1486;Savdo-sanoat palatasi|-109|-165;Davlat boshqaruvi akademiyasi|-2060|-56;Milliy teleradiokompaniya|-2070|119;Milliy olimpiya qo‘mitasi|-2041|594;Geologiya qo‘mitasi|-141|-1164;Toshkent viloyati hokimligi|-60|-687;Shayxontohur hokimligi|-1493|1286;Mirobod hokimligi|402|-1650;Mirzo Ulug‘bek hokimligi|2257|1006;Yashnobod hokimligi|2046|-2709;Uchtepa hokimligi|-8764|-1753;Olmazor hokimligi|-4608|4337;Yakkasaroy hokimligi|-5130|-3744;Sergeli hokimligi|-4568|-10082;Bektemir hokimligi|4864|-8558;Yangihayot hokimligi|-5152|-12016;Uzbekkosmos agentligi|-4949|-3401;Yoshlar ijodiyot saroyi|-575|457''',
talim='''O‘zbekiston Milliy universiteti (O‘zMU)|-6352|4314;Texnika universiteti (TDTU)|-6168|4696;Axborot texnologiyalari universiteti (TATU)|650|3295;Yuridik universitet|-171|-7;Iqtisodiyot universiteti (TDIU)|-2535|-34;Jahon iqtisodiyoti va diplomatiya universiteti|3445|1422;Jahon tillari universiteti|-7252|-2751;Pedagogika universiteti|-6190|-4324;Vestminster universiteti|183|-503;Inha universiteti|4648|3006;Turin politexnika universiteti|-4813|4488;Webster universiteti|-1511|967;Yangi O‘zbekiston universiteti|1333|548;Sharqshunoslik universiteti|-28|-1089;MDU Toshkent filiali|89|-1197;Transport universiteti|243|-3842;Tibbiyot akademiyasi|-8626|5222;Agrar universitet|5244|5717;Kimyo-texnologiya instituti|-2793|1264;Arxitektura-qurilish universiteti|2164|5479;Irrigatsiya universiteti (TIQXMMI)|1299|1343;Farmatsevtika instituti|-339|-1479;To‘qimachilik instituti|-2861|-3019;Moliya instituti|362|1455;Navoiy nomidagi til va adabiyot universiteti|-2134|-1974;San’at va madaniyat instituti|5272|4506;Xalqaro islom akademiyasi|-1805|1372;Bucheon universiteti|-6940|-4514;Adju universiteti|4917|-3718;Kimyo xalqaro universiteti|-4913|-5912;Singapur MDIS instituti|-6426|-4637;Gubkin universiteti|5218|2711;Pediatriya instituti|4853|4894;Rassomlik va dizayn instituti|-926|-3294;MEI filiali|-5863|6847;MGIMO filiali|3503|1313;Jurnalistika universiteti|-158|1493;British Management University|8425|2057;Central Asian University|12421|1881;Yangi O‘zbekiston universiteti (Yangi Toshkent)|15737|-2371;Pedagogika universiteti (Yangi Toshkent)|16950|-3042;IIV Akademiyasi|7140|1740;TIFT universiteti|11|-595;EMU universiteti|-5463|-2483;Iqtisodiyot va texnologiyalar universiteti|-7064|-2512;Xoreografiya akademiyasi|-2024|-1865;Islom instituti|-3415|3074;TMC instituti|-3693|-3198;Xalqaro ta’lim universiteti|7126|-2319;Astronomiya instituti|1393|1775''',
it='''IT Park Uzbekistan|4786|3428;IT Park Tashkent|2939|-932;Huawei|-280|-1761;Beeline|-158|-322;Ucell|-1250|-1776;Artel zavodi|7449|-5317;Artel|852|-4219;Akfa|-2764|-970;Coca-Cola bog‘i|8013|-5759;Kabel zavodi|3669|3675;O‘zbekiston temir yo‘llari|-255|-773;O‘zbekiston havo yo‘llari|318|-1239;O‘zbekenergo|154|284;UzCaseMash|7604|-5477;O‘zbekfilm|-3526|-1864;Milliy bank (NBU)|325|2735;Aloqabank|-2773|304;Asaka bank|-2848|227;Sanoatqurilishbank|-2772|148;Ipoteka bank|368|352;Kapitalbank|-566|-2495;Fond birjasi|-201|-227;Pul zarbxonasi|-448|372;UzExpoCentre|24|3074;Central Asian Expo|11970|1782;Elektromash|-4870|-11488;INDEX sanoat markazi|-3473|-12229;Carlsberg|6134|-1233;O‘zstandart|-5671|3326;Barakat biznes markazi|-988|-889;Grand Trade biznes markazi|-889|-1004;City Plaza biznes markazi|3441|-724;Poytaxt biznes markazi|953|648''',
hotel='''Hotel Uzbekistan|258|22;Hyatt Regency Tashkent|-142|580;Hilton Tashkent City|-2556|319;InterContinental Tashkent|241|451;Lotte City Hotel Tashkent Palace|-931|-135;Radisson Blu|449|2613;Wyndham Tashkent|47|713;Swissôtel Tashkent|375|-806;Hampton by Hilton|375|-398;DoubleTree by Hilton|3338|-864;Courtyard by Marriott|-997|-3287;JW Marriott Tashkent|-2413|639;Holiday Inn Tashkent City|-2568|304;Crowne Plaza Tashkent|-651|2202;Le Grande Plaza|509|-49;AZIMUT Grand Hotel|309|2939;Mercure Tashkent|-1040|-1751;Ramada by Wyndham|-1334|1510;Ichan Qala Hotel|-1839|-2070;Grand Mir Hotel|-979|-1644;Wyndham Garden|-79|132;Dedeman Hotel|58|696;Ramada Encore|-414|-2737;Mercure Tashkent North|-27|-3251;Mercure Tashkent South|-3158|-4272;Miran International|363|-811;Aura Hotel|782|-1765;Gabrielle Hotel|-1841|-2582''',
savdo='''Tashkent City Mall|-2278|564;Chorsu bozori|-3631|1675;Oloy bozori|422|853;Next Mall|-2534|-1499;Samarqand Darvoza Mall|-4043|597;Riviera Mall|-2125|3190;Compass Mall|4099|-8009;Depo Mall|-9166|-4183;Scopus Mall|-7236|-3062;Integro Mall|-6231|-3762;Atlas Chilonzor|-6535|-3314;Atlas Chimgan|6063|4777;Atlas Yunusobod|2649|6719;High Town City|2598|5035;Seoul Mun|-2889|-1390;Mirobod bozori|-398|-2231;Farhod bozori|-7494|-2836;Abu Saxiy bozori|-9427|-7167;O‘rikzor bozori|-10715|-2699;Malika bozori|-718|2988;Sayram bozori|2658|6730;Navro‘z bozori|8958|4814;Mega Planet|954|6232;Poytaxt savdo markazi|-359|32;Chorsu Gold Center|-3777|1631;Chilonzor savdo markazi|-4794|-3114;Zarafshon savdo markazi|-506|103;Central Plaza|-2323|922;Piramit Mall|-2103|-3321;Ibn Sino savdo majmuasi|-9369|3057;Bek Baraka|-9693|-7539;Mediapark|-3607|375;Ecobozor|5979|4684;Askiya bozori|-2385|-3209;Mercato|-559|2953;Golden Life|-6003|-9799;Sergeli savdo markazi|-4804|-9931;Broadway (Sayilgoh)|-442|147;Globus Mall|-8613|-4393''',
bogi='''Magic City|-2894|-836;Humo Arena|-2321|-353;Milliy stadion (Bunyodkor)|-5608|-3488;Paxtakor stadioni|-1619|482;Lokomotiv stadioni|9635|5558;Olimpiya stadioni|12371|1248;Yangi Toshkent stadioni|16337|-4556;Milliy bog‘|-3500|-1000;Yaponlar bog‘i|250|3400;Toshkent hayvonot bog‘i|2720|3183;Botanika bog‘i|2927|4049;Mirzo Ulug‘bek bog‘i (Central Park)|1628|134;Ekopark|1329|-159;Ashxobod bog‘i|1854|-766;Tashkent Land|409|3131;Anhor bog‘i|-994|1882;Navro‘z bog‘i|-1085|1618;Do‘stlik bog‘i|-2145|-2372;G‘afur G‘ulom bog‘i|-5311|-3310;Lokomotiv bog‘i|5468|4725;Yangi O‘zbekiston bog‘i|13284|1944;Moviy gumbazlar xiyoboni|-1061|-479;Suv sporti saroyi|171|3936;Alpomish sport majmuasi|-6229|3754;Yoshlik sport majmuasi|2215|1451;Ice City|-2663|-1607;Aqualand|1964|4957;Seul bog‘i|-1455|-2000;Tashkent City bog‘i|-2560|430;Bobur bog‘i|-1850|-2440''',
transport='''Toshkent aeroporti|-1069|-5430;Toshkent aeroporti, 3-terminal|-1226|-6711;Shimoliy vokzal|596|-2207;Janubiy vokzal|-4471|-5759;Toshkent avtovokzali|-7238|-5935;Hukumat terminali|9135|784;Teleminora|426|3831''',
shifo='''Shoshilinch tibbiy yordam markazi|-5198|-4709;Bolalar milliy tibbiyot markazi|4970|-784;Akfa Medline|-5909|3517;Kardiologiya markazi|1710|1441;Onkologiya markazi|-6513|3792;Neyroxirurgiya markazi|8630|3475;Endokrinologiya markazi|5202|3187;Mudofaa vazirligi gospitali|4165|3152;Jarrohlik markazi (Vohidov)|-5760|-4198;1-klinik shifoxona|-5003|1096;Ko‘z kasalliklari shifoxonasi|-5182|4848;Perinatal markaz|4649|5951;Markaziy poliklinika|853|-781''')
KIND=collections.OrderedDict(hotel='hotel');AUTO=dict(hotel='hotel',embassy='davlat',museum='madaniyat',history_museum='madaniyat',art_museum='madaniyat',theatre_venue='madaniyat',shopping_mall='savdo',movie_theater='bogi',information_technology_company='it',software_development='it',bank_or_credit_union='it',bank='it',hospital='shifo',stadium_arena='bogi',courthouse='davlat')
b=pq.read_table('city/building.parquet',columns=['id','names','geometry']);bg=shapely.transform(shapely.from_wkb(b['geometry'].to_numpy(zero_copy_only=False)),loc);ok=shapely.is_valid(bg)&(shapely.get_type_id(bg)==3);bg=bg[ok];bt=STRtree(bg)
P=pickle.load(open('data/city.pkl','rb'));rd=[(e['g'],e['w'],e['c']) for e in P['E'] if e['c'] not in('steps','footway','path','cycleway','track')];rt=STRtree([g for g,_,_ in rd])
lat=lambda s:not re.search('[Ѐ-ӿ؀-ۿ一-鿿぀-ヿ가-힯]',s);used={}
def sign(x,y,top):
    """The wall of the building at (x, y) that faces the street: middle, direction it looks, length, a point inside"""
    p=Point(x,y);l=[i for i in bt.query(p.buffer(45 if top else 12)) if bg[i].distance(p)<(45 if top else 12) and bg[i].area>(120 if top else 60)]
    if not l:return None
    i=max(l,key=lambda i:(bg[i].contains(p),bg[i].area/(8+bg[i].distance(p))));q=shapely.geometry.polygon.orient(bg[i].simplify(.5));c=list(q.exterior.coords);best=None
    for (ax,ay),(bx,by) in zip(c,c[1:]):
        L=math.hypot(bx-ax,by-ay)
        if L<5:continue
        mx,my=(ax+bx)/2,(ay+by)/2;nx,ny=(by-ay)/L,-(bx-ax)/L;o=Point(mx+nx*4,my+ny*4)
        if any(bg[j].distance(o)<1.5 for j in bt.query(o.buffer(2)) if j!=i):continue
        r=[(rd[j][0].distance(o)+(12 if rd[j][2]=='service' else 0),j) for j in rt.query(o.buffer(110))]
        if not r:continue
        d,j=min(r);n=rd[j][0].interpolate(rd[j][0].project(o));f=((n.x-mx)*nx+(n.y-my)*ny)/(math.hypot(n.x-mx,n.y-my)+1e-6)
        s=f*60-d+min(L,40)*.8
        if best is None or s>best[0]:best=(s,mx,my,math.atan2(ny,nx),L)
    if not best:return None
    k=used.get(i,0);used[i]=k+1
    if k>1:return None
    q=bg[i].representative_point();return[round(best[1],1),round(best[2],1),round(best[3],2),round(best[4],1),round(q.x,1),round(q.y,1),k]
L=[];cells=collections.defaultdict(list)
def put(n,c,x,y,top):
    for a,bb,m in cells[round(x/60),round(y/60)]:
        if math.hypot(a-x,bb-y)<(4 if top else 28) or m.lower()==n.lower():return
    for i in(-1,0,1):
        for j in(-1,0,1):cells[round(x/60)+i,round(y/60)+j].append((x,y,n))
    s=sign(x,y,top);L.append([n,c,round(x),round(y),top]+([s] if s else []))
for c,s in TOP.items():
    for k,e in enumerate(s.replace('\n','').split(';')):n,x,y=e.split('|');put(n,c,float(x),float(y),2 if k<(14 if c in('madaniyat','talim') else 10) else 1)
print('hand',len(L),'no wall',[l[0] for l in L if len(l)<6])
city_=P['city'];shapely.prepare(city_)
# named universities, colleges and offices of the map itself
for f in('building','land_use'):
    q=pq.read_table(f'city/{f}.parquet',columns=['names','class','geometry']);n=q['names'].to_pylist();k=[i for i,z in enumerate(n) if z and z.get('primary')];q=q.take(k)
    for r,g in zip(q.to_pylist(),shapely.transform(shapely.from_wkb(q['geometry'].to_numpy(zero_copy_only=False)),loc)):
        c={'university':'talim','college':'talim','hotel':'hotel','hospital':'shifo','stadium':'bogi','theme_park':'bogi','water_park':'bogi','library':'madaniyat','government':'davlat','mosque':'madaniyat','office':'it','retail':'savdo'}.get(r['class']);n=re.sub("[ʻʼ`'’]",'‘',r['names']['primary']).strip();p=g.centroid
        if c and lat(n) and 3<len(n)<46 and n[0].isalpha() and g.area>(400 if f=='building' else 2000) and city_.contains(p):put(n,c,p.x,p.y,0)
t=pq.read_table('city/place.parquet',columns=['names','taxonomy','confidence','geometry']);g=shapely.transform(shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False)),loc)
for r,p in zip(t.select(['names','taxonomy','confidence']).to_pylist(),g):
    n=((r['names'] or {}).get('primary') or '').split('|')[0].split(' / ')[0].split(',')[0].strip();c=AUTO.get((r['taxonomy'] or {}).get('primary'))
    if c and lat(n) and 3<len(n)<38 and n[0].isupper() and r['confidence']>.86 and city_.contains(p) and Point(-2480,616).distance(p)>30 and Point(81,-1417).distance(p)>30:put(re.sub("[ʻʼ`'’]",'‘',n) if c!='it' else n,c,p.x,p.y,0)
# ---- metro
RED="Buyuk Ipak Yo‘li;Pushkin;Hamid Olimjon;Amir Temur xiyoboni;Mustaqillik maydoni;Paxtakor;Xalqlar do‘stligi;Milliy bog‘;Novza;Mirzo Ulug‘bek;Chilonzor;Olmazor;Choshtepa;O‘zgarish;Sergeli;Yangihayot;Chinor";BLUE="Beruniy;Tinchlik;Chorsu;G‘afur G‘ulom;Alisher Navoiy;O‘zbekiston;Kosmonavtlar;Oybek;Toshkent;Mashinasozlar;Do‘stlik"
GREEN="Turkiston;Yunusobod;Shahriston;Bodomzor;Minor;Abdulla Qodiriy;Yunus Rajabiy;Mingo‘rik";RING="Texnopark;Yashnobod;Tuzel;Olmos;Rohat;Yangiobod;Qo‘yliq;Matonat;Qiyot;Tolarik;Xonobod;Quruvchilar;Turon;Qipchok"
st,sg=load('segment',['subtype','class']);G=collections.defaultdict(dict);key=lambda p:(round(p[0]),round(p[1]))
for r,s in zip(st,sg):
    if r['subtype']=='rail' and r['class']=='subway':
        c=list(s.coords)
        for a,z in zip(c,c[1:]):
            n=max(1,int(math.dist(a,z)//60));q=[(a[0]+(z[0]-a[0])*k/n,a[1]+(z[1]-a[1])*k/n) for k in range(n+1)]
            for u,v in zip(q,q[1:]):u,v=key(u),key(v);d=math.dist(u,v);G[u][v]=d;G[v][u]=d
nodes=list(G);nt=STRtree([Point(p) for p in nodes])
for i,p in enumerate(nodes): # the two tracks of a line, and gaps in the drawing, are joined at a price
    for j in nt.query(Point(p).buffer(60)):
        q=nodes[j];d=math.dist(p,q)
        if d>.1 and q not in G[p]:G[p][q]=G[q][p]=d*4+30
lm=json.load(open('site/landmarks.json'));S={};inf,ig=load('infrastructure',['names','class'])
for r,q in zip(inf,ig):
    if r['class']=='subway_station':S.setdefault(name(r).replace('ʻ','‘').replace("'",'‘'),(q.centroid.x,q.centroid.y))
def path(a,z):
    s=min(nodes,key=lambda p:math.dist(p,a));e=min(nodes,key=lambda p:math.dist(p,z));D={s:0};H=[(0,s)];B={}
    while H:
        d,u=heapq.heappop(H)
        if u==e:break
        if d>D[u]:continue
        for v,w in G[u].items():
            if d+w<D.get(v,1e18):D[v]=d+w;B[v]=u;heapq.heappush(H,(d+w,v))
    if e not in D:return None
    o=[e]
    while o[-1]!=s:o.append(B[o[-1]])
    return o[::-1]
M=[]
for n,col,l in(('Chilonzor yo‘li','#e23b3b',RED),('O‘zbekiston yo‘li','#3c8dff',BLUE),('Yunusobod yo‘li','#35c26b',GREEN),('Mustaqillikning 30 yilligi yo‘li','#ffb52e',RING)):
    l=l.split(';');miss=[k for k in l if k not in S];
    if miss:print('MISSING',miss,sorted(S))
    l=[k for k in l if k in S];pts=[]
    for a,z in zip(l,l[1:]):
        q=path(S[a],S[z]);d=sum(map(math.dist,q,q[1:])) if q else 0;e=math.dist(S[a],S[z])
        if not q or d>e*1.6+300:print('straight',a,z,round(d),round(e));q=[S[a],S[z]]
        pts+=[S[a]]+q[2:-2]
    pts.append(S[l[-1]]);g=LineString(pts).simplify(6);M.append(dict(n=n,c=col,p=[round(v) for q in g.coords for v in q],s=[[k.replace('Qipchok','Qipchoq').replace('Tolarik','To‘lariq').replace('Mingo‘rik','Ming O‘rik'),round(S[k][0]),round(S[k][1])] for k in l]));print(n,len(l),'stations',round(g.length/1000,1),'km')
json.dump(dict(p=L,m=M),open('site/places.json','w'),ensure_ascii=False,separators=(',',':'));print(len(L),collections.Counter(l[1] for l in L),'with sign',sum(len(l)>5 for l in L),os.path.getsize('site/places.json')//1024,'KB')
