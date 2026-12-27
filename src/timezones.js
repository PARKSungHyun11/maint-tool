import { resolveLocalZone, zoneAbbreviation } from "../lib/core.js";

export const TZ_LIST = [
  { flag:"🇰🇷", label:"KST", name:"Korea",        zone:"Asia/Seoul" },
  { flag:"🇯🇵", label:"JST", name:"Japan",        zone:"Asia/Tokyo" },
  { flag:"🇨🇳", label:"CST", name:"China",        zone:"Asia/Shanghai" },
  { flag:"🇦🇺", label:"AEST",name:"Australia · Brisbane / Cairns",zone:"Australia/Brisbane" },
  { flag:"🇦🇺", label:"AET", name:"Australia · Sydney / Melbourne", zone:"Australia/Sydney" },
  { flag:"🇦🇺", label:"AWST",name:"Australia · Perth", zone:"Australia/Perth" },
  { flag:"🇦🇺", label:"ACT", name:"Australia · Adelaide", zone:"Australia/Adelaide" },
  { flag:"🇦🇹", label:"CET", name:"Austria",      zone:"Europe/Vienna" },
  { flag:"🇧🇭", label:"AST", name:"Bahrain",      zone:"Asia/Bahrain" },
  { flag:"🇧🇩", label:"BST", name:"Bangladesh",   zone:"Asia/Dhaka" },
  { flag:"🇧🇪", label:"CET", name:"Belgium",      zone:"Europe/Brussels" },
  { flag:"🇧🇷", label:"BRT", name:"Brazil",       zone:"America/Sao_Paulo" },
  { flag:"🇧🇳", label:"BNT", name:"Brunei",       zone:"Asia/Brunei" },
  { flag:"🇰🇭", label:"ICT", name:"Cambodia",     zone:"Asia/Phnom_Penh" },
  { flag:"🇨🇦", label:"ET",  name:"Canada(East)", zone:"America/Toronto" },
  { flag:"🇨🇦", label:"MT",  name:"Canada(Mtn)",  zone:"America/Edmonton" },
  { flag:"🇨🇦", label:"PT",  name:"Canada(West)", zone:"America/Vancouver" },
  { flag:"🇨🇱", label:"CLT", name:"Chile",        zone:"America/Santiago" },
  { flag:"🇨🇴", label:"COT", name:"Colombia",     zone:"America/Bogota" },
  { flag:"🇨🇿", label:"CET", name:"Czech",        zone:"Europe/Prague" },
  { flag:"🇩🇰", label:"CET",  name:"Denmark",     zone:"Europe/Copenhagen" },
  { flag:"🇪🇬", label:"EET", name:"Egypt",        zone:"Africa/Cairo" },
  { flag:"🇪🇹", label:"EAT",  name:"Ethiopia",    zone:"Africa/Addis_Ababa" },
  { flag:"🇫🇮", label:"EET",  name:"Finland",     zone:"Europe/Helsinki" },
  { flag:"🇫🇷", label:"CET", name:"France",       zone:"Europe/Paris" },
  { flag:"🇩🇪", label:"CET", name:"Germany",      zone:"Europe/Berlin" },
  { flag:"🇬🇷", label:"EET", name:"Greece",       zone:"Europe/Athens" },
  { flag:"🇬🇺", label:"ChST",name:"Guam",         zone:"Pacific/Guam" },
  { flag:"🇭🇰", label:"HKT", name:"Hong Kong",    zone:"Asia/Hong_Kong" },
  { flag:"🇭🇺", label:"CET", name:"Hungary",      zone:"Europe/Budapest" },
  { flag:"🇮🇳", label:"IST", name:"India",        zone:"Asia/Kolkata" },
  { flag:"🇮🇩", label:"WITA",name:"Indonesia(Bali)",zone:"Asia/Makassar" },
  { flag:"🇮🇩", label:"WIB", name:"Indonesia(JKT)",zone:"Asia/Jakarta" },
  { flag:"🇮🇪", label:"GMT", name:"Ireland",      zone:"Europe/Dublin" },
  { flag:"🇮🇱", label:"IST", name:"Israel",       zone:"Asia/Jerusalem" },
  { flag:"🇮🇹", label:"CET", name:"Italy",        zone:"Europe/Rome" },
  { flag:"🇰🇿", label:"ALMT",name:"Kazakhstan",   zone:"Asia/Almaty" },
  { flag:"🇰🇼", label:"AST", name:"Kuwait",       zone:"Asia/Kuwait" },
  { flag:"🇰🇬", label:"KGT", name:"Kyrgyzstan",   zone:"Asia/Bishkek" },
  { flag:"🇱🇦", label:"ICT", name:"Laos",         zone:"Asia/Vientiane" },
  { flag:"🇱🇺", label:"CET", name:"Luxembourg",   zone:"Europe/Luxembourg" },
  { flag:"🇲🇴", label:"MOT", name:"Macau",        zone:"Asia/Macau" },
  { flag:"🇲🇾", label:"MYT", name:"Malaysia",     zone:"Asia/Kuala_Lumpur" },
  { flag:"🇲🇻", label:"MVT", name:"Maldives",     zone:"Indian/Maldives" },
  { flag:"🇲🇽", label:"CST", name:"Mexico",       zone:"America/Mexico_City" },
  { flag:"🇲🇳", label:"ULAT",name:"Mongolia",     zone:"Asia/Ulaanbaatar" },
  { flag:"🇲🇲", label:"MMT", name:"Myanmar",      zone:"Asia/Yangon" },
  { flag:"🇳🇵", label:"NPT", name:"Nepal",        zone:"Asia/Kathmandu" },
  { flag:"🇳🇱", label:"CET", name:"Netherlands",  zone:"Europe/Amsterdam" },
  { flag:"🇳🇿", label:"NZT", name:"New Zealand",  zone:"Pacific/Auckland" },
  { flag:"🇳🇴", label:"CET", name:"Norway",       zone:"Europe/Oslo" },
  { flag:"🇴🇲", label:"GST", name:"Oman",         zone:"Asia/Muscat" },
  { flag:"🇵🇰", label:"PKT", name:"Pakistan",     zone:"Asia/Karachi" },
  { flag:"🇵🇼", label:"PWT", name:"Palau",        zone:"Pacific/Palau" },
  { flag:"🇵🇪", label:"PET", name:"Peru",         zone:"America/Lima" },
  { flag:"🇵🇭", label:"PHT", name:"Philippines",  zone:"Asia/Manila" },
  { flag:"🇵🇱", label:"CET",  name:"Poland",      zone:"Europe/Warsaw" },
  { flag:"🇵🇹", label:"WET", name:"Portugal",     zone:"Europe/Lisbon" },
  { flag:"🇶🇦", label:"AST",  name:"Qatar",       zone:"Asia/Qatar" },
  { flag:"🇷🇺", label:"MSK", name:"Russia · Moscow",zone:"Europe/Moscow" },
  { flag:"🇷🇺", label:"VLAT",name:"Russia · Vladivostok",zone:"Asia/Vladivostok" },
  { flag:"🇲🇵", label:"ChST",name:"Saipan",       zone:"Pacific/Saipan" },
  { flag:"🇸🇦", label:"AST",  name:"Saudi Arabia",zone:"Asia/Riyadh" },
  { flag:"🇸🇬", label:"SGT", name:"Singapore",    zone:"Asia/Singapore" },
  { flag:"🇪🇸", label:"CET", name:"Spain",        zone:"Europe/Madrid" },
  { flag:"🇱🇰", label:"SLST",name:"Sri Lanka",    zone:"Asia/Colombo" },
  { flag:"🇸🇪", label:"CET", name:"Sweden",       zone:"Europe/Stockholm" },
  { flag:"🇨🇭", label:"CET", name:"Switzerland",  zone:"Europe/Zurich" },
  { flag:"🇹🇼", label:"TST", name:"Taiwan",       zone:"Asia/Taipei" },
  { flag:"🇹🇭", label:"ICT", name:"Thailand",     zone:"Asia/Bangkok" },
  { flag:"🇹🇷", label:"TRT", name:"Turkey",       zone:"Europe/Istanbul" },
  { flag:"🇦🇪", label:"GST", name:"UAE",          zone:"Asia/Dubai" },
  { flag:"🇬🇧", label:"GMT", name:"United Kingdom",zone:"Europe/London" },
  { flag:"🇺🇸", label:"AKT", name:"USA(Alaska)",  zone:"America/Anchorage" },
  { flag:"🇺🇸", label:"MST",  name:"USA(Arizona)",zone:"America/Phoenix" },
  { flag:"🇺🇸", label:"CT",  name:"USA(Central)", zone:"America/Chicago" },
  { flag:"🇺🇸", label:"ET",  name:"USA(East)",    zone:"America/New_York" },
  { flag:"🇺🇸", label:"HST", name:"USA(Hawaii)",  zone:"Pacific/Honolulu" },
  { flag:"🇺🇸", label:"MT",   name:"USA(Mtn)",    zone:"America/Denver" },
  { flag:"🇺🇸", label:"PT",  name:"USA(West)",    zone:"America/Los_Angeles" },
  { flag:"🇺🇿", label:"UZT", name:"Uzbekistan",   zone:"Asia/Tashkent" },
  { flag:"🇻🇳", label:"ICT", name:"Vietnam",      zone:"Asia/Ho_Chi_Minh" },
];

const TZ_AIRPORT_CODES = {
  "Asia/Colombo": "CMB",
  "Asia/Vladivostok": "VVO",
  "Europe/Moscow": "SVO DME VKO LED",
  "Pacific/Palau": "ROR",
  "Asia/Karachi": "KHI ISB LHE",
  "Asia/Muscat": "MCT",
  "Indian/Maldives": "MLE",
  "Europe/Luxembourg": "LUX",
  "Asia/Vientiane": "VTE LPQ",
  "Asia/Bishkek": "FRU BSZ",
  "Asia/Kuwait": "KWI",
  "Asia/Jerusalem": "TLV",
  "Europe/Dublin": "DUB SNN",
  "Asia/Brunei": "BWN",
  "Asia/Bahrain": "BAH",
  "America/Denver": "DEN SLC",
  "America/Phoenix": "PHX",
  "Asia/Riyadh": "RUH JED DMM",
  "Asia/Qatar": "DOH",
  "Europe/Warsaw": "WAW",
  "Europe/Helsinki": "HEL",
  "Africa/Addis_Ababa": "ADD",
  "Europe/Copenhagen": "CPH",
  "Asia/Seoul": "ICN GMP PUS CJU TAE KWJ MWX USN RSU HIN KUV WJU YNY",
  "Asia/Tokyo": "NRT HND KIX NGO FUK CTS OKA KOJ KMJ KMI OIT NGS KKJ HSG HIJ OKJ YGJ UBJ TAK MYJ TKS KCZ UKB SDJ KIJ AOJ IBR FSZ KMQ TOY AKJ HKD OBO ISG MMY SHI",
  "Asia/Shanghai": "PEK PKX PVG SHA CAN SZX XIY TAO CTU TFU HGH NKG DLC SHE WUH CGO TSN YNJ WEH YNT TNA HRB CGQ DYG KWL XMN CKG KMG HAK SYX CSX FOC HFE NGB WUX EHU",
  "Australia/Brisbane": "BNE CNS OOL",
  "Australia/Sydney": "SYD MEL CBR",
  "Australia/Perth": "PER",
  "Australia/Adelaide": "ADL",
  "Europe/Vienna": "VIE",
  "Asia/Dhaka": "DAC",
  "Europe/Brussels": "BRU LGG",
  "America/Sao_Paulo": "GRU VCP GIG",
  "Asia/Phnom_Penh": "PNH REP SAI KTI",
  "America/Toronto": "YYZ YUL",
  "America/Edmonton": "YYC YEG",
  "America/Vancouver": "YVR",
  "America/Santiago": "SCL",
  "America/Bogota": "BOG",
  "Europe/Prague": "PRG",
  "Africa/Cairo": "CAI",
  "Europe/Paris": "CDG ORY TLS LYS NCE MRS",
  "Europe/Berlin": "FRA MUC BER LEJ CGN HHN DUS HAM XFW STR",
  "Europe/Athens": "ATH",
  "Pacific/Guam": "GUM",
  "Asia/Hong_Kong": "HKG",
  "Europe/Budapest": "BUD",
  "Asia/Kolkata": "DEL BOM MAA BLR HYD CCU",
  "Asia/Makassar": "DPS UPG MDC LOP",
  "Asia/Jakarta": "CGK BTH SUB YIA KNO",
  "Europe/Rome": "FCO MXP VCE LIN BGY",
  "Asia/Almaty": "ALA NQZ",
  "Asia/Macau": "MFM",
  "Asia/Kuala_Lumpur": "KUL BKI SZB PEN LGK JHB KCH",
  "America/Mexico_City": "MEX NLU GDL",
  "Asia/Ulaanbaatar": "UBN ULN",
  "Asia/Yangon": "RGN",
  "Asia/Kathmandu": "KTM",
  "Europe/Amsterdam": "AMS",
  "Pacific/Auckland": "AKL CHC",
  "Europe/Oslo": "OSL",
  "America/Lima": "LIM",
  "Asia/Manila": "MNL CEB CRK TAG KLO MPH PPS DVO ILO",
  "Europe/Lisbon": "LIS",
  "Pacific/Saipan": "SPN",
  "Asia/Singapore": "SIN",
  "Europe/Madrid": "MAD BCN ZAZ",
  "Europe/Stockholm": "ARN",
  "Europe/Zurich": "ZRH BSL GVA",
  "Asia/Taipei": "TPE TSA KHH RMQ TNN",
  "Asia/Bangkok": "BKK DMK HKT CNX USM KBV UTP CEI HDY",
  "Europe/Istanbul": "IST SAW",
  "Asia/Dubai": "DXB AUH DWC SHJ",
  "Europe/London": "LHR LGW STN MAN EMA BHX EDI GLA",
  "America/Anchorage": "ANC",
  "America/Chicago": "ORD DFW IAH MSP MDW RFD MEM STL MCI MSY AUS SAT BNA BFM",
  "America/New_York": "JFK LGA EWR NYC IAD BOS ATL DTW MIA PHL CLT CHS MCO FLL TPA CVG SDF IND PIT CMH BWI DCA",
  "Pacific/Honolulu": "HNL",
  "America/Los_Angeles": "LAX SFO SEA LAS PAE BFI PDX SAN SJC OAK ONT SMF",
  "Asia/Tashkent": "TAS SKD NVI",
  "Asia/Ho_Chi_Minh": "SGN HAN DAD CXR PQC DLI HPH HUI VCA",
};

const TZ_SEARCH_ALIASES = {
  "Asia/Colombo": ["Colombo","콜롬보","스리랑카"],
  "Asia/Vladivostok": ["Vladivostok","블라디보스토크","러시아"],
  "Europe/Moscow": ["Moscow","Saint Petersburg","모스크바","상트페테르부르크","러시아"],
  "Pacific/Palau": ["Koror","코로르","팔라우"],
  "Asia/Karachi": ["Karachi","Islamabad","Lahore","카라치","이슬라마바드","라호르","파키스탄"],
  "Asia/Muscat": ["Muscat","무스카트","오만"],
  "Indian/Maldives": ["Male","Malé","말레","몰디브"],
  "Europe/Luxembourg": ["Luxembourg","룩셈부르크"],
  "Asia/Vientiane": ["Vientiane","Luang Prabang","비엔티안","루앙프라방","라오스"],
  "Asia/Bishkek": ["Bishkek","비슈케크","키르기스스탄"],
  "Asia/Kuwait": ["Kuwait City","쿠웨이트"],
  "Asia/Jerusalem": ["Tel Aviv","텔아비브","이스라엘"],
  "Europe/Dublin": ["Dublin","Shannon","더블린","섀넌","아일랜드"],
  "Asia/Brunei": ["Bandar Seri Begawan","브루나이"],
  "Asia/Bahrain": ["Manama","바레인"],
  "America/Denver": ["Denver","Salt Lake City","덴버","솔트레이크시티","미국"],
  "America/Phoenix": ["Phoenix","피닉스","미국"],
  "Asia/Riyadh": ["Riyadh","Jeddah","Dammam","리야드","제다","담맘","사우디아라비아"],
  "Asia/Qatar": ["Doha","도하","카타르"],
  "Europe/Warsaw": ["Warsaw","바르샤바","폴란드"],
  "Europe/Helsinki": ["Helsinki","헬싱키","핀란드"],
  "Africa/Addis_Ababa": ["Addis Ababa","아디스아바바","에티오피아"],
  "Europe/Copenhagen": ["Copenhagen","코펜하겐","덴마크"],
  "Asia/Seoul": ["Seoul","Incheon","Gimpo","Busan","Jeju","Korea","서울","인천","김포","부산","제주","한국","Gimhae","Daegu","Cheongju","Muan","Yangyang","김해","대구","청주","무안","양양"],
  "Asia/Tokyo": ["Tokyo","Narita","Haneda","Osaka","Kansai","Nagoya","Fukuoka","Sapporo","Okinawa","Japan","도쿄","나리타","하네다","오사카","간사이","나고야","후쿠오카","삿포로","오키나와","일본","Kagoshima","Kumamoto","Miyazaki","Oita","Nagasaki","Kitakyushu","Saga","Hiroshima","Okayama","Yonago","Takamatsu","Matsuyama","Tokushima","Kobe","Sendai","Niigata","Aomori","Ibaraki","Shizuoka","Komatsu","Toyama","Asahikawa","Hakodate","Ishigaki","Miyakojima","가고시마","구마모토","미야자키","오이타","나가사키","기타큐슈","사가","히로시마","오카야마","요나고","다카마쓰","마쓰야마","도쿠시마","고베","센다이","니가타","아오모리","이바라키","시즈오카","고마쓰","도야마","아사히카와","하코다테","이시가키","미야코지마"],
  "Asia/Shanghai": ["Beijing","Shanghai","Guangzhou","Shenzhen","Xian","Qingdao","Chengdu","Hangzhou","Nanjing","Dalian","Shenyang","Wuhan","Zhengzhou","Tianjin","China","베이징","상하이","광저우","선전","시안","칭다오","청두","항저우","난징","다롄","선양","우한","정저우","톈진","중국","Yanji","Weihai","Yantai","Jinan","Harbin","Changchun","Zhangjiajie","Guilin","Xiamen","Chongqing","Kunming","Haikou","Sanya","Changsha","옌지","연길","웨이하이","위해","옌타이","연태","지난","제남","하얼빈","창춘","장춘","장자제","장가계","구이린","계림","샤먼","충칭","중경","쿤밍","곤명","하이커우","싼야","창사","장사","북경","상해","심천","서안","청도","성도","항주","남경","대련","심양","천진"],
  "Australia/Brisbane": ["Brisbane","Cairns","Australia","브리즈번","케언스","호주","Gold Coast","골드코스트"],
  "Australia/Sydney": ["Sydney","Melbourne","Australia","시드니","멜버른","호주","Canberra","캔버라"],
  "Australia/Perth": ["Perth","퍼스","호주"],
  "Australia/Adelaide": ["Adelaide","애들레이드","호주"],
  "Europe/Vienna": ["Vienna","Austria","비엔나","빈","오스트리아"],
  "Asia/Dhaka": ["Dhaka","Bangladesh","다카","방글라데시"],
  "Europe/Brussels": ["Brussels","Belgium","브뤼셀","벨기에","Liege","Liège","리에주"],
  "America/Sao_Paulo": ["Sao Paulo","São Paulo","Brazil","상파울루","브라질"],
  "Asia/Phnom_Penh": ["Phnom Penh","Siem Reap","Cambodia","프놈펜","씨엠립","시엠레아프","캄보디아"],
  "America/Toronto": ["Toronto","Montreal","Canada","토론토","몬트리올","캐나다"],
  "America/Edmonton": ["Calgary","Edmonton","Canada","캘거리","에드먼턴","캐나다"],
  "America/Vancouver": ["Vancouver","Canada","밴쿠버","캐나다"],
  "America/Santiago": ["Santiago","Chile","산티아고","칠레"],
  "America/Bogota": ["Bogota","Bogotá","Colombia","보고타","콜롬비아"],
  "Europe/Prague": ["Prague","Czech","프라하","체코"],
  "Africa/Cairo": ["Cairo","Egypt","카이로","이집트"],
  "Europe/Paris": ["Paris","Charles de Gaulle","Orly","France","파리","샤를 드골","오를리","프랑스","Toulouse","Lyon","Nice","Marseille","툴루즈","리옹","니스","마르세유"],
  "Europe/Berlin": ["Frankfurt","Munich","Berlin","Germany","프랑크푸르트","뮌헨","베를린","독일","Leipzig","Cologne","Hahn","Dusseldorf","Hamburg","Stuttgart","라이프치히","쾰른","뒤셀도르프","함부르크","슈투트가르트"],
  "Europe/Athens": ["Athens","Greece","아테네","그리스"],
  "Pacific/Guam": ["Guam","괌"],
  "Asia/Hong_Kong": ["Hong Kong","홍콩"],
  "Europe/Budapest": ["Budapest","Hungary","부다페스트","헝가리"],
  "Asia/Kolkata": ["Delhi","Mumbai","Chennai","Bengaluru","Bangalore","India","델리","뭄바이","첸나이","벵갈루루","방갈로르","인도","Hyderabad","Kolkata","하이데라바드","콜카타"],
  "Asia/Makassar": ["Bali","Denpasar","Indonesia","발리","덴파사르","인도네시아","Makassar","Manado","Lombok","마카사르","마나도","롬복"],
  "Asia/Jakarta": ["Jakarta","Indonesia","자카르타","인도네시아","Batam","Surabaya","Yogyakarta","바탐","수라바야","욕야카르타"],
  "Europe/Rome": ["Rome","Milan","Venice","Italy","로마","밀라노","베네치아","이탈리아"],
  "Asia/Almaty": ["Almaty","Kazakhstan","알마티","카자흐스탄","Astana","아스타나"],
  "Asia/Macau": ["Macau","Macao","마카오"],
  "Asia/Kuala_Lumpur": ["Kuala Lumpur","Kota Kinabalu","Malaysia","쿠알라룸푸르","코타키나발루","말레이시아","Penang","Langkawi","Johor Bahru","Subang","페낭","랑카위","조호르바루","수방"],
  "America/Mexico_City": ["Mexico City","Mexico","멕시코시티","멕시코"],
  "Asia/Ulaanbaatar": ["Ulaanbaatar","Ulan Bator","Mongolia","울란바토르","몽골"],
  "Asia/Yangon": ["Yangon","Myanmar","양곤","미얀마"],
  "Asia/Kathmandu": ["Kathmandu","Nepal","카트만두","네팔"],
  "Europe/Amsterdam": ["Amsterdam","Netherlands","암스테르담","네덜란드"],
  "Pacific/Auckland": ["Auckland","Christchurch","New Zealand","오클랜드","크라이스트처치","뉴질랜드"],
  "Europe/Oslo": ["Oslo","Norway","오슬로","노르웨이"],
  "America/Lima": ["Lima","Peru","리마","페루"],
  "Asia/Manila": ["Manila","Cebu","Clark","Philippines","마닐라","세부","클라크","필리핀","Bohol","Panglao","Kalibo","Boracay","Davao","Puerto Princesa","보홀","칼리보","보라카이","다바오","푸에르토프린세사"],
  "Europe/Lisbon": ["Lisbon","Portugal","리스본","포르투갈"],
  "Pacific/Saipan": ["Saipan","사이판"],
  "Asia/Singapore": ["Singapore","싱가포르"],
  "Europe/Madrid": ["Madrid","Barcelona","Spain","마드리드","바르셀로나","스페인","Zaragoza","사라고사"],
  "Europe/Stockholm": ["Stockholm","Sweden","스톡홀름","스웨덴"],
  "Europe/Zurich": ["Zurich","Switzerland","취리히","스위스","Basel","Geneva","바젤","제네바"],
  "Asia/Taipei": ["Taipei","Kaohsiung","Taiwan","타이베이","가오슝","대만","Taichung","타이중"],
  "Asia/Bangkok": ["Bangkok","Don Mueang","Phuket","Chiang Mai","Thailand","방콕","돈므앙","푸켓","치앙마이","태국","Koh Samui","Krabi","Pattaya","Chiang Rai","코사무이","끄라비","파타야","치앙라이"],
  "Europe/Istanbul": ["Istanbul","Turkey","이스탄불","튀르키예","터키"],
  "Asia/Dubai": ["Dubai","Abu Dhabi","UAE","두바이","아부다비","아랍에미리트"],
  "Europe/London": ["London","Heathrow","Gatwick","Stansted","Manchester","United Kingdom","런던","히스로","개트윅","스탠스테드","맨체스터","영국","Birmingham","Edinburgh","Glasgow","East Midlands","Derby","버밍엄","에든버러","글래스고","더비"],
  "America/Anchorage": ["Anchorage","Alaska","앵커리지","알래스카"],
  "America/Chicago": ["Chicago","Dallas","Houston","Minneapolis","USA","시카고","댈러스","휴스턴","미니애폴리스","미국","Memphis","Rockford","Austin","Nashville","New Orleans","Mobile","멤피스","록퍼드","오스틴","내슈빌","뉴올리언스","모빌"],
  "America/New_York": ["New York","Newark","Washington","Boston","Atlanta","Detroit","USA","뉴욕","뉴어크","워싱턴","보스턴","애틀랜타","디트로이트","미국","Miami","Philadelphia","Charlotte","Charleston","Orlando","Cincinnati","Louisville","Indianapolis","Pittsburgh","마이애미","필라델피아","샬럿","찰스턴","올랜도","신시내티","루이빌","인디애나폴리스","피츠버그"],
  "Pacific/Honolulu": ["Honolulu","Hawaii","호놀룰루","하와이"],
  "America/Los_Angeles": ["Los Angeles","San Francisco","Seattle","Las Vegas","USA","로스앤젤레스","샌프란시스코","시애틀","라스베이거스","미국","Everett","Portland","San Diego","San Jose","Oakland","에버렛","포틀랜드","샌디에이고","새너제이"],
  "Asia/Tashkent": ["Tashkent","Uzbekistan","타슈켄트","우즈베키스탄","Samarkand","Navoi","사마르칸트","나보이"],
  "Asia/Ho_Chi_Minh": ["Ho Chi Minh","Hanoi","Da Nang","Vietnam","호찌민","하노이","다낭","베트남","Nha Trang","Cam Ranh","Phu Quoc","Da Lat","Dalat","Hai Phong","Hue","나트랑","냐짱","깜라인","푸꾸옥","푸꿕","달랏","하이퐁","후에"],
};

const TZ_BY_ID = new Map();
TZ_LIST.forEach(t => {
  TZ_BY_ID.set(t.zone, t);
  if (!TZ_BY_ID.has(t.label)) TZ_BY_ID.set(t.label, t);
});

const TZ_SEARCH_INDEX = new Map(TZ_LIST.map(t => [
  t.zone,
  [
    t.name,
    t.label,
    ...(TZ_AIRPORT_CODES[t.zone] || "").split(/\s+/),
    ...(TZ_SEARCH_ALIASES[t.zone] || []),
  ].filter(Boolean).map(value => value.toLowerCase()),
]));

const TIME_FORMATTERS = new Map();

export function matchesTzSearch(t, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (TZ_SEARCH_INDEX.get(t.zone) || []).some(value =>
    value.startsWith(q) || value.split(/[\s()·/,-]+/).some(word => word.startsWith(q)));
}

// The device zone; UTC when the system reports none or one the browser does not know (e.g. "Etc/Unknown").
export function deviceZoneOrUtc() {
  try { return resolveLocalZone("auto"); } catch { return "UTC"; }
}

function shortZoneName(zone) {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "short" }).formatToParts(new Date())
      .find(part => part.type === "timeZoneName")?.value || "LOC";
  } catch { return "LOC"; }
}

// Phones and browsers still report these older names for zones in the list.
const TZ_OLD_NAMES = {
  "Asia/Calcutta":"Asia/Kolkata", "Asia/Saigon":"Asia/Ho_Chi_Minh", "Asia/Katmandu":"Asia/Kathmandu", "Asia/Rangoon":"Asia/Yangon",
  "Asia/Dacca":"Asia/Dhaka", "Asia/Macao":"Asia/Macau", "Asia/Ulan_Bator":"Asia/Ulaanbaatar",
};

export function findTz(id) {
  const known = TZ_BY_ID.get(TZ_OLD_NAMES[id] || id);
  if (known) return known;
  if (!id) return TZ_LIST[0];
  const zone = resolveLocalZone(id);
  return { flag: "🌐", label: shortZoneName(zone), name: id, zone };
}

export const liveTz = (t, date = new Date()) => ({ ...t, label: zoneAbbreviation(t.label, t.zone, date) });

export function fmtTimeZone(date, timeZone) {
  if (!TIME_FORMATTERS.has(timeZone)) {
    TIME_FORMATTERS.set(timeZone, new Intl.DateTimeFormat("en-GB", {
      timeZone, hourCycle: "h23", hour: "2-digit", minute: "2-digit", second: "2-digit",
    }));
  }
  return TIME_FORMATTERS.get(timeZone).format(date);
}
