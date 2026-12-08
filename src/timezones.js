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
  { flag:"🇧🇩", label:"BST", name:"Bangladesh",   zone:"Asia/Dhaka" },
  { flag:"🇧🇪", label:"CET", name:"Belgium",      zone:"Europe/Brussels" },
  { flag:"🇧🇷", label:"BRT", name:"Brazil",       zone:"America/Sao_Paulo" },
  { flag:"🇰🇭", label:"ICT", name:"Cambodia",     zone:"Asia/Phnom_Penh" },
  { flag:"🇨🇦", label:"ET",  name:"Canada(East)", zone:"America/Toronto" },
  { flag:"🇨🇦", label:"MT",  name:"Canada(Mtn)",  zone:"America/Edmonton" },
  { flag:"🇨🇦", label:"PT",  name:"Canada(West)", zone:"America/Vancouver" },
  { flag:"🇨🇱", label:"CLT", name:"Chile",        zone:"America/Santiago" },
  { flag:"🇨🇴", label:"COT", name:"Colombia",     zone:"America/Bogota" },
  { flag:"🇨🇿", label:"CET", name:"Czech",        zone:"Europe/Prague" },
  { flag:"🇪🇬", label:"EET", name:"Egypt",        zone:"Africa/Cairo" },
  { flag:"🇫🇷", label:"CET", name:"France",       zone:"Europe/Paris" },
  { flag:"🇩🇪", label:"CET", name:"Germany",      zone:"Europe/Berlin" },
  { flag:"🇬🇷", label:"EET", name:"Greece",       zone:"Europe/Athens" },
  { flag:"🇬🇺", label:"ChST",name:"Guam",         zone:"Pacific/Guam" },
  { flag:"🇭🇰", label:"HKT", name:"Hong Kong",    zone:"Asia/Hong_Kong" },
  { flag:"🇭🇺", label:"CET", name:"Hungary",      zone:"Europe/Budapest" },
  { flag:"🇮🇳", label:"IST", name:"India",        zone:"Asia/Kolkata" },
  { flag:"🇮🇩", label:"WITA",name:"Indonesia(Bali)",zone:"Asia/Makassar" },
  { flag:"🇮🇩", label:"WIB", name:"Indonesia(JKT)",zone:"Asia/Jakarta" },
  { flag:"🇮🇹", label:"CET", name:"Italy",        zone:"Europe/Rome" },
  { flag:"🇰🇿", label:"ALMT",name:"Kazakhstan",   zone:"Asia/Almaty" },
  { flag:"🇲🇴", label:"MOT", name:"Macau",        zone:"Asia/Macau" },
  { flag:"🇲🇾", label:"MYT", name:"Malaysia",     zone:"Asia/Kuala_Lumpur" },
  { flag:"🇲🇽", label:"CST", name:"Mexico",       zone:"America/Mexico_City" },
  { flag:"🇲🇳", label:"ULAT",name:"Mongolia",     zone:"Asia/Ulaanbaatar" },
  { flag:"🇲🇲", label:"MMT", name:"Myanmar",      zone:"Asia/Yangon" },
  { flag:"🇳🇵", label:"NPT", name:"Nepal",        zone:"Asia/Kathmandu" },
  { flag:"🇳🇱", label:"CET", name:"Netherlands",  zone:"Europe/Amsterdam" },
  { flag:"🇳🇿", label:"NZT", name:"New Zealand",  zone:"Pacific/Auckland" },
  { flag:"🇳🇴", label:"CET", name:"Norway",       zone:"Europe/Oslo" },
  { flag:"🇵🇪", label:"PET", name:"Peru",         zone:"America/Lima" },
  { flag:"🇵🇭", label:"PHT", name:"Philippines",  zone:"Asia/Manila" },
  { flag:"🇵🇹", label:"WET", name:"Portugal",     zone:"Europe/Lisbon" },
  { flag:"🇲🇵", label:"ChST",name:"Saipan",       zone:"Pacific/Saipan" },
  { flag:"🇸🇬", label:"SGT", name:"Singapore",    zone:"Asia/Singapore" },
  { flag:"🇪🇸", label:"CET", name:"Spain",        zone:"Europe/Madrid" },
  { flag:"🇸🇪", label:"CET", name:"Sweden",       zone:"Europe/Stockholm" },
  { flag:"🇨🇭", label:"CET", name:"Switzerland",  zone:"Europe/Zurich" },
  { flag:"🇹🇼", label:"TST", name:"Taiwan",       zone:"Asia/Taipei" },
  { flag:"🇹🇭", label:"ICT", name:"Thailand",     zone:"Asia/Bangkok" },
  { flag:"🇹🇷", label:"TRT", name:"Turkey",       zone:"Europe/Istanbul" },
  { flag:"🇦🇪", label:"GST", name:"UAE",          zone:"Asia/Dubai" },
  { flag:"🇬🇧", label:"GMT", name:"United Kingdom",zone:"Europe/London" },
  { flag:"🇺🇸", label:"AKT", name:"USA(Alaska)",  zone:"America/Anchorage" },
  { flag:"🇺🇸", label:"CT",  name:"USA(Central)", zone:"America/Chicago" },
  { flag:"🇺🇸", label:"ET",  name:"USA(East)",    zone:"America/New_York" },
  { flag:"🇺🇸", label:"HST", name:"USA(Hawaii)",  zone:"Pacific/Honolulu" },
  { flag:"🇺🇸", label:"PT",  name:"USA(West)",    zone:"America/Los_Angeles" },
  { flag:"🇺🇿", label:"UZT", name:"Uzbekistan",   zone:"Asia/Tashkent" },
  { flag:"🇻🇳", label:"ICT", name:"Vietnam",      zone:"Asia/Ho_Chi_Minh" },
];

const TZ_AIRPORT_CODES = {
  "Asia/Seoul": "ICN GMP PUS CJU TAE KWJ MWX USN RSU HIN KUV WJU YNY",
  "Asia/Tokyo": "NRT HND KIX NGO FUK CTS OKA",
  "Asia/Shanghai": "PEK PKX PVG SHA CAN SZX XIY TAO CTU TFU HGH NKG DLC SHE WUH CGO TSN",
  "Australia/Brisbane": "BNE CNS",
  "Australia/Sydney": "SYD MEL",
  "Australia/Perth": "PER",
  "Australia/Adelaide": "ADL",
  "Europe/Vienna": "VIE",
  "Asia/Dhaka": "DAC",
  "Europe/Brussels": "BRU",
  "America/Sao_Paulo": "GRU",
  "Asia/Phnom_Penh": "PNH REP SAI",
  "America/Toronto": "YYZ YUL",
  "America/Edmonton": "YYC YEG",
  "America/Vancouver": "YVR",
  "America/Santiago": "SCL",
  "America/Bogota": "BOG",
  "Europe/Prague": "PRG",
  "Africa/Cairo": "CAI",
  "Europe/Paris": "CDG ORY",
  "Europe/Berlin": "FRA MUC BER",
  "Europe/Athens": "ATH",
  "Pacific/Guam": "GUM",
  "Asia/Hong_Kong": "HKG",
  "Europe/Budapest": "BUD",
  "Asia/Kolkata": "DEL BOM MAA BLR",
  "Asia/Makassar": "DPS",
  "Asia/Jakarta": "CGK",
  "Europe/Rome": "FCO MXP VCE",
  "Asia/Almaty": "ALA",
  "Asia/Macau": "MFM",
  "Asia/Kuala_Lumpur": "KUL BKI",
  "America/Mexico_City": "MEX",
  "Asia/Ulaanbaatar": "UBN",
  "Asia/Yangon": "RGN",
  "Asia/Kathmandu": "KTM",
  "Europe/Amsterdam": "AMS",
  "Pacific/Auckland": "AKL CHC",
  "Europe/Oslo": "OSL",
  "America/Lima": "LIM",
  "Asia/Manila": "MNL CEB CRK",
  "Europe/Lisbon": "LIS",
  "Pacific/Saipan": "SPN",
  "Asia/Singapore": "SIN",
  "Europe/Madrid": "MAD BCN",
  "Europe/Stockholm": "ARN",
  "Europe/Zurich": "ZRH",
  "Asia/Taipei": "TPE TSA KHH",
  "Asia/Bangkok": "BKK DMK HKT CNX",
  "Europe/Istanbul": "IST SAW",
  "Asia/Dubai": "DXB AUH",
  "Europe/London": "LHR LGW STN MAN",
  "America/Anchorage": "ANC",
  "America/Chicago": "ORD DFW IAH MSP",
  "America/New_York": "JFK EWR IAD BOS ATL DTW",
  "Pacific/Honolulu": "HNL",
  "America/Los_Angeles": "LAX SFO SEA LAS",
  "Asia/Tashkent": "TAS",
  "Asia/Ho_Chi_Minh": "SGN HAN DAD",
};

const TZ_SEARCH_ALIASES = {
  "Asia/Seoul": ["Seoul","Incheon","Gimpo","Busan","Jeju","Korea","서울","인천","김포","부산","제주","한국"],
  "Asia/Tokyo": ["Tokyo","Narita","Haneda","Osaka","Kansai","Nagoya","Fukuoka","Sapporo","Okinawa","Japan","도쿄","나리타","하네다","오사카","간사이","나고야","후쿠오카","삿포로","오키나와","일본"],
  "Asia/Shanghai": ["Beijing","Shanghai","Guangzhou","Shenzhen","Xian","Qingdao","Chengdu","Hangzhou","Nanjing","Dalian","Shenyang","Wuhan","Zhengzhou","Tianjin","China","베이징","상하이","광저우","선전","시안","칭다오","청두","항저우","난징","다롄","선양","우한","정저우","톈진","중국"],
  "Australia/Brisbane": ["Brisbane","Cairns","Australia","브리즈번","케언스","호주"],
  "Australia/Sydney": ["Sydney","Melbourne","Australia","시드니","멜버른","호주"],
  "Australia/Perth": ["Perth","퍼스","호주"],
  "Australia/Adelaide": ["Adelaide","애들레이드","호주"],
  "Europe/Vienna": ["Vienna","Austria","비엔나","빈","오스트리아"],
  "Asia/Dhaka": ["Dhaka","Bangladesh","다카","방글라데시"],
  "Europe/Brussels": ["Brussels","Belgium","브뤼셀","벨기에"],
  "America/Sao_Paulo": ["Sao Paulo","São Paulo","Brazil","상파울루","브라질"],
  "Asia/Phnom_Penh": ["Phnom Penh","Siem Reap","Cambodia","프놈펜","씨엠립","시엠레아프","캄보디아"],
  "America/Toronto": ["Toronto","Montreal","Canada","토론토","몬트리올","캐나다"],
  "America/Edmonton": ["Calgary","Edmonton","Canada","캘거리","에드먼턴","캐나다"],
  "America/Vancouver": ["Vancouver","Canada","밴쿠버","캐나다"],
  "America/Santiago": ["Santiago","Chile","산티아고","칠레"],
  "America/Bogota": ["Bogota","Bogotá","Colombia","보고타","콜롬비아"],
  "Europe/Prague": ["Prague","Czech","프라하","체코"],
  "Africa/Cairo": ["Cairo","Egypt","카이로","이집트"],
  "Europe/Paris": ["Paris","Charles de Gaulle","Orly","France","파리","샤를 드골","오를리","프랑스"],
  "Europe/Berlin": ["Frankfurt","Munich","Berlin","Germany","프랑크푸르트","뮌헨","베를린","독일"],
  "Europe/Athens": ["Athens","Greece","아테네","그리스"],
  "Pacific/Guam": ["Guam","괌"],
  "Asia/Hong_Kong": ["Hong Kong","홍콩"],
  "Europe/Budapest": ["Budapest","Hungary","부다페스트","헝가리"],
  "Asia/Kolkata": ["Delhi","Mumbai","Chennai","Bengaluru","Bangalore","India","델리","뭄바이","첸나이","벵갈루루","방갈로르","인도"],
  "Asia/Makassar": ["Bali","Denpasar","Indonesia","발리","덴파사르","인도네시아"],
  "Asia/Jakarta": ["Jakarta","Indonesia","자카르타","인도네시아"],
  "Europe/Rome": ["Rome","Milan","Venice","Italy","로마","밀라노","베네치아","이탈리아"],
  "Asia/Almaty": ["Almaty","Kazakhstan","알마티","카자흐스탄"],
  "Asia/Macau": ["Macau","Macao","마카오"],
  "Asia/Kuala_Lumpur": ["Kuala Lumpur","Kota Kinabalu","Malaysia","쿠알라룸푸르","코타키나발루","말레이시아"],
  "America/Mexico_City": ["Mexico City","Mexico","멕시코시티","멕시코"],
  "Asia/Ulaanbaatar": ["Ulaanbaatar","Ulan Bator","Mongolia","울란바토르","몽골"],
  "Asia/Yangon": ["Yangon","Myanmar","양곤","미얀마"],
  "Asia/Kathmandu": ["Kathmandu","Nepal","카트만두","네팔"],
  "Europe/Amsterdam": ["Amsterdam","Netherlands","암스테르담","네덜란드"],
  "Pacific/Auckland": ["Auckland","Christchurch","New Zealand","오클랜드","크라이스트처치","뉴질랜드"],
  "Europe/Oslo": ["Oslo","Norway","오슬로","노르웨이"],
  "America/Lima": ["Lima","Peru","리마","페루"],
  "Asia/Manila": ["Manila","Cebu","Clark","Philippines","마닐라","세부","클라크","필리핀"],
  "Europe/Lisbon": ["Lisbon","Portugal","리스본","포르투갈"],
  "Pacific/Saipan": ["Saipan","사이판"],
  "Asia/Singapore": ["Singapore","싱가포르"],
  "Europe/Madrid": ["Madrid","Barcelona","Spain","마드리드","바르셀로나","스페인"],
  "Europe/Stockholm": ["Stockholm","Sweden","스톡홀름","스웨덴"],
  "Europe/Zurich": ["Zurich","Switzerland","취리히","스위스"],
  "Asia/Taipei": ["Taipei","Kaohsiung","Taiwan","타이베이","가오슝","대만"],
  "Asia/Bangkok": ["Bangkok","Don Mueang","Phuket","Chiang Mai","Thailand","방콕","돈므앙","푸켓","치앙마이","태국"],
  "Europe/Istanbul": ["Istanbul","Turkey","이스탄불","튀르키예","터키"],
  "Asia/Dubai": ["Dubai","Abu Dhabi","UAE","두바이","아부다비","아랍에미리트"],
  "Europe/London": ["London","Heathrow","Gatwick","Stansted","Manchester","United Kingdom","런던","히스로","개트윅","스탠스테드","맨체스터","영국"],
  "America/Anchorage": ["Anchorage","Alaska","앵커리지","알래스카"],
  "America/Chicago": ["Chicago","Dallas","Houston","Minneapolis","USA","시카고","댈러스","휴스턴","미니애폴리스","미국"],
  "America/New_York": ["New York","Newark","Washington","Boston","Atlanta","Detroit","USA","뉴욕","뉴어크","워싱턴","보스턴","애틀랜타","디트로이트","미국"],
  "Pacific/Honolulu": ["Honolulu","Hawaii","호놀룰루","하와이"],
  "America/Los_Angeles": ["Los Angeles","San Francisco","Seattle","Las Vegas","USA","로스앤젤레스","샌프란시스코","시애틀","라스베이거스","미국"],
  "Asia/Tashkent": ["Tashkent","Uzbekistan","타슈켄트","우즈베키스탄"],
  "Asia/Ho_Chi_Minh": ["Ho Chi Minh","Hanoi","Da Nang","Vietnam","호찌민","하노이","다낭","베트남"],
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

function shortZoneName(zone) {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "short" }).formatToParts(new Date())
      .find(part => part.type === "timeZoneName")?.value || "LOC";
  } catch { return "LOC"; }
}

export function findTz(id) {
  const known = TZ_BY_ID.get(id);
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
