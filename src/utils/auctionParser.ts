export type AuctionEntryStatus = 'confirmed' | 'needs_review' | 'corrected';

export interface AuctionLotEntry {
  id: string;
  lotNumber: number;
  timeLabel: string;
  dateKey: string;
  rawUtterance: string;
  fishName: string;
  quantityUnit?: string;
  price: number | null;
  buyer: string | null;
  status: AuctionEntryStatus;
  missingFields: Array<'fishName' | 'price' | 'buyer'>;
  audioUrl?: string;
}

export type ParsedAuctionAction =
  | { type: 'undo_last' }
  | { type: 'delete_last' }
  | {
      type: 'correct_last';
      price?: number;
      buyer?: string;
      fishName?: string;
      quantityUnit?: string;
    }
  | {
      type: 'new_lot';
      entry: Omit<AuctionLotEntry, 'id' | 'lotNumber' | 'timeLabel' | 'dateKey' | 'audioUrl'>;
    };

const FISH_VARIANTS: Array<{ canonical: string; patterns: string[] }> = [
  { canonical: 'Surmai', patterns: ['surmai', 'सुरमई', 'सुरमाई', 'सुरमे'] },
  {
    canonical: 'Pomfret',
    patterns: ['pomfret', 'paplet', 'पापलेट', 'पॉम्फ्रेट', 'पॉमफ्रेट', 'पंपलेट', 'पांपलेट'],
  },
  { canonical: 'Halwa', patterns: ['halwa', 'हलवा', 'हवा'] },
  { canonical: 'Bombil', patterns: ['bombil', 'बोंबील', 'बोंबिल', 'बोम्बिल'] },
  { canonical: 'Rawas', patterns: ['rawas', 'रावस', 'रावत'] },
  {
    canonical: 'Jhinga / Prawns',
    patterns: ['jhinga', 'prawns', 'prawn', 'कोळंबी', 'झिंगा', 'किंग प्रॉन', 'प्रॉन', 'प्रॉन्स'],
  },
  { canonical: 'Mandeli', patterns: ['mandeli', 'मांदेली', 'मंडली', 'मांडेली'] },
  {
    canonical: 'Bangda / Mackerel',
    patterns: ['bangda', 'mackerel', 'बांगडा', 'भांगड़ा', 'बांगड़ा', 'बांग्ला'],
  },
  { canonical: 'Crab', patterns: ['crab', 'खेकडा', 'केकड़ा'] },
  { canonical: 'Tuna', patterns: ['tuna', 'ट्युना', 'टूना'] },
];

const UNIT_VARIANTS: Array<{ canonical: string; patterns: string[] }> = [
  { canonical: 'peti', patterns: ['peti', 'पेटी'] },
  { canonical: 'crate', patterns: ['crate', 'क्रेट', 'क्रिएट'] },
  { canonical: 'tray', patterns: ['tray', 'ट्रे'] },
  { canonical: 'basket', patterns: ['basket', 'बास्केट', 'टोपली', 'टोकरी'] },
  { canonical: 'kg', patterns: ['kg', 'kilo', 'किलो'] },
  { canonical: 'box', patterns: ['box', 'बॉक्स'] },
];

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

export const NUMBER_WORDS_1_TO_100: Record<string, number> = {
  // 1–10
  one: 1,
  ek: 1,
  ik: 1,
  'एक': 1,
  two: 2,
  do: 2,
  don: 2,
  'दो': 2,
  'दोन': 2,
  three: 3,
  teen: 3,
  tin: 3,
  'तीन': 3,
  four: 4,
  char: 4,
  chaar: 4,
  'चार': 4,
  five: 5,
  paanch: 5,
  panch: 5,
  'पांच': 5,
  'पाच': 5,
  six: 6,
  chhe: 6,
  che: 6,
  saha: 6,
  'छह': 6,
  'सहा': 6,
  seven: 7,
  saat: 7,
  sat: 7,
  'सात': 7,
  eight: 8,
  aath: 8,
  aathh: 8,
  'आठ': 8,
  nine: 9,
  nau: 9,
  nav: 9,
  'नौ': 9,
  'नऊ': 9,
  ten: 10,
  das: 10,
  daha: 10,
  'दस': 10,
  'दहा': 10,

  // 11–19
  eleven: 11,
  gyarah: 11,
  akara: 11,
  'ग्यारह': 11,
  'अकरा': 11,
  twelve: 12,
  barah: 12,
  bara: 12,
  'बारह': 12,
  'बारा': 12,
  thirteen: 13,
  terah: 13,
  tera: 13,
  'तेरह': 13,
  'तेरा': 13,
  fourteen: 14,
  chaudah: 14,
  chauda: 14,
  'चौदह': 14,
  'चौदा': 14,
  fifteen: 15,
  pandrah: 15,
  pandhra: 15,
  'पंद्रह': 15,
  'पंधरा': 15,
  sixteen: 16,
  solah: 16,
  sola: 16,
  'सोलह': 16,
  'सोळा': 16,
  seventeen: 17,
  satrah: 17,
  satra: 17,
  'सत्रह': 17,
  'सतरा': 17,
  eighteen: 18,
  atharah: 18,
  athara: 18,
  'अठारह': 18,
  'अठरा': 18,
  nineteen: 19,
  unnees: 19,
  ekonis: 19,
  'उन्नीस': 19,
  'एकोणीस': 19,

  // 20–29
  twenty: 20,
  bees: 20,
  vis: 20,
  'बीस': 20,
  'वीस': 20,
  ikkees: 21,
  ekvis: 21,
  'इक्कीस': 21,
  'एकवीस': 21,
  baees: 22,
  bavis: 22,
  'बाईस': 22,
  'बावीस': 22,
  teees: 23,
  tevis: 23,
  'तेईस': 23,
  'तेवीस': 23,
  chaubees: 24,
  chovis: 24,
  'चौबीस': 24,
  'चोवीस': 24,
  pachchees: 25,
  panchvis: 25,
  'पच्चीस': 25,
  'पंचवीस': 25,
  chhabbees: 26,
  sahavis: 26,
  'छब्बीस': 26,
  'सहावीस': 26,
  sattaees: 27,
  satavis: 27,
  'सत्ताईस': 27,
  'सत्तावीस': 27,
  atthaees: 28,
  atthavis: 28,
  'अट्ठाईस': 28,
  'अठ्ठावीस': 28,
  untees: 29,
  ekunatis: 29,
  'उनतीस': 29,
  'एकोणतीस': 29,

  // 30–39
  thirty: 30,
  tees: 30,
  tis: 30,
  'तीस': 30,
  iktees: 31,
  ektis: 31,
  'इकतीस': 31,
  'एकतीस': 31,
  battees: 32,
  battis: 32,
  'बत्तीस': 32,
  taintees: 33,
  tentis: 33,
  'तैंतीस': 33,
  'तेहतीस': 33,
  chauntees: 34,
  chautis: 34,
  'चौंतीस': 34,
  'चौतीस': 34,
  paintees: 35,
  pastis: 35,
  'पैंतीस': 35,
  'पस्तीस': 35,
  chhattees: 36,
  chhattis: 36,
  'छत्तीस': 36,
  saintees: 37,
  sadotis: 37,
  'सैंतीस': 37,
  'सदतीस': 37,
  adhtees: 38,
  adtis: 38,
  'अड़तीस': 38,
  'अडतीस': 38,
  untaalees: 39,
  ekunachalis: 39,
  'उनतालीस': 39,
  'एकोणचाळीस': 39,

  // 40–49
  forty: 40,
  chalees: 40,
  chalis: 40,
  'चालीस': 40,
  'चाळीस': 40,
  iktaalees: 41,
  ektalis: 41,
  'इकतालीस': 41,
  'एकेचाळीस': 41,
  bayaalees: 42,
  bechalis: 42,
  'बयालीस': 42,
  'बेचाळीस': 42,
  taintaalees: 43,
  trechalis: 43,
  'तैंतालीस': 43,
  'त्रेचाळीस': 43,
  chauwaalees: 44,
  chavalis: 44,
  'चवालीस': 44,
  'चव्वेचाळीस': 44,
  paintaalees: 45,
  panchtalis: 45,
  'पैंतालीस': 45,
  'पंचेचाळीस': 45,
  chhiyaalees: 46,
  chhechalis: 46,
  'छियालीस': 46,
  'शेहेचाळीस': 46,
  saintaalees: 47,
  sattachalis: 47,
  'सैंतालीस': 47,
  'सत्तेचाळीस': 47,
  adhtaalees: 48,
  atthachalis: 48,
  'अड़तालीस': 48,
  'अठ्ठेचाळीस': 48,
  unchaas: 49,
  ekunapannas: 49,
  'उनचास': 49,
  'एकोणपन्नास': 49,

  // 50–59
  fifty: 50,
  pachas: 50,
  pannaas: 50,
  'पचास': 50,
  'पन्नास': 50,
  ikyaawan: 51,
  ekavann: 51,
  'इक्यावन': 51,
  'एक्कावन्न': 51,
  baawan: 52,
  bavann: 52,
  'बावन': 52,
  'बावन्न': 52,
  tirpan: 53,
  trepann: 53,
  'तिरपन': 53,
  'त्रेपन्न': 53,
  chauwan: 54,
  chopann: 54,
  'चौवन': 54,
  'चोपन्न': 54,
  pachpan: 55,
  panchavann: 55,
  'पचपन': 55,
  'पंचावन्न': 55,
  chhappan: 56,
  chhappann: 56,
  'छप्पन': 56,
  'छप्पन्न': 56,
  sattawan: 57,
  sattavann: 57,
  'सत्तावन': 57,
  'सत्तावन्न': 57,
  atthaawan: 58,
  atthavann: 58,
  'अट्ठावन': 58,
  'अठ्ठावन्न': 58,
  unsath: 59,
  ekunasatth: 59,
  'उनसठ': 59,
  'एकोणसाठ': 59,

  // 60–69
  sixty: 60,
  saath: 60,
  sath: 60,
  'साठ': 60,
  iksaath: 61,
  ekasatth: 61,
  'इकसठ': 61,
  'एकसष्ठ': 61,
  baasath: 62,
  basatth: 62,
  'बासठ': 62,
  'बासष्ठ': 62,
  tirsaath: 63,
  tresatth: 63,
  'तिरसठ': 63,
  'त्रेसष्ठ': 63,
  chaunsath: 64,
  chausatth: 64,
  'चौंसठ': 64,
  'चौसष्ठ': 64,
  painsath: 65,
  panchasatth: 65,
  'पैंसठ': 65,
  'पासष्ठ': 65,
  chhiyaasath: 66,
  chhasatth: 66,
  'छियासठ': 66,
  'सहासष्ठ': 66,
  sadsath: 67,
  sadusatth: 67,
  'सड़सठ': 67,
  'सदुसष्ठ': 67,
  adsath: 68,
  adhsatth: 68,
  'अड़सठ': 68,
  'अदुसष्ठ': 68,
  unhattar: 69,
  ekunasattar: 69,
  'उनहत्तर': 69,
  'एकोणसत्तर': 69,

  // 70–79
  seventy: 70,
  sattar: 70,
  'सत्तर': 70,
  ikhattar: 71,
  ekahattar: 71,
  'इकहत्तर': 71,
  'एकाहत्तर': 71,
  bahattar: 72,
  'बहत्तर': 72,
  tihattar: 73,
  trayahattar: 73,
  'तिहत्तर': 73,
  'त्र्याहत्तर': 73,
  chauhattar: 74,
  chauryahattar: 74,
  'चौहत्तर': 74,
  'चौऱ्याहत्तर': 74,
  pachhattar: 75,
  panchahattar: 75,
  'पचहत्तर': 75,
  'पंच्याहत्तर': 75,
  chhihattar: 76,
  shahatthar: 76,
  'छिहत्तर': 76,
  'शहात्तर': 76,
  satattar: 77,
  satyahattar: 77,
  'सतहत्तर': 77,
  'सत्त्याहत्तर': 77,
  athattar: 78,
  atthyahattar: 78,
  'अठहत्तर': 78,
  'अठ्ठ्याहत्तर': 78,
  unaasi: 79,
  ekunaenshi: 79,
  'उनासी': 79,
  'एकोणऐंशी': 79,

  // 80–89
  eighty: 80,
  assi: 80,
  aishi: 80,
  'अस्सी': 80,
  'ऐंशी': 80,
  ikyaasi: 81,
  ekyaenshi: 81,
  'इक्यासी': 81,
  'एक्याऐंशी': 81,
  bayaasi: 82,
  byaenshi: 82,
  'बयासी': 82,
  'ब्याऐंशी': 82,
  tiraasi: 83,
  tryaenshi: 83,
  'तिरासी': 83,
  'त्र्याऐंशी': 83,
  chauraasi: 84,
  chauryaenshi: 84,
  'चौरासी': 84,
  'चौऱ्याऐंशी': 84,
  pachaasi: 85,
  panchyaenshi: 85,
  'पचासी': 85,
  'पंच्याऐंशी': 85,
  chhiyaasi: 86,
  shyaenshi: 86,
  'छियासी': 86,
  'शहाऐंशी': 86,
  sataasi: 87,
  satyaenshi: 87,
  'सतासी': 87,
  'सत्त्याऐंशी': 87,
  athaasi: 88,
  atthyaenshi: 88,
  'अठासी': 88,
  'अठ्ठ्याऐंशी': 88,
  nawaasi: 89,
  ekunanavvad: 89,
  'नवासी': 89,
  'एकोणनव्वद': 89,

  // 90–100 + Multipliers
  ninety: 90,
  nabbe: 90,
  navvad: 90,
  'नब्बे': 90,
  'नव्वद': 90,
  ikyaanwe: 91,
  ekyannavvad: 91,
  'इक्यानवे': 91,
  'एक्याण्णव': 91,
  baanwe: 92,
  byannavvad: 92,
  'बानवे': 92,
  'ब्याण्णव': 92,
  tiraanwe: 93,
  tryannavvad: 93,
  'तिरानवे': 93,
  'त्र्याण्णव': 93,
  chauraanwe: 94,
  chauryannavvad: 94,
  'चौरानवे': 94,
  'चौऱ्याण्णव': 94,
  pachaanwe: 95,
  panchyannavvad: 95,
  'पचानवे': 95,
  'पंच्याण्णव': 95,
  chhiyaanwe: 96,
  shyaannavvad: 96,
  'छियानवे': 96,
  'शहाण्णव': 96,
  sattaanwe: 97,
  satyannavvad: 97,
  'सत्तानवे': 97,
  'सत्त्याण्णव': 97,
  atthaanwe: 98,
  atthyannavvad: 98,
  'अट्ठानवे': 98,
  'अठ्ठ्याण्णव': 98,
  ninyaanwe: 99,
  navvyanavvad: 99,
  'निन्यानवे': 99,
  'नव्याण्णव': 99,
  hundred: 100,
  sau: 100,
  shambhar: 100,
  'सौ': 100,
  'शे': 100,
  'शंभर': 100,
  thousand: 1000,
  hazaar: 1000,
  hajar: 1000,
  'हजार': 1000,
  'हज़ार': 1000,
};

function normalizeDigits(input: string): string {
  return input.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

function tokenRegex(word: string, flags = 'i'): RegExp {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(
    `(?:^|[^\\u0900-\\u097Fa-zA-Z0-9])${escaped}(?=$|[^\\u0900-\\u097Fa-zA-Z0-9])`,
    flags
  );
}

export function parseSpokenNumber(raw: string): number | null {
  const normalized = normalizeDigits(raw).toLowerCase().replace(/[,₹]/g, ' ').trim();
  if (!normalized) return null;

  const compoundPhrases: Array<[RegExp, number]> = [
    [/(?:dhai\s+hazaar|dhai\s+hajar|ढाई\s*हजार|ढाई\s*हज़ार|अडीच\s*हजार)/, 2500],
    [/(?:dedh\s+hazaar|dedh\s+hajar|डेढ़\s*हजार|डेढ़\s*हज़ार|दीड\s*हजार)/, 1500],
    [/(?:saade\s+teen\s+hazaar|साडे\s*तीन\s*हजार|साढ़े\s*तीन\s*हजार)/, 3500],
    [/(?:saade\s+char\s+hazaar|साडे\s*चार\s*हजार|साढ़े\s*चार\s*हजार)/, 4500],
    [/(?:saade\s+paanch\s+hazaar|साडे\s*पाच\s*हजार|साढ़े\s*पांच\s*हजार)/, 5500],
    [/(?:dedh\s+sau|डेढ़\s*सौ|दीड\s*शे|डेढ़)/, 150],
    [/(?:dhai\s+sau|ढाई\s*सौ|अडीच\s*शे|ढाई)/, 250],
    [/(?:saade\s+teen\s+sau|साडे\s*तीन\s*शे|साढ़े\s*तीन\s*सौ)/, 350],
    [/(?:saade\s+char\s+sau|साडे\s*चार\s*शे|साढ़े\s*चार\s*सौ)/, 450],
    [/(?:saade\s+paanch\s+sau|साडे\s*पाच\s*शे|साढ़े\s*पांच\s*सौ)/, 550],
    [/(?:saade\s+chhe\s+sau|साडे\s*सहा\s*शे|साढ़े\s*छह\s*सौ)/, 650],
    [/(?:saade\s+saat\s+sau|साडे\s*सात\s*शे|साढ़े\s*सात\s*सौ)/, 750],
    [/(?:saade\s+aath\s+sau|साडे\s*आठ\s*शे|साढ़े\s*आठ\s*सौ)/, 850],
    [/(?:saade\s+nau\s+sau|साडे\s*नऊ\s*शे|साढ़े\s*नौ\s*सौ)/, 950],
  ];

  for (const [pattern, value] of compoundPhrases) {
    if (pattern.test(normalized)) {
      return value;
    }
  }

  const kMatch = normalized.match(/(?:^|[^\da-zA-Z])(\d+(?:\.\d+)?)\s*k(?:$|[^\da-zA-Z])/i);
  if (kMatch) {
    return Math.round(parseFloat(kMatch[1]) * 1000);
  }

  const colonNumberMatch = normalized.match(/(?:^|\D)(\d{1,2}):(\d{2})(?=\D|$)/);
  if (colonNumberMatch) {
    return Number(`${colonNumberMatch[1]}${colonNumberMatch[2]}`);
  }

  const digitMatch = normalized.match(/(?:^|\D)(\d{2,7})(?=\D|$)/);
  if (digitMatch) {
    return Number(digitMatch[1]);
  }

  const tokens = normalized.split(/\s+/).filter(Boolean);
  let current = 0;
  let total = 0;
  let matchedAny = false;

  for (const tok of tokens) {
    if (tok in NUMBER_WORDS_1_TO_100) {
      matchedAny = true;
      const val = NUMBER_WORDS_1_TO_100[tok];
      if (val === 100) {
        current = current === 0 ? 100 : current * 100;
      } else if (val === 1000) {
        current = current === 0 ? 1000 : current * 1000;
        total += current;
        current = 0;
      } else {
        current += val;
      }
    }
  }

  const result = total + current;
  return matchedAny && result > 0 ? result : null;
}

function cleanPersonName(raw: string): string {
  return raw
    .replace(/\[noise\]|\.\.\./gi, ' ')
    .replace(
      /(?:^|[^\u0900-\u097Fa-zA-Z0-9])(bhai|ji|seth|dada|rao|sir|aani|aur|and|rupees|rs|peti|crate|tray|basket|box|kg|for|to|the|is)(?=$|[^\u0900-\u097Fa-zA-Z0-9])/gi,
      ' '
    )
    .replace(/(?:भाई|जी|शेठ|दादा|राव|आणि|और|रुपये|में|ने|लिया|को|का|की|के)/g, ' ')
    .replace(/[^a-zA-Z\u0900-\u097F\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatNameTitleCase(name: string): string {
  if (/[\u0900-\u097F]/.test(name)) return name.trim();
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

function detectCorrection(transcript: string): ParsedAuctionAction | null {
  const lower = normalizeDigits(transcript).toLowerCase().trim();

  if (
    tokenRegex('undo last').test(lower) ||
    tokenRegex('undo').test(lower) ||
    /(?:मागे घ्या|रद्द करा|चूक झाली)/.test(lower)
  ) {
    return { type: 'undo_last' };
  }
  if (tokenRegex('delete last').test(lower) || tokenRegex('remove last').test(lower)) {
    return { type: 'delete_last' };
  }

  const buyerMatch = transcript.match(/\b(?:change buyer to|buyer is|buyer)\s+(.+)$/i);
  const priceVal = parseSpokenNumber(lower);

  if (/\b(?:change|update|instead|price)\b/i.test(lower) && (buyerMatch || priceVal !== null)) {
    const cleanBuyer = buyerMatch?.[1] ? formatNameTitleCase(cleanPersonName(buyerMatch[1])) : undefined;
    return {
      type: 'correct_last',
      ...(priceVal !== null ? { price: priceVal } : {}),
      ...(cleanBuyer ? { buyer: cleanBuyer } : {}),
    };
  }

  return null;
}

export function parseAuctionUtterance(
  transcript: string,
  _previousEntry?: AuctionLotEntry | null
): ParsedAuctionAction {
  const trimmed = transcript.trim();
  const correction = detectCorrection(trimmed);
  if (correction) {
    return correction;
  }

  const hasNoiseMarker = /\[noise\]|\?\?\?|unclear/i.test(trimmed);
  const normalized = normalizeDigits(trimmed);
  const normalizedLower = normalized.toLowerCase();

  let fishName = '';
  for (const fish of FISH_VARIANTS) {
    if (fish.patterns.some((p) => tokenRegex(p, 'i').test(normalizedLower))) {
      fishName = fish.canonical;
      break;
    }
  }

  let quantityUnit: string | undefined;
  for (const unit of UNIT_VARIANTS) {
    if (unit.patterns.some((p) => tokenRegex(p, 'i').test(normalizedLower))) {
      quantityUnit = unit.canonical;
      break;
    }
  }

  const price: number | null = parseSpokenNumber(trimmed);

  // Strip fish names, units, digits, and all 1–100 number words so only Buyer First + Last Name remains
  let remaining = normalized;
  for (const fish of FISH_VARIANTS) {
    for (const p of fish.patterns) {
      remaining = remaining.replace(tokenRegex(p, 'gi'), ' ');
    }
  }
  for (const unit of UNIT_VARIANTS) {
    for (const p of unit.patterns) {
      remaining = remaining.replace(tokenRegex(p, 'gi'), ' ');
    }
  }

  remaining = remaining
    .replace(/₹/g, ' ')
    .replace(tokenRegex('rs\\.?', 'gi'), ' ')
    .replace(tokenRegex('rupees', 'gi'), ' ')
    .replace(/(?:^|[^\da-zA-Z])\d+(?::\d+|\.\d+)?k?(?=$|[^\da-zA-Z])/gi, ' ')
    .replace(
      /(?:^|[^\u0900-\u097Fa-zA-Z0-9])(saade|dedh|dhai)(?=$|[^\u0900-\u097Fa-zA-Z0-9])/gi,
      ' '
    )
    .replace(/(?:साडे|साढ़े|दीड|डेढ़|अडीच|ढाई)/g, ' ');

  for (const numWord of Object.keys(NUMBER_WORDS_1_TO_100)) {
    remaining = remaining.replace(tokenRegex(numWord, 'gi'), ' ');
  }

  const cleanedNameTokens = cleanPersonName(remaining)
    .split(/\s+/)
    .filter((tok) => tok.length >= 2);

  const buyer: string | null =
    cleanedNameTokens.length > 0
      ? formatNameTitleCase(cleanedNameTokens.slice(0, 2).join(' '))
      : null;

  const missingFields: Array<'fishName' | 'price' | 'buyer'> = [];
  if (!fishName) missingFields.push('fishName');
  if (price === null) missingFields.push('price');
  if (!buyer) missingFields.push('buyer');

  const status: AuctionEntryStatus =
    hasNoiseMarker || missingFields.length > 0 ? 'needs_review' : 'confirmed';

  return {
    type: 'new_lot',
    entry: {
      rawUtterance: trimmed,
      fishName: fishName || '—',
      quantityUnit,
      price,
      buyer,
      status,
      missingFields,
    },
  };
}

export interface BuyerSummaryRow {
  buyer: string;
  lotsWon: number;
  totalAmount: number;
  flaggedCount: number;
  items: AuctionLotEntry[];
}

export function computeBuyerSummaries(entries: AuctionLotEntry[]): BuyerSummaryRow[] {
  const map = new Map<string, BuyerSummaryRow>();

  for (const item of entries) {
    const key = item.buyer?.trim() || 'Unassigned Buyer';
    const current = map.get(key) ?? {
      buyer: key,
      lotsWon: 0,
      totalAmount: 0,
      flaggedCount: 0,
      items: [],
    };
    current.lotsWon += 1;
    if (typeof item.price === 'number') {
      current.totalAmount += item.price;
    }
    if (item.status === 'needs_review') {
      current.flaggedCount += 1;
    }
    current.items.push(item);
    map.set(key, current);
  }

  return Array.from(map.values()).sort((a, b) => b.totalAmount - a.totalAmount);
}