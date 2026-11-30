import { useEffect, useMemo, useRef, useState } from 'react';
import { ResilientTranscriber } from './services/transcriber';
import {
  AuctionEntryStatus,
  AuctionLotEntry,
  computeBuyerSummaries,
  parseAuctionUtterance,
} from './utils/auctionParser';

type UiLanguage = 'en' | 'hi' | 'mr';
type ThemeMode = 'dark' | 'light';
type SortField = 'lotNumber' | 'fishName' | 'price' | 'buyer' | 'status';
type ActiveTab = 'live' | 'sessions' | 'calendar' | 'bill';

interface CompletedAuctionSession {
  id: string;
  sessionNumber: number;
  marketHub: string;
  dateKey: string;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  entries: AuctionLotEntry[];
  totalAmount: number;
}

interface WalkthroughStepItem {
  title: string;
  detail: string;
}

const MARKET_HUBS = ['Naigaon Fish Market', 'Sassoon Dock', 'Bhaucha Dhakka'] as const;

const COMMON_FISH_OPTIONS = [
  'Surmai',
  'Pomfret',
  'Halwa',
  'Bombil',
  'Rawas',
  'Jhinga / Prawns',
  'Mandeli',
  'Bangda / Mackerel',
  'Crab',
  'Tuna',
] as const;

const RAPID_SIM_CALLS: string[] = [
  'Pomfret 20,000 Sanjay Kapoor',
  'Surmai 15000 Ramesh Kulkarni',
  'Halwa 30000 Suresh Patil',
  'Bombil 50000 Deepak Verma',
  'Rawas 15000 Mahesh Desai',
  'Jhinga / Prawns 30000 Prakash Kamat',
  'Mandeli 50000 Santosh Mane',
  'Bangda / Mackerel 15000 Nitin Chavan',
  'Crab 30000 Rajesh Bhosale',
  'Tuna 50000 Ajit Chougule',
  'Surmai 30000 Vijay Kadam',
  'Pomfret 50000 Vikram Menon',
];

const WALKTHROUGH_STEPS: Record<UiLanguage, WalkthroughStepItem[]> = {
  en: [
    {
      title: '1. Language Selection',
      detail:
        'Select English, हिंदी, or मराठी at the top so the app wording matches your preference and aligns speech capture with the language you are speaking.',
    },
    {
      title: '2. Start Auction',
      detail:
        'Pick your market hub and click "Start Auction". The button switches to red ("Stop Auction"), the Auction Time timer starts running, and recording controls become active.',
    },
    {
      title: '3. Start / Stop Recording',
      detail:
        'Click "Start" next to Recording Time, speak "[Fish Name] [Amount] [Buyer First & Last Name]" (e.g., "Pomfret 20,000 Sanjay Kapoor"), and click "Stop" to save that single lot and its audio clip.',
    },
    {
      title: '4. Live Lot Ledger',
      detail:
        'Review Lot #, Time, Fish Name, Full Spoken Transcript, Entry Recording player, Price, Buyer (First & Last), and Status. Sort rows, edit fish via dropdown/text, or delete any entry.',
    },
    {
      title: "5. Buyers' Totals",
      detail:
        'See each buyer’s total amount and lot count in Buyers’ Totals. Click a buyer to expand/minimize the dropdown of lots bought with prices, or export to Excel (.XLS) or PDF.',
    },
    {
      title: '6. Past Auctions',
      detail:
        'Stopping an auction saves that session separately in "Past Auctions". Expand any past auction dropdown to inspect details, edit/delete rows, export Excel/PDF, or delete the auction.',
    },
    {
      title: '7. Calendar Recordings',
      detail:
        'Go to "Calendar & Recordings" and select a date at the top to open auction-wise dropdowns for that day with full summaries, entries, and recordings.',
    },
    {
      title: '8. Generate Bill',
      detail:
        'Open the "Generate Bill" tab beside Calendar & Recordings to view the billing tab, which displays "Coming Soon".',
    },
  ],
  hi: [
    {
      title: '1. भाषा चयन (Language Selection)',
      detail:
        'ऊपर English, हिंदी, या मराठी चुनें ताकि पूरे ऐप की भाषा आपकी पसंद के अनुसार हो और बोलने की भाषा के साथ स्पीच कैप्चर सही तालमेल में रहे।',
    },
    {
      title: '2. नीलामी शुरू करें (Start Auction)',
      detail:
        'अपना बाज़ार केंद्र चुनें और "नीलामी शुरू करें" दबाएं। बटन लाल होकर "नीलामी रोकें" में बदल जाएगा, नीलामी समय चलने लगेगा और रिकॉर्डिंग बटन सक्रिय हो जाएंगे।',
    },
    {
      title: '3. रिकॉर्डिंग शुरू / रोकें (Start / Stop Recording)',
      detail:
        'रिकॉर्डिंग समय के पास "शुरू करें" दबाएं, "[मछली का नाम] [कीमत] [पूरा नाम]" बोलें (जैसे "Pomfret 20,000 Sanjay Kapoor"), और उस एक लॉट व उसकी रिकॉर्डिंग को सहेजने के लिए "रोकें" दबाएं।',
    },
    {
      title: '4. लाइव लॉट बही (Live Lot Ledger)',
      detail:
        'लॉट #, समय, मछली का नाम, पूरा बोला गया कथन, लॉट रिकॉर्डिंग प्लेयर, कीमत, खरीदार (नाम व उपनाम) और स्थिति देखें। पंक्तियां क्रमबद्ध करें, ड्रॉपडाउन या टेक्स्ट से मछली बदलें, या एंट्री हटाएं।',
    },
    {
      title: '5. खरीदार कुल योग (Buyers’ Totals)',
      detail:
        'खरीदार कुल योग में प्रत्येक खरीदार के लॉट और कुल राशि देखें। खरीदे गए लॉट व कीमतों का ड्रॉपडाउन खोलने/बंद करने के लिए खरीदार के नाम पर क्लिक करें, या Excel (.XLS) व PDF निर्यात करें।',
    },
    {
      title: '6. पिछली नीलामियां (Past Auctions)',
      detail:
        'नीलामी रोकने पर वह सत्र "पिछली नीलामियां" में अलग से सहेजा जाता है। पूरा विवरण, सारांश, संपादन/हटाना और Excel/PDF निर्यात देखने के लिए किसी भी सत्र का ड्रॉपडाउन खोलें या नीलामी हटाएं।',
    },
    {
      title: '7. कैलेंडर रिकॉर्डिंग (Calendar Recordings)',
      detail:
        '"कैलेंडर और रिकॉर्डिंग" टैब में जाएं और ऊपर तारीख चुनकर उस दिन की नीलामियों के ड्रॉपडाउन खोलें, जिनमें पूरा सारांश, लॉट और रिकॉर्डिंग दिखती हैं।',
    },
    {
      title: '8. Generate Bill',
      detail:
        '"कैलेंडर और रिकॉर्डिंग" के पास "Generate Bill" टैब खोलें, जहां फिलहाल "Coming Soon" दिखाया गया है।',
    },
  ],
  mr: [
    {
      title: '१. भाषा निवड (Language Selection)',
      detail:
        'वर English, हिंदी, किंवा मराठी निवडा जेणेकरून संपूर्ण अ‍ॅपची भाषा तुमच्या सोयीनुसार बदलेल आणि तुम्ही बोलत असलेल्या भाषेशी आवाज ओळख सुसंगत राहील.',
    },
    {
      title: '२. लिलाव सुरू करा (Start Auction)',
      detail:
        'बाजार केंद्र निवडा आणि "लिलाव सुरू करा" दाबा. बटण लाल होऊन "लिलाव थांबवा" होईल, लिलावाचा वेळ सुरू होईल आणि रेकॉर्डिंग नियंत्रणे सक्रिय होतील.',
    },
    {
      title: '३. रेकॉर्डिंग सुरू / थांबवा (Start / Stop Recording)',
      detail:
        'रेकॉर्डिंग वेळेजवळील "सुरू करा" दाबा, "[माशाचे नाव] [किंमत] [नाव व आडनाव]" बोला (उदा. "Pomfret 20,000 Sanjay Kapoor") आणि ती एक नोंद व तिची रेकॉर्डिंग जतन करण्यासाठी "थांबवा" दाबा.',
    },
    {
      title: '४. लाइव्ह लॉट नोंदवही (Live Lot Ledger)',
      detail:
        'लॉट #, वेळ, माशाचे नाव, पूर्ण बोललेले संभाषण, लॉट रेकॉर्डिंग प्लेयर, किंमत, खरेदीदार (नाव व आडनाव) आणि स्थिती पहा. क्रमवारी लावा, ड्रॉपडाउन किंवा मजकुरातून मासा बदला, किंवा नोंद काढा.',
    },
    {
      title: '५. खरेदीदार एकूण रक्कम (Buyers’ Totals)',
      detail:
        'खरेदीदार एकूण रक्कम विभागात प्रत्येक खरेदीदाराचे लॉट आणि एकूण रक्कम पहा. खरेदी केलेल्या लॉटचा व किमतींचा ड्रॉपडाउन उघडण्यासाठी/कमी करण्यासाठी नावावर क्लिक करा, किंवा Excel (.XLS) व PDF निर्यात करा.',
    },
    {
      title: '६. मागील लिलाव (Past Auctions)',
      detail:
        'लिलाव थांबवल्यावर ते सत्र "मागील लिलाव" मध्ये स्वतंत्रपणे जतन होते. संपूर्ण माहिती, सारांश, दुरुस्ती/काढणे आणि Excel/PDF निर्यात पाहण्यासाठी सत्राचा ड्रॉपडाउन उघडा किंवा लिलाव हटवा.',
    },
    {
      title: '७. कॅलेंडर रेकॉर्डिंग (Calendar Recordings)',
      detail:
        '"कॅलेंडर आणि रेकॉर्डिंग" टॅबवर जा आणि वर तारीख निवडून त्या दिवसाच्या लिलावांचे ड्रॉपडाउन उघडा, ज्यात संपूर्ण सारांश, नोंदी आणि रेकॉर्डिंग दिसतात.',
    },
    {
      title: '८. Generate Bill',
      detail:
        '"कॅलेंडर आणि रेकॉर्डिंग" शेजारील "Generate Bill" टॅब उघडा, जिथे सध्या "Coming Soon" दर्शवले आहे.',
    },
  ],
};

const UI_TEXT: Record<
  UiLanguage,
  {
    appTitle: string;
    subtitle: string;
    tabLive: string;
    tabSessions: string;
    tabCalendar: string;
    tabGenerateBill: string;
    comingSoon: string;
    comingSoonDesc: string;
    walkthroughBtn: string;
    walkthroughBadge: string;
    backBtn: string;
    skipBtn: string;
    nextBtn: string;
    finishWalkthroughBtn: string;
    darkModeBtn: string;
    lightModeBtn: string;
    marketHub: string;
    startAuction: string;
    stopAuction: string;
    runningTime: string;
    recordingTime: string;
    startSpeak: string;
    stopSpeak: string;
    simulateCalls: string;
    stopSim: string;
    testCallsLabel: string;
    sample15k: string;
    sample30k: string;
    sample50k: string;
    sampleCorrection: string;
    quickPlaceholder: string;
    logEntryBtn: string;
    ledgerTitle: string;
    emptyLedger: string;
    sortLabel: string;
    ascLabel: string;
    descLabel: string;
    totalLabel: string;
    lotCol: string;
    timeCol: string;
    fishCol: string;
    transcriptCol: string;
    entryAudioCol: string;
    priceCol: string;
    buyerCol: string;
    statusCol: string;
    actionsCol: string;
    confirmedBadge: string;
    correctedBadge: string;
    needsCheckBadge: string;
    editBtn: string;
    saveBtn: string;
    deleteBtn: string;
    deleteAuctionBtn: string;
    buyerTotalsTitle: string;
    emptyBuyers: string;
    lotsCountSuffix: string;
    exportExcel: string;
    exportPdf: string;
    copyBtn: string;
    copiedBtn: string;
    pleaseStartPopup: string;
    noSpeechPopup: string;
    sessionsTitle: string;
    noSessions: string;
    expandBtn: string;
    minimizeBtn: string;
    calendarTitle: string;
    selectDateLabel: string;
    auctionsOnDate: string;
    noRecordingsOnDate: string;
    noClipLabel: string;
    speakingFormatHint: string;
    kpiVolume: string;
    kpiLots: string;
    kpiBuyers: string;
    statusLive: string;
    statusStandby: string;
  }
> = {
  en: {
    appTitle: 'KhataBol',
    subtitle: 'Voice-first wholesale fish auction bookkeeper',
    tabLive: 'Live Auction',
    tabSessions: 'Past Auctions',
    tabCalendar: 'Calendar & Recordings',
    tabGenerateBill: 'Generate Bill',
    comingSoon: 'Coming Soon',
    comingSoonDesc: 'Automated GST & wholesale buyer settlement invoices are arriving in the next release.',
    walkthroughBtn: 'Walkthrough',
    walkthroughBadge: 'KhataBol Walkthrough',
    backBtn: 'Back',
    skipBtn: 'Skip',
    nextBtn: 'Next',
    finishWalkthroughBtn: 'Start Using KhataBol',
    darkModeBtn: 'Dark Mode',
    lightModeBtn: 'Light Mode',
    marketHub: 'Market Hub',
    startAuction: 'Start Auction',
    stopAuction: 'Stop Auction',
    runningTime: 'Auction Time',
    recordingTime: 'Recording Time',
    startSpeak: 'Start',
    stopSpeak: 'Stop',
    simulateCalls: 'Simulate Rapid Calls',
    stopSim: 'Stop Sim Feed',
    testCallsLabel: 'Quick test presets',
    sample15k: 'Surmai 15000 Ramesh Kulkarni',
    sample30k: 'Halwa 30000 Suresh Patil',
    sample50k: 'Bombil 50000 Deepak Verma',
    sampleCorrection: 'Change buyer to Mahesh Desai',
    quickPlaceholder: 'Speak or type e.g. "Pomfret 20,000 Sanjay Kapoor"',
    logEntryBtn: 'Log Entry',
    ledgerTitle: 'Live Lot Ledger',
    emptyLedger:
      'No lots logged in this auction yet. Click Start Auction, then Start → speak → Stop for each lot.',
    sortLabel: 'Sort by',
    ascLabel: 'Asc ↑',
    descLabel: 'Desc ↓',
    totalLabel: 'Total',
    lotCol: 'Lot #',
    timeCol: 'Time',
    fishCol: 'Fish Name',
    transcriptCol: 'Full Spoken Transcript',
    entryAudioCol: 'Entry Recording',
    priceCol: 'Price',
    buyerCol: 'Buyer (First & Last)',
    statusCol: 'Status',
    actionsCol: 'Actions',
    confirmedBadge: 'Confirmed',
    correctedBadge: 'Corrected',
    needsCheckBadge: 'Needs Check',
    editBtn: 'Edit',
    saveBtn: 'Save',
    deleteBtn: 'Delete',
    deleteAuctionBtn: 'Delete Auction',
    buyerTotalsTitle: "Buyers' Totals",
    emptyBuyers: 'Buyer tallies appear automatically as lots are logged.',
    lotsCountSuffix: 'lot(s)',
    exportExcel: 'Excel (.XLS)',
    exportPdf: 'PDF Report',
    copyBtn: 'Copy',
    copiedBtn: 'Copied!',
    pleaseStartPopup: 'Please start auction.',
    noSpeechPopup: 'No clear speech captured. Click Start, speak clearly, then click Stop.',
    sessionsTitle: 'Past Auctions',
    noSessions: 'No completed auctions yet. Click "Stop Auction" to archive a session here.',
    expandBtn: 'Open Details',
    minimizeBtn: 'Minimize',
    calendarTitle: 'Calendar & Recordings',
    selectDateLabel: 'Select Date',
    auctionsOnDate: 'Auctions on Selected Date',
    noRecordingsOnDate: 'No auctions or recordings found for this date.',
    noClipLabel: 'Text / Sample',
    speakingFormatHint:
      'Click Start for one lot, speak "[Fish Name] [Amount] [Buyer Name]" (e.g., "Pomfret 20,000 Sanjay Kapoor"), and click Stop to save that single entry and recording.',
    kpiVolume: 'Session Volume',
    kpiLots: 'Lots Recorded',
    kpiBuyers: 'Active Buyers',
    statusLive: 'LIVE FLOOR',
    statusStandby: 'STANDBY',
  },
  hi: {
    appTitle: 'खाताबोल',
    subtitle: 'थोक मछली नीलामी के लिए वॉइस-फर्स्ट बहीखाता',
    tabLive: 'लाइव नीलामी',
    tabSessions: 'पिछली नीलामियां',
    tabCalendar: 'कैलेंडर और रिकॉर्डिंग',
    tabGenerateBill: 'Generate Bill',
    comingSoon: 'Coming Soon',
    comingSoonDesc: 'खरीदारों के लिए स्वचालित बिल और सेटलमेंट रसीद जल्द उपलब्ध होगी।',
    walkthroughBtn: 'गाइड / Walkthrough',
    walkthroughBadge: 'खाताबोल मार्गदर्शिका',
    backBtn: 'पीछे',
    skipBtn: 'छोड़ें',
    nextBtn: 'आगे',
    finishWalkthroughBtn: 'शुरू करें',
    darkModeBtn: 'Dark Mode',
    lightModeBtn: 'Light Mode',
    marketHub: 'बाज़ार केंद्र',
    startAuction: 'नीलामी शुरू करें',
    stopAuction: 'नीलामी रोकें',
    runningTime: 'नीलामी समय',
    recordingTime: 'रिकॉर्डिंग समय',
    startSpeak: 'शुरू करें',
    stopSpeak: 'रोकें',
    simulateCalls: 'तेज़ कॉल सिम्युलेट करें',
    stopSim: 'सिमुलेशन रोकें',
    testCallsLabel: 'नमूना कॉल',
    sample15k: 'Surmai 15000 Ramesh Kulkarni',
    sample30k: 'Halwa 30000 Suresh Patil',
    sample50k: 'Bombil 50000 Deepak Verma',
    sampleCorrection: 'Change buyer to Mahesh Desai',
    quickPlaceholder: 'बोलें या लिखें जैसे "Pomfret 20,000 Sanjay Kapoor"',
    logEntryBtn: 'एंट्री दर्ज करें',
    ledgerTitle: 'लाइव लॉट बही',
    emptyLedger:
      'इस नीलामी में अभी कोई लॉट दर्ज नहीं है। हर लॉट के लिए शुरू करें → बोलें → रोकें दबाएं।',
    sortLabel: 'क्रम',
    ascLabel: 'आरोही ↑',
    descLabel: 'अवरोही ↓',
    totalLabel: 'कुल',
    lotCol: 'लॉट #',
    timeCol: 'समय',
    fishCol: 'मछली का नाम',
    transcriptCol: 'पूरा बोला गया कथन',
    entryAudioCol: 'लॉट रिकॉर्डिंग',
    priceCol: 'कीमत',
    buyerCol: 'खरीदार (नाम व उपनाम)',
    statusCol: 'स्थिति',
    actionsCol: 'कार्रवाई',
    confirmedBadge: 'पुष्ट',
    correctedBadge: 'सुधारा गया',
    needsCheckBadge: 'जांच ज़रूरी',
    editBtn: 'संपादित करें',
    saveBtn: 'सहेजें',
    deleteBtn: 'हटाएं',
    deleteAuctionBtn: 'नीलामी हटाएं',
    buyerTotalsTitle: 'खरीदार कुल योग',
    emptyBuyers: 'लॉट दर्ज होने पर खरीदार का कुल योग दिखेगा।',
    lotsCountSuffix: 'लॉट',
    exportExcel: 'Excel (.XLS)',
    exportPdf: 'PDF रिपोर्ट',
    copyBtn: 'कॉपी',
    copiedBtn: 'कॉपी हो गया!',
    pleaseStartPopup: 'कृपया नीलामी शुरू करें।',
    noSpeechPopup: 'स्पष्ट आवाज़ नहीं मिली। शुरू करें दबाएं, स्पष्ट बोलें, फिर रोकें दबाएं।',
    sessionsTitle: 'पिछली नीलामियां',
    noSessions: 'अभी कोई पूर्ण नीलामी नहीं है। सत्र सहेजने के लिए "नीलामी रोकें" दबाएं।',
    expandBtn: 'विवरण खोलें',
    minimizeBtn: 'छोटा करें',
    calendarTitle: 'कैलेंडर और रिकॉर्डिंग',
    selectDateLabel: 'तारीख चुनें',
    auctionsOnDate: 'चुनी गई तारीख की नीलामियां',
    noRecordingsOnDate: 'इस तारीख के लिए कोई नीलामी या रिकॉर्डिंग नहीं मिली।',
    noClipLabel: 'टेक्स्ट / सैंपल',
    speakingFormatHint:
      'एक लॉट के लिए "शुरू करें" दबाएं, "[मछली का नाम] [कीमत] [पूरा नाम]" बोलें (जैसे "Pomfret 20,000 Sanjay Kapoor"), और एक एंट्री व रिकॉर्डिंग सहेजने के लिए "रोकें" दबाएं।',
    kpiVolume: 'कुल नीलामी राशि',
    kpiLots: 'दर्ज लॉट',
    kpiBuyers: 'सक्रिय खरीदार',
    statusLive: 'लाइव चालू',
    statusStandby: 'प्रतीक्षा में',
  },
  mr: {
    appTitle: 'खाताबोल',
    subtitle: 'घाऊक मासे लिलावासाठी व्हॉइस-फर्स्ट खातेवही',
    tabLive: 'लाइव्ह लिलाव',
    tabSessions: 'मागील लिलाव',
    tabCalendar: 'कॅलेंडर आणि रेकॉर्डिंग',
    tabGenerateBill: 'Generate Bill',
    comingSoon: 'Coming Soon',
    comingSoonDesc: 'खरेदीदारांसाठी स्वयंचलित बिल आणि सेटलमेंट पावती लवकरच येत आहे.',
    walkthroughBtn: 'मार्गदर्शिका / Walkthrough',
    walkthroughBadge: 'खाताबोल मार्गदर्शिका',
    backBtn: 'मागे',
    skipBtn: 'वगळा',
    nextBtn: 'पुढे',
    finishWalkthroughBtn: 'सुरू करा',
    darkModeBtn: 'Dark Mode',
    lightModeBtn: 'Light Mode',
    marketHub: 'बाजार केंद्र',
    startAuction: 'लिलाव सुरू करा',
    stopAuction: 'लिलाव थांबवा',
    runningTime: 'लिलावाचा वेळ',
    recordingTime: 'रेकॉर्डिंग वेळ',
    startSpeak: 'सुरू करा',
    stopSpeak: 'थांबवा',
    simulateCalls: 'जलद कॉल्स सिम्युलेट करा',
    stopSim: 'सिम्युलेशन थांबवा',
    testCallsLabel: 'नमुना कॉल्स',
    sample15k: 'Surmai 15000 Ramesh Kulkarni',
    sample30k: 'Halwa 30000 Suresh Patil',
    sample50k: 'Bombil 50000 Deepak Verma',
    sampleCorrection: 'Change buyer to Mahesh Desai',
    quickPlaceholder: 'बोला किंवा लिहा उदा. "Pomfret 20,000 Sanjay Kapoor"',
    logEntryBtn: 'नोंद करा',
    ledgerTitle: 'लाइव्ह लॉट नोंदवही',
    emptyLedger:
      'या लिलावात अद्याप कोणताही लॉट नोंदवलेला नाही. प्रत्येक लॉटसाठी सुरू करा → बोला → थांबवा दाबा.',
    sortLabel: 'क्रमवारी',
    ascLabel: 'चढता ↑',
    descLabel: 'उतरता ↓',
    totalLabel: 'एकूण',
    lotCol: 'लॉट #',
    timeCol: 'वेळ',
    fishCol: 'माशाचे नाव',
    transcriptCol: 'पूर्ण बोललेले संभाषण',
    entryAudioCol: 'लॉट रेकॉर्डिंग',
    priceCol: 'किंमत',
    buyerCol: 'खरेदीदार (नाव व आडनाव)',
    statusCol: 'स्थिती',
    actionsCol: 'कृती',
    confirmedBadge: 'निश्चित',
    correctedBadge: 'दुरुस्त केले',
    needsCheckBadge: 'तपासणी आवश्यक',
    editBtn: 'बदला',
    saveBtn: 'जतन करा',
    deleteBtn: 'काढा',
    deleteAuctionBtn: 'लिलाव हटवा',
    buyerTotalsTitle: 'खरेदीदार एकूण रक्कम',
    emptyBuyers: 'लॉट नोंदवल्यावर खरेदीदारांची एकूण रक्कम येथे दिसेल.',
    lotsCountSuffix: 'लॉट',
    exportExcel: 'Excel (.XLS)',
    exportPdf: 'PDF अहवाल',
    copyBtn: 'कॉपी',
    copiedBtn: 'कॉपी केले!',
    pleaseStartPopup: 'कृपया लिलाव सुरू करा.',
    noSpeechPopup: 'स्पष्ट आवाज आला नाही. सुरू करा दाबा, स्पष्ट बोला, नंतर थांबवा दाबा.',
    sessionsTitle: 'मागील लिलाव',
    noSessions: 'अद्याप कोणताही पूर्ण लिलाव नाही. सत्र जतन करण्यासाठी "लिलाव थांबवा" दाबा.',
    expandBtn: 'माहिती उघडा',
    minimizeBtn: 'कमी करा',
    calendarTitle: 'कॅलेंडर आणि रेकॉर्डिंग',
    selectDateLabel: 'तारीख निवडा',
    auctionsOnDate: 'निवडलेल्या तारखेचे लिलाव',
    noRecordingsOnDate: 'या तारखेसाठी कोणताही लिलाव किंवा रेकॉर्डिंग सापडला नाही.',
    noClipLabel: 'मजकूर / नमुना',
    speakingFormatHint:
      'एका लॉटसाठी "सुरू करा" दाबा, "[माशाचे नाव] [किंमत] [नाव व आडनाव]" बोला (उदा. "Pomfret 20,000 Sanjay Kapoor") आणि एकच नोंद व रेकॉर्डिंग जतन करण्यासाठी "थांबवा" दाबा.',
    kpiVolume: 'एकूण लिलाव रक्कम',
    kpiLots: 'नोंदवलेले लॉट',
    kpiBuyers: 'सक्रिय खरेदीदार',
    statusLive: 'लाइव्ह सुरू',
    statusStandby: 'प्रतीक्षेत',
  },
};

function sanitizeFishName(name: string): string {
  return name
    .replace(/\b(?:peti|crate|पेटी|क्रेट)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim() || '—';
}

function getLocalDateKey(d = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function sortLotRows(rows: AuctionLotEntry[], field: SortField, asc: boolean): AuctionLotEntry[] {
  const copy = [...rows];
  copy.sort((a, b) => {
    let cmp = 0;
    if (field === 'lotNumber') cmp = a.lotNumber - b.lotNumber;
    else if (field === 'price') cmp = (a.price ?? -1) - (b.price ?? -1);
    else if (field === 'fishName') cmp = a.fishName.localeCompare(b.fishName);
    else if (field === 'buyer') cmp = (a.buyer ?? '').localeCompare(b.buyer ?? '');
    else if (field === 'status') cmp = a.status.localeCompare(b.status);
    return asc ? cmp : -cmp;
  });
  return copy;
}

function escapeHtml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface FishDropdownInputProps {
  value: string;
  onChange: (val: string) => void;
  datalistId: string;
  isDark: boolean;
}

function FishDropdownInput({ value, onChange, datalistId, isDark }: FishDropdownInputProps) {
  return (
    <div className="flex items-center gap-1.5">
      <input
        type="text"
        list={datalistId}
        value={value}
        onChange={(e) => onChange(sanitizeFishName(e.target.value))}
        placeholder="Select or type"
        className={`w-28 border rounded-lg px-2.5 py-1.5 text-xs focus:outline-none ${
          isDark
            ? 'bg-slate-950 border-slate-700 focus:border-teal-400 text-white'
            : 'bg-white border-slate-300 focus:border-teal-600 text-slate-900'
        }`}
      />
      <select
        aria-label="Common fish options"
        value={
          COMMON_FISH_OPTIONS.includes(value as (typeof COMMON_FISH_OPTIONS)[number]) ? value : ''
        }
        onChange={(e) => {
          if (e.target.value) {
            onChange(e.target.value);
          }
        }}
        className={`max-w-[88px] border rounded-lg px-1.5 py-1.5 text-xs focus:outline-none ${
          isDark
            ? 'bg-slate-950 border-slate-700 focus:border-teal-400 text-teal-300'
            : 'bg-white border-slate-300 focus:border-teal-600 text-teal-700'
        }`}
      >
        <option value="">List ▼</option>
        {COMMON_FISH_OPTIONS.map((fish) => (
          <option key={fish} value={fish}>
            {fish}
          </option>
        ))}
      </select>
      <datalist id={datalistId}>
        {COMMON_FISH_OPTIONS.map((fish) => (
          <option key={fish} value={fish} />
        ))}
      </datalist>
    </div>
  );
}

export default function App() {
  const transcriberRef = useRef<ResilientTranscriber | null>(null);
  if (!transcriberRef.current) {
    transcriberRef.current = new ResilientTranscriber();
  }

  const [uiLang, setUiLang] = useState<UiLanguage>('en');
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');
  const [activeTab, setActiveTab] = useState<ActiveTab>('live');
  const [marketHub, setMarketHub] = useState<string>(MARKET_HUBS[0]);

  const [showWalkthrough, setShowWalkthrough] = useState<boolean>(true);
  const [walkthroughStep, setWalkthroughStep] = useState<number>(0);

  const [isAuctionRunning, setIsAuctionRunning] = useState<boolean>(false);
  const [auctionElapsedSec, setAuctionElapsedSec] = useState<number>(0);
  const auctionStartedAtRef = useRef<string>('');
  const sessionCounterRef = useRef<number>(1);

  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [recordingElapsedSec, setRecordingElapsedSec] = useState<number>(0);

  const [entries, setEntries] = useState<AuctionLotEntry[]>([]);
  const [completedSessions, setCompletedSessions] = useState<CompletedAuctionSession[]>([]);
  const [expandedSessionIds, setExpandedSessionIds] = useState<Record<string, boolean>>({});
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(getLocalDateKey());

  const [statusMessage, setStatusMessage] = useState<string>('');
  const [popupNotice, setPopupNotice] = useState<string | null>(null);
  const [lastSource, setLastSource] = useState<string>('browser-speech');
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [quickInput, setQuickInput] = useState<string>('');
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);

  const [sortField, setSortField] = useState<SortField>('lotNumber');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [expandedBuyers, setExpandedBuyers] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFish, setEditFish] = useState<string>('');
  const [editPrice, setEditPrice] = useState<string>('');
  const [editBuyer, setEditBuyer] = useState<string>('');

  const [pastSortField, setPastSortField] = useState<SortField>('lotNumber');
  const [pastSortAsc, setPastSortAsc] = useState<boolean>(false);
  const [pastEditingKey, setPastEditingKey] = useState<string | null>(null);
  const [pastEditFish, setPastEditFish] = useState<string>('');
  const [pastEditPrice, setPastEditPrice] = useState<string>('');
  const [pastEditBuyer, setPastEditBuyer] = useState<string>('');
  const [pastExpandedBuyers, setPastExpandedBuyers] = useState<Record<string, boolean>>({});

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const speechRecRef = useRef<any>(null);
  const fullSessionUtteranceRef = useRef<string>('');
  const lotCounterRef = useRef<number>(0);

  const isDark = themeMode === 'dark';
  const t = UI_TEXT[uiLang];
  const steps = WALKTHROUGH_STEPS[uiLang];
  const hasApiKey = transcriberRef.current.hasApiKey();

  const cardSurface = isDark
    ? 'bg-slate-900/70 backdrop-blur-xl border-white/[0.08] text-slate-100 shadow-xl shadow-black/25'
    : 'bg-white/95 backdrop-blur-xl border-slate-200/90 text-slate-900 shadow-lg shadow-slate-200/70';

  const nestedSurface = isDark
    ? 'bg-slate-950/90 border-white/[0.08] text-slate-200'
    : 'bg-slate-50 border-slate-200 text-slate-800';

  const mutedText = isDark ? 'text-slate-400' : 'text-slate-600';

  const showPopup = (msg: string) => {
    setPopupNotice(msg);
  };

  useEffect(() => {
    if (!isAuctionRunning) return;
    const timer = setInterval(() => {
      setAuctionElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isAuctionRunning]);

  useEffect(() => {
    if (!isSpeaking) {
      setRecordingElapsedSec(0);
      return;
    }
    const timer = setInterval(() => {
      setRecordingElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isSpeaking]);

  const applyUtteranceToLedger = (spokenText: string, source: string, audioUrl?: string) => {
    const cleanedText = spokenText.trim();
    if (!cleanedText) {
      showPopup(t.noSpeechPopup);
      return;
    }

    setLastSource(source);
    const prevTop = entries[0] ?? null;
    const action = parseAuctionUtterance(cleanedText, prevTop);

    if (action.type === 'undo_last' || action.type === 'delete_last') {
      setEntries((prev) => {
        if (prev.length === 0) return prev;
        const [, ...rest] = prev;
        return rest;
      });
      return;
    }

    if (action.type === 'correct_last') {
      setEntries((prev) => {
        if (prev.length === 0) return prev;
        const [latest, ...rest] = prev;
        const updated: AuctionLotEntry = {
          ...latest,
          price: action.price !== undefined ? action.price : latest.price,
          buyer: action.buyer !== undefined ? action.buyer : latest.buyer,
          fishName:
            action.fishName !== undefined ? sanitizeFishName(action.fishName) : latest.fishName,
          quantityUnit: undefined,
          status: 'corrected',
          missingFields: [],
          audioUrl: audioUrl ?? latest.audioUrl,
        };
        return [updated, ...rest];
      });
      return;
    }

    lotCounterRef.current += 1;
    const now = new Date();
    const newEntry: AuctionLotEntry = {
      id: `${Date.now()}-${lotCounterRef.current}`,
      lotNumber: lotCounterRef.current,
      timeLabel: now.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      dateKey: getLocalDateKey(now),
      audioUrl,
      ...action.entry,
      fishName: sanitizeFishName(action.entry.fishName),
      quantityUnit: undefined,
    };

    setEntries((prev) => [newEntry, ...prev]);
    setStatusMessage(`${newEntry.fishName} | ${newEntry.price ?? '—'} | ${newEntry.buyer ?? '—'}`);
  };

  const startSpeaking = async () => {
    if (!isAuctionRunning) {
      showPopup(t.pleaseStartPopup);
      return;
    }
    if (isSpeaking) return;

    fullSessionUtteranceRef.current = '';
    setIsSpeaking(true);

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        chunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
      } catch {
        mediaRecorderRef.current = null;
      }
    }

    if (typeof window !== 'undefined') {
      const SpeechCtor =
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
      if (SpeechCtor) {
        try {
          const rec = new SpeechCtor();
          rec.lang = uiLang === 'mr' ? 'mr-IN' : uiLang === 'hi' ? 'hi-IN' : 'en-IN';
          rec.interimResults = true;
          rec.continuous = true;

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          rec.onresult = (event: any) => {
            let combined = '';
            for (let i = 0; i < event.results.length; i += 1) {
              const phrase = String(event.results[i][0]?.transcript ?? '').trim();
              if (phrase) {
                combined = `${combined} ${phrase}`.trim();
              }
            }
            if (combined) {
              fullSessionUtteranceRef.current = combined;
            }
          };

          rec.start();
          speechRecRef.current = rec;
        } catch {
          speechRecRef.current = null;
        }
      }
    }
  };

  const stopSpeaking = () => {
    if (!isSpeaking) return;
    setIsSpeaking(false);

    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }

    const spokenText = fullSessionUtteranceRef.current.trim();
    fullSessionUtteranceRef.current = '';

    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;

    const commitSingleEntry = (clipUrl?: string) => {
      if (!spokenText) {
        showPopup(t.noSpeechPopup);
        return;
      }
      applyUtteranceToLedger(spokenText, 'browser-speech', clipUrl);
    };

    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => {
        const tracks = recorder.stream?.getTracks() ?? [];
        tracks.forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];
        const clipUrl = blob.size > 0 ? URL.createObjectURL(blob) : undefined;
        setTimeout(() => commitSingleEntry(clipUrl), 250);
      };
      recorder.stop();
    } else {
      setTimeout(() => commitSingleEntry(undefined), 250);
    }
  };

  const handleToggleSpeak = () => {
    if (!isAuctionRunning) {
      showPopup(t.pleaseStartPopup);
      return;
    }
    if (isSpeaking) {
      stopSpeaking();
    } else {
      void startSpeaking();
    }
  };

  const handleStartOrStopAuction = () => {
    if (isAuctionRunning) {
      setIsAuctionRunning(false);
      setIsSimulating(false);
      if (isSpeaking) {
        stopSpeaking();
      }

      const endedAt = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const sessionVolume = entries.reduce(
        (sum, e) => sum + (typeof e.price === 'number' ? e.price : 0),
        0
      );

      if (entries.length > 0 || auctionElapsedSec > 0) {
        const newSession: CompletedAuctionSession = {
          id: `session-${Date.now()}-${sessionCounterRef.current}`,
          sessionNumber: sessionCounterRef.current,
          marketHub,
          dateKey: getLocalDateKey(),
          startedAt: auctionStartedAtRef.current || endedAt,
          endedAt,
          durationSec: auctionElapsedSec,
          entries: [...entries],
          totalAmount: sessionVolume,
        };
        sessionCounterRef.current += 1;
        setCompletedSessions((prev) => [newSession, ...prev]);
        setExpandedSessionIds((prev) => ({ ...prev, [newSession.id]: true }));
      }

      setEntries([]);
      setAuctionElapsedSec(0);
      lotCounterRef.current = 0;
      setStatusMessage(t.stopAuction);
    } else {
      setActiveTab('live');
      setEntries([]);
      lotCounterRef.current = 0;
      setAuctionElapsedSec(0);
      auctionStartedAtRef.current = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setIsAuctionRunning(true);
      setStatusMessage(t.startAuction);
    }
  };

  const triggerPresetOrSample = async (
    presetTextOrKey: string | 'clean' | 'hinglish' | 'noisy' | 'correction'
  ) => {
    if (!isAuctionRunning) {
      showPopup(t.pleaseStartPopup);
      return;
    }
    if (
      presetTextOrKey === 'clean' ||
      presetTextOrKey === 'hinglish' ||
      presetTextOrKey === 'noisy' ||
      presetTextOrKey === 'correction'
    ) {
      if (!transcriberRef.current) return;
      const res = await transcriberRef.current.transcribeSample(presetTextOrKey);
      applyUtteranceToLedger(res.text, res.source);
      return;
    }
    applyUtteranceToLedger(presetTextOrKey, 'preset-call');
  };

  const handleQuickTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim()) return;
    if (!isAuctionRunning) {
      showPopup(t.pleaseStartPopup);
      return;
    }
    applyUtteranceToLedger(quickInput.trim(), 'manual-input');
    setQuickInput('');
  };

  const handleToggleSimulation = () => {
    if (!isAuctionRunning) {
      showPopup(t.pleaseStartPopup);
      return;
    }
    setIsSimulating((prev) => !prev);
  };

  const simIdxRef = useRef<number>(0);

  // Silent rapid simulation cycling through 12 distinct auction calls
  useEffect(() => {
    if (!isSimulating || !isAuctionRunning) return;
    const interval = setInterval(() => {
      const callText = RAPID_SIM_CALLS[simIdxRef.current % RAPID_SIM_CALLS.length];
      simIdxRef.current += 1;
      applyUtteranceToLedger(callText, 'simulation-feed');
    }, 2800);
    return () => clearInterval(interval);
  }, [isSimulating, isAuctionRunning]);

  const sortedEntries = useMemo(
    () => sortLotRows(entries, sortField, sortAsc),
    [entries, sortField, sortAsc]
  );

  const startEditing = (row: AuctionLotEntry) => {
    setEditingId(row.id);
    setEditFish(row.fishName === '—' ? '' : sanitizeFishName(row.fishName));
    setEditPrice(row.price !== null ? String(row.price) : '');
    setEditBuyer(row.buyer ?? '');
  };

  const saveEdit = (id: string) => {
    const numericPrice = editPrice.trim() === '' ? null : Number(editPrice);
    setEntries((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              fishName: sanitizeFishName(editFish),
              quantityUnit: undefined,
              price: numericPrice !== null && !Number.isNaN(numericPrice) ? numericPrice : null,
              buyer: editBuyer.trim() || null,
              status: 'corrected' as AuctionEntryStatus,
              missingFields: [],
            }
          : row
      )
    );
    setEditingId(null);
  };

  const deleteEntry = (id: string) => {
    setEntries((prev) => prev.filter((row) => row.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const startPastEdit = (sessionId: string, row: AuctionLotEntry) => {
    setPastEditingKey(`${sessionId}:${row.id}`);
    setPastEditFish(row.fishName === '—' ? '' : sanitizeFishName(row.fishName));
    setPastEditPrice(row.price !== null ? String(row.price) : '');
    setPastEditBuyer(row.buyer ?? '');
  };

  const savePastEdit = (sessionId: string, entryId: string) => {
    const numericPrice = pastEditPrice.trim() === '' ? null : Number(pastEditPrice);
    setCompletedSessions((prev) =>
      prev.map((sess) => {
        if (sess.id !== sessionId) return sess;
        const updatedEntries = sess.entries.map((row) =>
          row.id === entryId
            ? {
                ...row,
                fishName: sanitizeFishName(pastEditFish),
                quantityUnit: undefined,
                price: numericPrice !== null && !Number.isNaN(numericPrice) ? numericPrice : null,
                buyer: pastEditBuyer.trim() || null,
                status: 'corrected' as AuctionEntryStatus,
                missingFields: [],
              }
            : row
        );
        const totalAmount = updatedEntries.reduce(
          (sum, it) => sum + (typeof it.price === 'number' ? it.price : 0),
          0
        );
        return { ...sess, entries: updatedEntries, totalAmount };
      })
    );
    setPastEditingKey(null);
  };

  const deletePastEntry = (sessionId: string, entryId: string) => {
    setCompletedSessions((prev) =>
      prev.map((sess) => {
        if (sess.id !== sessionId) return sess;
        const updatedEntries = sess.entries.filter((row) => row.id !== entryId);
        const totalAmount = updatedEntries.reduce(
          (sum, it) => sum + (typeof it.price === 'number' ? it.price : 0),
          0
        );
        return { ...sess, entries: updatedEntries, totalAmount };
      })
    );
    if (pastEditingKey === `${sessionId}:${entryId}`) {
      setPastEditingKey(null);
    }
  };

  const deletePastAuction = (sessionId: string) => {
    setCompletedSessions((prev) => prev.filter((sess) => sess.id !== sessionId));
    setExpandedSessionIds((prev) => {
      const next = { ...prev };
      delete next[sessionId];
      return next;
    });
  };

  const buyerSummaries = useMemo(() => computeBuyerSummaries(entries), [entries]);
  const totalVolume = useMemo(
    () => entries.reduce((acc, item) => acc + (typeof item.price === 'number' ? item.price : 0), 0),
    [entries]
  );

  const toggleBuyerDropdown = (buyerName: string) => {
    setExpandedBuyers((prev) => ({ ...prev, [buyerName]: !prev[buyerName] }));
  };

  const toggleSessionAccordion = (sessionId: string) => {
    setExpandedSessionIds((prev) => ({ ...prev, [sessionId]: !prev[sessionId] }));
  };

  const sessionsOnSelectedDate = useMemo(
    () => completedSessions.filter((s) => s.dateKey === selectedCalendarDate),
    [completedSessions, selectedCalendarDate]
  );

  const exportSessionExcel = (sessionTitle: string, rowsToExport: AuctionLotEntry[]) => {
    const summaries = computeBuyerSummaries(rowsToExport);
    const bodyRows = summaries
      .flatMap((b) =>
        b.items.map(
          (item) => `
          <tr>
            <td>${escapeHtml(b.buyer)}</td>
            <td>${b.lotsWon}</td>
            <td>${b.totalAmount}</td>
            <td>${item.lotNumber}</td>
            <td>${escapeHtml(sanitizeFishName(item.fishName))}</td>
            <td>${item.price !== null ? item.price : ''}</td>
            <td>${escapeHtml(item.timeLabel)}</td>
            <td>${escapeHtml(item.rawUtterance)}</td>
          </tr>`
        )
      )
      .join('');

    const htmlWorkbook = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:x="urn:schemas-microsoft-com:office:excel"
            xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
        </head>
        <body>
          <table border="1">
            <thead>
              <tr>
                <th>Buyer</th>
                <th>Lots Won</th>
                <th>Buyer Total (INR)</th>
                <th>Lot #</th>
                <th>Fish Name</th>
                <th>Price (INR)</th>
                <th>Time</th>
                <th>Full Spoken Transcript</th>
              </tr>
            </thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </body>
      </html>
    `;

    const blob = new Blob(['\uFEFF', htmlWorkbook], {
      type: 'application/vnd.ms-excel;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sessionTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}.xls`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportSessionPdf = (heading: string, hubName: string, rowsToExport: AuctionLotEntry[]) => {
    const win = window.open('', '_blank', 'width=840,height=660');
    if (!win) return;
    const summaries = computeBuyerSummaries(rowsToExport);
    const sessionSum = rowsToExport.reduce(
      (acc, it) => acc + (typeof it.price === 'number' ? it.price : 0),
      0
    );

    const buyerHtml = summaries
      .map(
        (b) => `
        <div style="margin-bottom:14px;border:1px solid #cbd5e1;padding:10px;border-radius:6px;">
          <strong>${escapeHtml(b.buyer)}</strong> — ${b.lotsWon} ${t.lotsCountSuffix} · Total: ₹${b.totalAmount.toLocaleString('en-IN')}
          <ul>
            ${b.items
              .map(
                (it) =>
                  `<li>Lot #${it.lotNumber} (${escapeHtml(it.timeLabel)}) · <strong>${escapeHtml(
                    sanitizeFishName(it.fishName)
                  )}</strong> — ₹${
                    it.price !== null ? it.price.toLocaleString('en-IN') : '—'
                  } ("${escapeHtml(it.rawUtterance)}")</li>`
              )
              .join('')}
          </ul>
        </div>`
      )
      .join('');

    win.document.write(`
      <html>
        <head><meta charset="UTF-8" /><title>${escapeHtml(heading)} — ${escapeHtml(hubName)}</title></head>
        <body style="font-family:sans-serif;padding:24px;color:#0f172a;">
          <h1>${escapeHtml(heading)}</h1>
          <p>${escapeHtml(hubName)} | ${t.totalLabel}: <strong>₹${sessionSum.toLocaleString('en-IN')}</strong></p>
          ${buyerHtml || `<p>${t.emptyBuyers}</p>`}
          <script>window.print();</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const handleCopySummary = async () => {
    const lines = buyerSummaries.flatMap((b) => [
      `${b.buyer} (${b.lotsWon} ${t.lotsCountSuffix}) — ₹${b.totalAmount.toLocaleString('en-IN')}`,
      ...b.items.map(
        (it) =>
          `  • Lot #${it.lotNumber}: ${sanitizeFishName(it.fishName)} — ₹${
            it.price !== null ? it.price.toLocaleString('en-IN') : '—'
          }`
      ),
    ]);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // ignore
    }
  };

  const renderSavedSessionsList = (
    sessionsList: CompletedAuctionSession[],
    emptyMsg: string,
    allowDeleteAuction: boolean
  ) => {
    if (sessionsList.length === 0) {
      return (
        <div className={`rounded-2xl border border-dashed py-12 px-4 text-center ${nestedSurface}`}>
          <p className={`text-sm ${mutedText}`}>{emptyMsg}</p>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {sessionsList.map((sess) => {
          const isOpen = Boolean(expandedSessionIds[sess.id]);
          const sessRows = sortLotRows(sess.entries, pastSortField, pastSortAsc);
          const sessBuyers = computeBuyerSummaries(sess.entries);

          return (
            <div
              key={sess.id}
              className={`border rounded-2xl overflow-hidden transition-all ${nestedSurface}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <button
                  type="button"
                  onClick={() => toggleSessionAccordion(sess.id)}
                  className="flex-1 flex flex-wrap items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="h-10 w-10 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400 font-bold text-sm">
                      #{sess.sessionNumber}
                    </div>
                    <div>
                      <div className="font-semibold text-sm sm:text-base tracking-tight">
                        {sess.marketHub}{' '}
                        <span className={`font-normal ${mutedText}`}>· {sess.dateKey}</span>
                      </div>
                      <div className={`text-xs tabular-nums mt-0.5 ${mutedText}`}>
                        {sess.startedAt} – {sess.endedAt} · {t.runningTime}:{' '}
                        {formatDuration(sess.durationSec)} · {sess.entries.length}{' '}
                        {t.lotsCountSuffix}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`font-bold tabular-nums text-base ${
                        isDark ? 'text-emerald-300' : 'text-emerald-700'
                      }`}
                    >
                      ₹{sess.totalAmount.toLocaleString('en-IN')}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium ${
                        isDark
                          ? 'bg-slate-900 border-white/10 text-teal-300'
                          : 'bg-white border-slate-200 text-teal-700'
                      }`}
                    >
                      {isOpen ? t.minimizeBtn : t.expandBtn}
                      <span>{isOpen ? '▲' : '▼'}</span>
                    </span>
                  </div>
                </button>

                {allowDeleteAuction && (
                  <button
                    type="button"
                    onClick={() => deletePastAuction(sess.id)}
                    className="min-h-[36px] px-3.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-400 transition"
                  >
                    {t.deleteAuctionBtn}
                  </button>
                )}
              </div>

              {isOpen && (
                <div
                  className={`px-5 pb-5 pt-4 border-t space-y-5 ${
                    isDark ? 'border-white/[0.06] bg-slate-900/30' : 'border-slate-200 bg-white/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}>
                      {t.buyerTotalsTitle}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          exportSessionExcel(
                            `auction-${sess.sessionNumber}-${sess.marketHub}`,
                            sess.entries
                          )
                        }
                        className="min-h-[36px] px-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-semibold text-emerald-400 transition"
                      >
                        {t.exportExcel}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          exportSessionPdf(
                            `Auction #${sess.sessionNumber}`,
                            sess.marketHub,
                            sess.entries
                          )
                        }
                        className="min-h-[36px] px-3.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-xs font-semibold text-sky-400 transition"
                      >
                        {t.exportPdf}
                      </button>
                    </div>
                  </div>

                  {sessBuyers.length === 0 ? (
                    <p className={`text-xs ${mutedText}`}>{t.emptyBuyers}</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {sessBuyers.map((b) => {
                        const bKey = `${sess.id}:${b.buyer}`;
                        const bOpen = Boolean(pastExpandedBuyers[bKey]);
                        return (
                          <div
                            key={bKey}
                            className={`border rounded-xl p-3 text-xs ${nestedSurface}`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setPastExpandedBuyers((p) => ({ ...p, [bKey]: !p[bKey] }))
                              }
                              className="w-full flex items-center justify-between text-left"
                            >
                              <span className="font-semibold">
                                {b.buyer}{' '}
                                <span className={`font-normal ${mutedText}`}>
                                  ({b.lotsWon} {t.lotsCountSuffix})
                                </span>{' '}
                                <span className="text-teal-400 ml-1">{bOpen ? '▲' : '▼'}</span>
                              </span>
                              <span
                                className={`font-bold tabular-nums ${
                                  isDark ? 'text-emerald-300' : 'text-emerald-700'
                                }`}
                              >
                                ₹{b.totalAmount.toLocaleString('en-IN')}
                              </span>
                            </button>
                            {bOpen && (
                              <div
                                className={`mt-2.5 pt-2 border-t space-y-1.5 ${
                                  isDark ? 'border-white/[0.06]' : 'border-slate-200'
                                }`}
                              >
                                {b.items.map((it) => (
                                  <div
                                    key={it.id}
                                    className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 ${
                                      isDark ? 'bg-slate-900/90' : 'bg-white border border-slate-200'
                                    }`}
                                  >
                                    <span>
                                      <strong>Lot #{it.lotNumber}</strong> ·{' '}
                                      {sanitizeFishName(it.fishName)}
                                    </span>
                                    <span
                                      className={`tabular-nums font-semibold ${
                                        isDark ? 'text-emerald-300' : 'text-emerald-700'
                                      }`}
                                    >
                                      {it.price !== null
                                        ? `₹${it.price.toLocaleString('en-IN')}`
                                        : '—'}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div
                    className={`overflow-x-auto rounded-xl border ${
                      isDark ? 'border-white/[0.07]' : 'border-slate-200'
                    }`}
                  >
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead className={isDark ? 'bg-slate-950/80' : 'bg-slate-100'}>
                        <tr
                          className={`border-b text-[11px] uppercase tracking-wider ${
                            isDark ? 'border-white/[0.08] text-slate-400' : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          <th className="py-2.5 px-3">{t.lotCol}</th>
                          <th className="py-2.5 px-3">{t.timeCol}</th>
                          <th className="py-2.5 px-3">{t.fishCol}</th>
                          <th className="py-2.5 px-3">{t.transcriptCol}</th>
                          <th className="py-2.5 px-3">{t.entryAudioCol}</th>
                          <th className="py-2.5 px-3">{t.priceCol}</th>
                          <th className="py-2.5 px-3">{t.buyerCol}</th>
                          <th className="py-2.5 px-3 text-right">{t.actionsCol}</th>
                        </tr>
                      </thead>
                      <tbody
                        className={`divide-y ${
                          isDark ? 'divide-white/[0.05]' : 'divide-slate-200'
                        }`}
                      >
                        {sessRows.map((item) => {
                          const rowKey = `${sess.id}:${item.id}`;
                          const isEditing = pastEditingKey === rowKey;
                          const cleanFish = sanitizeFishName(item.fishName);
                          return (
                            <tr key={item.id}>
                              <td className="py-2.5 px-3 tabular-nums font-semibold">
                                #{item.lotNumber}
                              </td>
                              <td className={`py-2.5 px-3 tabular-nums whitespace-nowrap ${mutedText}`}>
                                {item.timeLabel}
                              </td>
                              <td className="py-2.5 px-3 font-semibold whitespace-nowrap">
                                {isEditing ? (
                                  <FishDropdownInput
                                    value={pastEditFish}
                                    onChange={setPastEditFish}
                                    datalistId={`past-fish-${sess.id}-${item.id}`}
                                    isDark={isDark}
                                  />
                                ) : (
                                  cleanFish
                                )}
                              </td>
                              <td className="py-2.5 px-3">{item.rawUtterance}</td>
                              <td className="py-2.5 px-3">
                                {item.audioUrl ? (
                                  <audio controls src={item.audioUrl} className="w-36 h-8" />
                                ) : (
                                  <span className={`text-xs ${mutedText}`}>{t.noClipLabel}</span>
                                )}
                              </td>
                              <td
                                className={`py-2.5 px-3 tabular-nums font-semibold whitespace-nowrap ${
                                  isDark ? 'text-emerald-300' : 'text-emerald-700'
                                }`}
                              >
                                {isEditing ? (
                                  <input
                                    type="number"
                                    value={pastEditPrice}
                                    onChange={(e) => setPastEditPrice(e.target.value)}
                                    className={`w-20 border rounded-lg px-2 py-1 text-xs ${
                                      isDark
                                        ? 'bg-slate-950 border-slate-700 text-white'
                                        : 'bg-white border-slate-300 text-slate-900'
                                    }`}
                                  />
                                ) : item.price !== null ? (
                                  `₹${item.price.toLocaleString('en-IN')}`
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                {isEditing ? (
                                  <input
                                    type="text"
                                    value={pastEditBuyer}
                                    onChange={(e) => setPastEditBuyer(e.target.value)}
                                    className={`w-28 border rounded-lg px-2 py-1 text-xs ${
                                      isDark
                                        ? 'bg-slate-950 border-slate-700 text-white'
                                        : 'bg-white border-slate-300 text-slate-900'
                                    }`}
                                  />
                                ) : (
                                  item.buyer ?? '—'
                                )}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {isEditing ? (
                                    <button
                                      type="button"
                                      onClick={() => savePastEdit(sess.id, item.id)}
                                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                                    >
                                      {t.saveBtn}
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => startPastEdit(sess.id, item)}
                                      className={`px-2.5 py-1 rounded-lg border text-xs ${
                                        isDark
                                          ? 'bg-slate-800 hover:bg-slate-700 border-white/10 text-slate-200'
                                          : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                                      }`}
                                    >
                                      {t.editBtn}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => deletePastEntry(sess.id, item.id)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs text-rose-400"
                                  >
                                    {t.deleteBtn}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        isDark
          ? 'bg-[#060911] text-slate-100 selection:bg-teal-500/30 selection:text-teal-200'
          : 'bg-slate-100 text-slate-900 selection:bg-teal-500/20 selection:text-teal-900'
      }`}
    >
      {isDark && (
        <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-teal-500/[0.07] via-sky-500/[0.03] to-transparent" />
      )}

      {/* Alert Modal */}
      {popupNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div
            className={`border rounded-2xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl ${
              isDark
                ? 'bg-slate-900 border-amber-500/50 text-white'
                : 'bg-white border-amber-500 text-slate-900'
            }`}
          >
            <div className="mx-auto h-11 w-11 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 font-bold text-lg">
              !
            </div>
            <p className="text-base font-semibold">{popupNotice}</p>
            <button
              type="button"
              onClick={() => setPopupNotice(null)}
              className="w-full min-h-[44px] px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* 8-Step Walkthrough Modal */}
      {showWalkthrough && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div
            className={`border rounded-2xl p-6 max-w-lg w-full space-y-5 shadow-2xl ${
              isDark
                ? 'bg-slate-900/95 border-teal-500/40 text-slate-100'
                : 'bg-white border-teal-500/40 text-slate-900'
            }`}
          >
            <div
              className={`flex items-start justify-between gap-3 border-b pb-4 ${
                isDark ? 'border-white/[0.08]' : 'border-slate-200'
              }`}
            >
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-500/15 border border-teal-500/30 text-[11px] font-semibold uppercase tracking-wider text-teal-400">
                  {t.walkthroughBadge} · {walkthroughStep + 1} / {steps.length}
                </span>
                <h2 className="text-lg sm:text-xl font-bold mt-2 tracking-tight">
                  {steps[walkthroughStep].title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowWalkthrough(false)}
                className={`h-8 w-8 rounded-lg text-xs flex items-center justify-center ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                ✕
              </button>
            </div>

            <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
              {steps[walkthroughStep].detail}
            </p>

            <div className="space-y-2.5">
              <div
                className={`h-1.5 w-full rounded-full overflow-hidden ${
                  isDark ? 'bg-slate-800' : 'bg-slate-200'
                }`}
              >
                <div
                  className="h-full bg-gradient-to-r from-teal-400 to-sky-400 transition-all duration-300"
                  style={{ width: `${((walkthroughStep + 1) / steps.length) * 100}%` }}
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {steps.map((st, idx) => (
                  <button
                    key={st.title}
                    type="button"
                    onClick={() => setWalkthroughStep(idx)}
                    className={`h-7 px-2.5 rounded-lg text-xs font-semibold transition ${
                      idx === walkthroughStep
                        ? 'bg-teal-500 text-slate-950 shadow-sm'
                        : idx < walkthroughStep
                        ? 'bg-teal-500/20 text-teal-400 border border-teal-500/30'
                        : isDark
                        ? 'bg-slate-800/80 text-slate-400 hover:text-white'
                        : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`flex items-center justify-between gap-2 pt-3 border-t ${
                isDark ? 'border-white/[0.08]' : 'border-slate-200'
              }`}
            >
              <button
                type="button"
                disabled={walkthroughStep === 0}
                onClick={() => setWalkthroughStep((s) => Math.max(0, s - 1))}
                className={`min-h-[42px] px-4 rounded-xl disabled:opacity-40 text-xs sm:text-sm font-medium transition ${
                  isDark
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                }`}
              >
                {t.backBtn}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowWalkthrough(false)}
                  className={`min-h-[42px] px-3.5 rounded-xl text-xs sm:text-sm transition ${
                    isDark
                      ? 'bg-slate-800/70 hover:bg-slate-700 text-slate-300'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {t.skipBtn}
                </button>

                {walkthroughStep < steps.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setWalkthroughStep((s) => Math.min(steps.length - 1, s + 1))}
                    className="min-h-[42px] px-5 rounded-xl bg-teal-500 hover:bg-teal-400 text-xs sm:text-sm font-bold text-slate-950 shadow-lg shadow-teal-500/20 transition"
                  >
                    {t.nextBtn}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowWalkthrough(false)}
                    className="min-h-[42px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs sm:text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition"
                  >
                    {t.finishWalkthroughBtn}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="relative max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6">
        {/* Top Executive Header */}
        <header className={`flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border rounded-2xl px-5 py-4 ${cardSurface}`}>
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-teal-400 to-sky-500 flex items-center justify-center text-slate-950 shadow-lg shadow-teal-500/25 shrink-0">
              <svg
                className="w-6 h-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="22" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t.appTitle}</h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide ${
                    isAuctionRunning
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : isDark
                      ? 'bg-slate-800 text-slate-400 border border-white/10'
                      : 'bg-slate-200 text-slate-700 border border-slate-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isAuctionRunning ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                    }`}
                  />
                  {isAuctionRunning ? t.statusLive : t.statusStandby}
                </span>
              </div>
              <p className={`text-xs sm:text-sm mt-0.5 ${mutedText}`}>{t.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Language Selector */}
            <div className={`inline-flex rounded-xl border p-1 ${nestedSurface}`}>
              {(['en', 'hi', 'mr'] as UiLanguage[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setUiLang(lang)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition ${
                    uiLang === lang
                      ? 'bg-teal-500 text-slate-950 shadow-sm'
                      : `${mutedText} hover:opacity-100`
                  }`}
                >
                  {lang === 'en' ? 'English' : lang === 'hi' ? 'हिंदी' : 'मराठी'}
                </button>
              ))}
            </div>

            {/* Dark / Light Mode Toggle */}
            <button
              type="button"
              onClick={() => setThemeMode((m) => (m === 'dark' ? 'light' : 'dark'))}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition ${nestedSurface}`}
            >
              {isDark ? `☀ ${t.lightModeBtn}` : `🌙 ${t.darkModeBtn}`}
            </button>

            <button
              type="button"
              onClick={() => {
                setWalkthroughStep(0);
                setShowWalkthrough(true);
              }}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition ${
                isDark
                  ? 'bg-slate-800/90 hover:bg-slate-700 border-white/10 text-teal-300'
                  : 'bg-teal-50 hover:bg-teal-100 border-teal-200 text-teal-800'
              }`}
            >
              {t.walkthroughBtn}
            </button>

            <span
              className={`px-3 py-1.5 rounded-xl text-xs font-medium ${
                hasApiKey
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
              }`}
            >
              {hasApiKey ? 'Wispr Flow API' : 'Browser Speech'}
            </span>

            <span className={`hidden sm:inline-block px-3 py-1.5 rounded-xl text-xs border ${nestedSurface}`}>
              {lastSource}
            </span>
          </div>
        </header>

        {/* Navigation Tabs */}
        <nav className={`flex flex-wrap gap-2 border p-1.5 rounded-2xl w-fit ${cardSurface}`}>
          <button
            type="button"
            onClick={() => setActiveTab('live')}
            className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold transition ${
              activeTab === 'live'
                ? 'bg-gradient-to-r from-teal-500 to-sky-500 text-slate-950 shadow-md shadow-teal-500/20'
                : `${mutedText} hover:bg-teal-500/10`
            }`}
          >
            {t.tabLive}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sessions')}
            className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold transition inline-flex items-center gap-2 ${
              activeTab === 'sessions'
                ? 'bg-gradient-to-r from-teal-500 to-sky-500 text-slate-950 shadow-md shadow-teal-500/20'
                : `${mutedText} hover:bg-teal-500/10`
            }`}
          >
            <span>{t.tabSessions}</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold ${
                activeTab === 'sessions'
                  ? 'bg-slate-950/20 text-slate-950'
                  : isDark
                  ? 'bg-slate-800 text-slate-300'
                  : 'bg-slate-200 text-slate-800'
              }`}
            >
              {completedSessions.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold transition ${
              activeTab === 'calendar'
                ? 'bg-gradient-to-r from-teal-500 to-sky-500 text-slate-950 shadow-md shadow-teal-500/20'
                : `${mutedText} hover:bg-teal-500/10`
            }`}
          >
            {t.tabCalendar}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bill')}
            className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold transition ${
              activeTab === 'bill'
                ? 'bg-gradient-to-r from-teal-500 to-sky-500 text-slate-950 shadow-md shadow-teal-500/20'
                : `${mutedText} hover:bg-teal-500/10`
            }`}
          >
            {t.tabGenerateBill}
          </button>
        </nav>

        {/* TAB 1: LIVE AUCTION */}
        {activeTab === 'live' && (
          <>
            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className={`border rounded-2xl p-4 ${cardSurface}`}>
                <div className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
                  {t.kpiVolume}
                </div>
                <div
                  className={`text-xl sm:text-2xl font-bold tabular-nums mt-1 ${
                    isDark ? 'text-emerald-300' : 'text-emerald-700'
                  }`}
                >
                  ₹{totalVolume.toLocaleString('en-IN')}
                </div>
              </div>

              <div className={`border rounded-2xl p-4 ${cardSurface}`}>
                <div className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
                  {t.kpiLots}
                </div>
                <div className="text-xl sm:text-2xl font-bold tabular-nums mt-1">
                  {entries.length}
                </div>
              </div>

              <div className={`border rounded-2xl p-4 ${cardSurface}`}>
                <div className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
                  {t.kpiBuyers}
                </div>
                <div
                  className={`text-xl sm:text-2xl font-bold tabular-nums mt-1 ${
                    isDark ? 'text-sky-300' : 'text-sky-700'
                  }`}
                >
                  {buyerSummaries.length}
                </div>
              </div>

              <div className={`border rounded-2xl p-4 ${cardSurface}`}>
                <div className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
                  {t.runningTime}
                </div>
                <div
                  className={`text-xl sm:text-2xl font-bold tabular-nums mt-1 ${
                    isDark ? 'text-teal-300' : 'text-teal-700'
                  }`}
                >
                  {formatDuration(auctionElapsedSec)}
                </div>
              </div>
            </div>

            {/* Studio Control Console */}
            <section className={`border rounded-2xl p-4 sm:p-5 space-y-4 ${cardSurface}`}>
              <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className={`flex items-center gap-2 border rounded-xl px-3 py-1 ${nestedSurface}`}>
                    <label htmlFor="hub-select" className={`text-xs font-medium ${mutedText}`}>
                      {t.marketHub}:
                    </label>
                    <select
                      id="hub-select"
                      value={marketHub}
                      onChange={(e) => setMarketHub(e.target.value)}
                      className="min-h-[38px] bg-transparent text-sm font-semibold focus:outline-none"
                    >
                      {MARKET_HUBS.map((hub) => (
                        <option
                          key={hub}
                          value={hub}
                          className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}
                        >
                          {hub}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleStartOrStopAuction}
                    className={`min-h-[46px] px-5 rounded-xl font-bold text-sm shadow-lg transition ${
                      isAuctionRunning
                        ? 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white shadow-rose-600/25'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 shadow-emerald-500/25'
                    }`}
                  >
                    {isAuctionRunning ? t.stopAuction : t.startAuction}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleToggleSpeak}
                    aria-disabled={!isAuctionRunning}
                    className={`min-h-[46px] px-5 rounded-xl font-bold text-sm inline-flex items-center gap-2 transition ${
                      !isAuctionRunning
                        ? 'bg-slate-800/80 text-slate-500 border border-white/[0.06] opacity-60'
                        : isSpeaking
                        ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/30 ring-2 ring-rose-400/50'
                        : 'bg-sky-500 hover:bg-sky-400 text-slate-950 shadow-lg shadow-sky-500/25'
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        isSpeaking
                          ? 'bg-white animate-ping'
                          : isAuctionRunning
                          ? 'bg-slate-950'
                          : 'bg-slate-500'
                      }`}
                    />
                    {isSpeaking ? t.stopSpeak : t.startSpeak}
                  </button>

                  <div
                    className={`min-h-[46px] inline-flex items-center px-3.5 rounded-xl border text-xs sm:text-sm tabular-nums ${nestedSurface}`}
                  >
                    {t.recordingTime}:{' '}
                    <strong
                      className={`ml-1.5 font-bold ${
                        isDark ? 'text-sky-300' : 'text-sky-700'
                      }`}
                    >
                      {formatDuration(recordingElapsedSec)}
                    </strong>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleSimulation}
                    aria-disabled={!isAuctionRunning}
                    className={`min-h-[46px] px-4 rounded-xl text-xs sm:text-sm font-semibold border transition ${
                      !isAuctionRunning
                        ? 'bg-slate-800/80 text-slate-500 border-white/[0.06] opacity-60'
                        : isSimulating
                        ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-600/25'
                        : nestedSurface
                    }`}
                  >
                    {isSimulating ? t.stopSim : t.simulateCalls}
                  </button>
                </div>
              </div>

              <div
                className={`flex items-center gap-2.5 text-xs rounded-xl px-3.5 py-2.5 border ${
                  isDark
                    ? 'text-teal-200/90 bg-teal-500/[0.08] border-teal-500/20'
                    : 'text-teal-900 bg-teal-50 border-teal-200'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-teal-400 shrink-0" />
                <span>{t.speakingFormatHint}</span>
              </div>

              {/* Quick Test Presets: 15000, 30000, 50000 + Correction */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className={`text-[11px] font-semibold uppercase tracking-wider mr-1 ${mutedText}`}>
                  {t.testCallsLabel}:
                </span>
                <button
                  type="button"
                  onClick={() => void triggerPresetOrSample(t.sample15k)}
                  className={`min-h-[36px] px-3 rounded-xl border text-xs transition ${nestedSurface}`}
                >
                  {t.sample15k}
                </button>
                <button
                  type="button"
                  onClick={() => void triggerPresetOrSample(t.sample30k)}
                  className={`min-h-[36px] px-3 rounded-xl border text-xs transition ${nestedSurface}`}
                >
                  {t.sample30k}
                </button>
                <button
                  type="button"
                  onClick={() => void triggerPresetOrSample(t.sample50k)}
                  className={`min-h-[36px] px-3 rounded-xl border text-xs transition ${nestedSurface}`}
                >
                  {t.sample50k}
                </button>
                <button
                  type="button"
                  onClick={() => void triggerPresetOrSample('correction')}
                  className="min-h-[36px] px-3 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-xs text-sky-400 transition"
                >
                  {t.sampleCorrection}
                </button>
              </div>

              {/* Manual / Text Utterance Input */}
              <form onSubmit={handleQuickTextSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  placeholder={t.quickPlaceholder}
                  className={`flex-1 min-h-[46px] border rounded-xl px-4 text-sm focus:outline-none ${
                    isDark
                      ? 'bg-slate-950/90 border-white/10 focus:border-teal-400 text-white placeholder:text-slate-500'
                      : 'bg-white border-slate-300 focus:border-teal-600 text-slate-900 placeholder:text-slate-400'
                  }`}
                />
                <button
                  type="submit"
                  className={`min-h-[46px] px-6 rounded-xl border text-sm font-semibold transition ${
                    isDark
                      ? 'bg-slate-800 hover:bg-slate-700 border-white/10 text-white'
                      : 'bg-slate-800 hover:bg-slate-900 border-slate-800 text-white'
                  }`}
                >
                  {t.logEntryBtn}
                </button>
              </form>

              {statusMessage && (
                <div
                  className={`border rounded-xl px-4 py-2.5 text-xs sm:text-sm flex items-center justify-between ${
                    isDark
                      ? 'bg-slate-950/90 border-white/[0.08] text-emerald-300'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  <span>{statusMessage}</span>
                </div>
              )}
            </section>

            {/* Main Workspace: Live Lot Ledger + Buyers' Totals */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <section className={`lg:col-span-2 border rounded-2xl p-4 sm:p-5 space-y-4 ${cardSurface}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base sm:text-lg font-bold tracking-tight">
                      {t.ledgerTitle}
                    </h2>
                    <span
                      className={`px-2 py-0.5 rounded-lg border text-xs font-bold tabular-nums ${
                        isDark
                          ? 'bg-slate-800 border-white/10 text-teal-300'
                          : 'bg-teal-50 border-teal-200 text-teal-800'
                      }`}
                    >
                      {entries.length}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="sort-field" className={`text-xs ${mutedText}`}>
                      {t.sortLabel}:
                    </label>
                    <select
                      id="sort-field"
                      value={sortField}
                      onChange={(e) => setSortField(e.target.value as SortField)}
                      className={`border rounded-xl px-2.5 py-1.5 text-xs focus:outline-none ${nestedSurface}`}
                    >
                      <option value="lotNumber">{t.lotCol}</option>
                      <option value="fishName">{t.fishCol}</option>
                      <option value="price">{t.priceCol}</option>
                      <option value="buyer">{t.buyerCol}</option>
                      <option value="status">{t.statusCol}</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setSortAsc((a) => !a)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition ${nestedSurface}`}
                    >
                      {sortAsc ? t.ascLabel : t.descLabel}
                    </button>
                  </div>
                </div>

                {sortedEntries.length === 0 ? (
                  <div className={`rounded-2xl border border-dashed py-14 px-4 text-center ${nestedSurface}`}>
                    <p className={`text-sm max-w-md mx-auto ${mutedText}`}>{t.emptyLedger}</p>
                  </div>
                ) : (
                  <div
                    className={`overflow-x-auto rounded-xl border ${
                      isDark ? 'border-white/[0.07]' : 'border-slate-200'
                    }`}
                  >
                    <table className="w-full text-left border-collapse text-sm">
                      <thead className={isDark ? 'bg-slate-950/80' : 'bg-slate-100'}>
                        <tr
                          className={`border-b text-[11px] uppercase tracking-wider ${
                            isDark
                              ? 'border-white/[0.08] text-slate-400'
                              : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          <th className="py-3 px-3">{t.lotCol}</th>
                          <th className="py-3 px-3">{t.timeCol}</th>
                          <th className="py-3 px-3">{t.fishCol}</th>
                          <th className="py-3 px-3">{t.transcriptCol}</th>
                          <th className="py-3 px-3">{t.entryAudioCol}</th>
                          <th className="py-3 px-3">{t.priceCol}</th>
                          <th className="py-3 px-3">{t.buyerCol}</th>
                          <th className="py-3 px-3">{t.statusCol}</th>
                          <th className="py-3 px-3 text-right">{t.actionsCol}</th>
                        </tr>
                      </thead>
                      <tbody
                        className={`divide-y ${
                          isDark ? 'divide-white/[0.05]' : 'divide-slate-200'
                        }`}
                      >
                        {sortedEntries.map((row) => {
                          const isEditing = editingId === row.id;
                          const cleanFish = sanitizeFishName(row.fishName);
                          return (
                            <tr
                              key={row.id}
                              className={`align-middle transition ${
                                isDark ? 'hover:bg-white/[0.02]' : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-3 px-3 tabular-nums font-bold whitespace-nowrap">
                                #{row.lotNumber}
                              </td>
                              <td className={`py-3 px-3 tabular-nums text-xs whitespace-nowrap ${mutedText}`}>
                                {row.timeLabel}
                              </td>
                              <td className="py-3 px-3 font-semibold whitespace-nowrap">
                                {isEditing ? (
                                  <FishDropdownInput
                                    value={editFish}
                                    onChange={setEditFish}
                                    datalistId={`live-fish-${row.id}`}
                                    isDark={isDark}
                                  />
                                ) : (
                                  cleanFish
                                )}
                              </td>
                              <td className="py-3 px-3 min-w-[180px] break-words text-xs sm:text-sm">
                                {row.rawUtterance}
                              </td>
                              <td className="py-3 px-3 min-w-[155px]">
                                {row.audioUrl ? (
                                  <audio controls src={row.audioUrl} className="w-36 h-8" />
                                ) : (
                                  <span className={`text-xs ${mutedText}`}>{t.noClipLabel}</span>
                                )}
                              </td>
                              <td
                                className={`py-3 px-3 tabular-nums font-bold whitespace-nowrap ${
                                  isDark ? 'text-emerald-300' : 'text-emerald-700'
                                }`}
                              >
                                {isEditing ? (
                                  <input
                                    type="number"
                                    value={editPrice}
                                    onChange={(e) => setEditPrice(e.target.value)}
                                    className={`w-24 border rounded-lg px-2 py-1 text-xs ${
                                      isDark
                                        ? 'bg-slate-950 border-slate-700 text-white'
                                        : 'bg-white border-slate-300 text-slate-900'
                                    }`}
                                  />
                                ) : row.price !== null ? (
                                  `₹${row.price.toLocaleString('en-IN')}`
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td className="py-3 px-3 font-medium whitespace-nowrap">
                                {isEditing ? (
                                  <input
                                    type="text"
                                    value={editBuyer}
                                    onChange={(e) => setEditBuyer(e.target.value)}
                                    className={`w-32 border rounded-lg px-2 py-1 text-xs ${
                                      isDark
                                        ? 'bg-slate-950 border-slate-700 text-white'
                                        : 'bg-white border-slate-300 text-slate-900'
                                    }`}
                                  />
                                ) : (
                                  row.buyer ?? '—'
                                )}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                {row.status === 'needs_review' ? (
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[11px] font-semibold">
                                    {t.needsCheckBadge}
                                  </span>
                                ) : row.status === 'corrected' ? (
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-400 border border-sky-500/30 text-[11px] font-semibold">
                                    {t.correctedBadge}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[11px] font-semibold">
                                    {t.confirmedBadge}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {isEditing ? (
                                    <button
                                      type="button"
                                      onClick={() => saveEdit(row.id)}
                                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                                    >
                                      {t.saveBtn}
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => startEditing(row)}
                                      className={`px-2.5 py-1 rounded-lg border text-xs transition ${
                                        isDark
                                          ? 'bg-slate-800 hover:bg-slate-700 border-white/10 text-slate-200'
                                          : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                                      }`}
                                    >
                                      {t.editBtn}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => deleteEntry(row.id)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs text-rose-400 transition"
                                  >
                                    {t.deleteBtn}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Buyers' Totals Sidebar */}
              <aside className={`border rounded-2xl p-4 sm:p-5 space-y-4 h-fit ${cardSurface}`}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base sm:text-lg font-bold tracking-tight">
                    {t.buyerTotalsTitle}
                  </h2>
                  <button
                    type="button"
                    onClick={() => void handleCopySummary()}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition ${nestedSurface}`}
                  >
                    {copiedSummary ? t.copiedBtn : t.copyBtn}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => exportSessionExcel(`khatabol-live-${marketHub}`, entries)}
                    className="min-h-[40px] px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-semibold text-emerald-400 transition"
                  >
                    {t.exportExcel}
                  </button>
                  <button
                    type="button"
                    onClick={() => exportSessionPdf(t.appTitle, marketHub, entries)}
                    className="min-h-[40px] px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-xs font-semibold text-sky-400 transition"
                  >
                    {t.exportPdf}
                  </button>
                </div>

                {buyerSummaries.length === 0 ? (
                  <div className={`rounded-xl border border-dashed p-6 text-center ${nestedSurface}`}>
                    <p className={`text-xs ${mutedText}`}>{t.emptyBuyers}</p>
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {buyerSummaries.map((b) => {
                      const isOpen = Boolean(expandedBuyers[b.buyer]);
                      const sharePct =
                        totalVolume > 0
                          ? Math.min(100, Math.round((b.totalAmount / totalVolume) * 100))
                          : 0;
                      return (
                        <li key={b.buyer} className={`border rounded-xl overflow-hidden transition ${nestedSurface}`}>
                          <button
                            type="button"
                            onClick={() => toggleBuyerDropdown(b.buyer)}
                            className="w-full px-3.5 py-3 text-left space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="font-semibold text-sm flex items-center gap-1.5">
                                  <span>{b.buyer}</span>
                                  <span className="text-[11px] text-teal-400">
                                    {isOpen ? '▲' : '▼'}
                                  </span>
                                </div>
                                <div className={`text-xs ${mutedText}`}>
                                  {b.lotsWon} {t.lotsCountSuffix} · {sharePct}% share
                                </div>
                              </div>
                              <div
                                className={`font-bold tabular-nums text-sm ${
                                  isDark ? 'text-emerald-300' : 'text-emerald-700'
                                }`}
                              >
                                ₹{b.totalAmount.toLocaleString('en-IN')}
                              </div>
                            </div>

                            <div
                              className={`h-1 w-full rounded-full overflow-hidden ${
                                isDark ? 'bg-slate-800' : 'bg-slate-200'
                              }`}
                            >
                              <div
                                className="h-full bg-gradient-to-r from-teal-400 to-emerald-400"
                                style={{ width: `${sharePct}%` }}
                              />
                            </div>
                          </button>

                          {isOpen && (
                            <div
                              className={`px-3.5 pb-3 pt-2 border-t space-y-1.5 text-xs ${
                                isDark ? 'border-white/[0.06] bg-slate-900/40' : 'border-slate-200 bg-white'
                              }`}
                            >
                              {b.items.map((it) => (
                                <div
                                  key={it.id}
                                  className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 border ${nestedSurface}`}
                                >
                                  <span>
                                    <strong>Lot #{it.lotNumber}</strong> ·{' '}
                                    {sanitizeFishName(it.fishName)}
                                  </span>
                                  <span
                                    className={`font-semibold tabular-nums ${
                                      isDark ? 'text-emerald-300' : 'text-emerald-700'
                                    }`}
                                  >
                                    {it.price !== null ? `₹${it.price.toLocaleString('en-IN')}` : '—'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </aside>
            </div>
          </>
        )}

        {/* TAB 2: PAST AUCTIONS */}
        {activeTab === 'sessions' && (
          <section className={`border rounded-2xl p-5 space-y-4 ${cardSurface}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold tracking-tight">{t.sessionsTitle}</h2>

              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="past-sort-field" className={`text-xs ${mutedText}`}>
                  {t.sortLabel}:
                </label>
                <select
                  id="past-sort-field"
                  value={pastSortField}
                  onChange={(e) => setPastSortField(e.target.value as SortField)}
                  className={`border rounded-xl px-2.5 py-1.5 text-xs ${nestedSurface}`}
                >
                  <option value="lotNumber">{t.lotCol}</option>
                  <option value="fishName">{t.fishCol}</option>
                  <option value="price">{t.priceCol}</option>
                  <option value="buyer">{t.buyerCol}</option>
                  <option value="status">{t.statusCol}</option>
                </select>
                <button
                  type="button"
                  onClick={() => setPastSortAsc((a) => !a)}
                  className={`px-3 py-1.5 rounded-xl border text-xs ${nestedSurface}`}
                >
                  {pastSortAsc ? t.ascLabel : t.descLabel}
                </button>
              </div>
            </div>

            {renderSavedSessionsList(completedSessions, t.noSessions, true)}
          </section>
        )}

        {/* TAB 3: CALENDAR & RECORDINGS */}
        {activeTab === 'calendar' && (
          <section className={`border rounded-2xl p-5 space-y-4 ${cardSurface}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold tracking-tight">{t.calendarTitle}</h2>

              <div className="flex flex-wrap items-center gap-3">
                <div className={`flex items-center gap-2 border rounded-xl px-3 py-1 ${nestedSurface}`}>
                  <label htmlFor="calendar-date" className={`text-xs font-medium ${mutedText}`}>
                    {t.selectDateLabel}:
                  </label>
                  <input
                    id="calendar-date"
                    type="date"
                    value={selectedCalendarDate}
                    onChange={(e) => setSelectedCalendarDate(e.target.value)}
                    className="min-h-[36px] bg-transparent text-sm font-semibold focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="cal-sort-field" className={`text-xs ${mutedText}`}>
                    {t.sortLabel}:
                  </label>
                  <select
                    id="cal-sort-field"
                    value={pastSortField}
                    onChange={(e) => setPastSortField(e.target.value as SortField)}
                    className={`border rounded-xl px-2.5 py-1.5 text-xs ${nestedSurface}`}
                  >
                    <option value="lotNumber">{t.lotCol}</option>
                    <option value="fishName">{t.fishCol}</option>
                    <option value="price">{t.priceCol}</option>
                    <option value="buyer">{t.buyerCol}</option>
                    <option value="status">{t.statusCol}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setPastSortAsc((a) => !a)}
                    className={`px-3 py-1.5 rounded-xl border text-xs ${nestedSurface}`}
                  >
                    {pastSortAsc ? t.ascLabel : t.descLabel}
                  </button>
                </div>
              </div>
            </div>

            <h3 className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}>
              {t.auctionsOnDate}:{' '}
              <span className={isDark ? 'text-teal-300' : 'text-teal-700'}>
                {selectedCalendarDate}
              </span>
            </h3>

            {renderSavedSessionsList(sessionsOnSelectedDate, t.noRecordingsOnDate, false)}
          </section>
        )}

        {/* TAB 4: GENERATE BILL */}
        {activeTab === 'bill' && (
          <section className={`border rounded-2xl py-16 px-6 text-center space-y-3 ${cardSurface}`}>
            <div className="mx-auto h-12 w-12 rounded-2xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
              <svg
                className="w-6 h-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold tracking-tight">{t.comingSoon}</h2>
            <p className={`text-sm max-w-md mx-auto ${mutedText}`}>{t.comingSoonDesc}</p>
          </section>
        )}
      </div>
    </div>
  );
}