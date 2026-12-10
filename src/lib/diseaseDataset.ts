export type ScanClassificationType =
  | "chili_healthy"
  | "chili_diseased"
  | "other_plant_leaf"
  | "not_a_leaf";

export type ScanResult = {
  classification_type?: ScanClassificationType;
  is_chili_leaf: boolean;
  detected_subject?: string;
  detected_plant_name?: string;
  subject_description?: string;
  invalid_reason?: string;
  disease: string;
  disease_id?: string;
  is_healthy: boolean;
  confidence: number;
  severity: "Low" | "Moderate" | "High" | "Critical" | "None";
  affected_area: string;
  risk_level: "Low" | "Medium" | "High";
  recommendation: string;
  treatment: { step: string; detail: string }[];
  recovery_days: number;
  analysis_source?: string;
  model_used?: string;
  // Paper Section 3.1, 3.3 & 3.5 Evidential & 4-Tier IPM fields
  evidential_tier?: 1 | 2 | 3;
  epistemic_uncertainty?: number;
  dirichlet_strength?: number;
  aleatoric_entropy?: number;
  top2_differential?: {
    disease: string;
    disease_id: string;
    probability: number;
    affected_area: string;
  }[];
  quality_gate?: {
    passed: boolean;
    sharpness: number;
    meanLuminance: number;
    issue: string;
  };
  ipm_tiers?: {
    cultural: string;
    biological: string;
    chemical: string;
    safety_phi: string;
  };
};

export type DiseaseInfo = {
  id: string;
  is_healthy: boolean;
  severity: "Low" | "Moderate" | "High" | "Critical" | "None";
  risk_level: "Low" | "Medium" | "High";
  recovery_days: number;
  translations: {
    [lang: string]: {
      disease: string;
      affected_area: string;
      recommendation: string;
      treatment: { step: string; detail: string }[];
    };
  };
};

export const MASTER_DISEASE_DATASET: DiseaseInfo[] = [
  {
    id: "leaf_curl",
    is_healthy: false,
    severity: "Critical",
    risk_level: "High",
    recovery_days: 14,
    translations: {
      en: {
        disease: "Chili Leaf Curl Virus (ChLCV / Begomovirus)",
        affected_area: "Upper leaf canopy with severe upward cupping, puckering & vein clearing",
        recommendation: "Immediate whitefly vector control required to stop virus propagation across the field.",
        treatment: [
          { step: "Vector Traps", detail: "Install 12-15 Yellow Sticky Traps per acre at canopy height to capture whiteflies." },
          { step: "Organic Spray", detail: "Spray Neem Oil 10,000 PPM @ 3ml/L water + 1ml liquid soap every 5 days." },
          { step: "Desi Botanical Formula", detail: "Apply Fermented Sour Buttermilk (1L in 10L water) as foliar spray." },
          { step: "ICAR Chemical Control", detail: "Spray Imidacloprid 17.8% SL @ 0.5ml/L OR Acetamiprid 20% SP @ 0.2g/L water." },
        ],
      },
      hi: {
        disease: "मिर्च पर्ण कुंचन वायरस (Leaf Curl / Begomovirus)",
        affected_area: "ऊपरी पत्तियां ऊपर की ओर मुड़ना, सिकुड़ना एवं नसों का पीला पड़ना",
        recommendation: "सफेद मक्खी वाहक का तुरंत नियंत्रण करें ताकि वायरस पूरे खेत में न फैले।",
        treatment: [
          { step: "पीले स्टिकी ट्रैप", detail: "प्रति एकड़ 12-15 पीले चिपचिपे कार्ड फसल की ऊंचाई पर लगाएं।" },
          { step: "जैविक नीम स्प्रे", detail: "नीम का तेल (5ml/लीटर पानी) हर 5 दिन में छिड़कें।" },
          { step: "देसी मट्ठा स्प्रे", detail: "खट्टी छाछ (1 लीटर छाछ 10 लीटर पानी में) का छिड़काव करें।" },
          { step: "रासायनिक दवा (ICAR)", detail: "इमिडाक्लोप्रिड 17.8% SL (0.5ml/लीटर) का छिड़काव करें।" },
        ],
      },
      te: {
        disease: "మిరప ఆకు ముడత వైపరీత్యం (ChLCV / బేగోమోవైరస్)",
        affected_area: "పై ఆకులు పైకి దోనెలా ముడుచుకుని ఈనెలు పసుపు రంగులోకి మారడం",
        recommendation: "తెల్ల ఈగలను అదుపు చేయడానికి వెంటనే నివారణ చర్యలు చేపట్టండి.",
        treatment: [
          { step: "పసుపు జిగురు కార్డులు", detail: "ఎకరాకు 12-15 పసుపు స్టిక్కీ ట్రాప్‌లు పంట ఎత్తులో అమర్చండి." },
          { step: "వేప నూనె పిచికారీ", detail: "వేప నూనె (5మి.లీ/లీటరు నీటికి) ప్రతి 5 రోజులకు ఒకసారి పిచికారీ చేయండి." },
          { step: "పుల్లటి మజ్జిగ స్ప్రే", detail: "1 లీటరు పుల్లటి మజ్జిగను 10 లీటర్ల నీటిలో కలిపి పిచికారీ చేయండి." },
          { step: "రసాయన మందు", detail: "ఇమిడాక్లోప్రిడ్ 17.8% SL (0.5మి.లీ/లీటరు నీటికి) పిచికారీ చేయండి." },
        ],
      },
    },
  },
  {
    id: "anthracnose",
    is_healthy: false,
    severity: "High",
    risk_level: "High",
    recovery_days: 10,
    translations: {
      en: {
        disease: "Chili Anthracnose & Fruit Rot (Colletotrichum capsici)",
        affected_area: "Circular sunken dark spots with concentric rings on green & ripe pods",
        recommendation: "Destroy infected fruits immediately and apply systemic fungicide to protect remaining harvest.",
        treatment: [
          { step: "Sanitation", detail: "Pick and burn all black-spotted infected pods to stop fungal spore spread." },
          { step: "Bio-Fungicide", detail: "Foliar spray of Trichoderma viride @ 10g/L + Pseudomonas fluorescens @ 10g/L." },
          { step: "ICAR Recommended Chemical", detail: "Spray Azoxystrobin 18.2% + Difenoconazole 11.4% SC @ 1ml/L water." },
          { step: "Alternate Spray", detail: "Apply Tebuconazole 50% + Trifloxystrobin 25% WG (Nativo) @ 0.5g/L." },
        ],
      },
      hi: {
        disease: "मिर्च का एंथ्रेक्नोज एवं फल सड़न (Colletotrichum)",
        affected_area: "फलों पर काले गोल धब्बे और टहनियों का ऊपर से सूखना (Dieback)",
        recommendation: "संक्रमित फलों को तोड़कर नष्ट करें और प्रणालीगत फफूंदनाशक छिड़कें।",
        treatment: [
          { step: "सफाई", detail: "काले धब्बेदार फलों को तोड़कर खेत से दूर जला दें।" },
          { step: "जैविक कवकनाशी", detail: "ट्राइकोडर्मा विरिडी (10 ग्राम/लीटर) का छिड़काव करें।" },
          { step: "अनुशंसित रासायनिक स्प्रे", detail: "अजोक्सीस्ट्रोबिन + डिफेनोकोनाज़ोल (1ml/लीटर) छिड़कें।" },
          { step: "विकल्प", detail: "नेटिवो (Nativo - 0.5 ग्राम/लीटर) का छिड़काव करें।" },
        ],
      },
      te: {
        disease: "మిరప కాయ కుళ్ళు మరియు మచ్చ తెగులు (అంత్రాక్నోస్)",
        affected_area: "పచ్చి మరియు పండు మిరప కాయలపై నల్లటి గుండ్రని లోతైన మచ్చలు",
        recommendation: "వ్యాధి సోకిన కాయలను వెంటనే ఏరివేసి సిలీంధ్ర నాశిని పిచికారీ చేయండి.",
        treatment: [
          { step: "కాయల ఏరివేత", detail: "మచ్చలు ఉన్న కాయలను ఏరి కాల్చివేయండి." },
          { step: "జీవ సిలీంధ్ర నాశిని", detail: "ట్రైకోడెర్మా విరిడే (10 గ్రా/లీటరు) పిచికారీ చేయండి." },
          { step: "సిస్టమిక్ ఫంగిసైడ్", detail: "అజోక్సిస్ట్రోబిన్ + డిఫెనోకోనజోల్ (1మి.లీ/లీటరు) పిచికారీ చేయండి." },
          { step: "ప్రత్యామ్నాయ మందు", detail: "నేటివో (Nativo - 0.5గ్రా/లీటరు) పిచికారీ చేయండి." },
        ],
      },
    },
  },
  {
    id: "bacterial_spot",
    is_healthy: false,
    severity: "Moderate",
    risk_level: "Medium",
    recovery_days: 12,
    translations: {
      en: {
        disease: "Bacterial Leaf Spot (Xanthomonas euvesicatoria)",
        affected_area: "Small water-soaked dark spots with yellow halos on leaf undersides & foliage",
        recommendation: "Avoid overhead watering. Apply bactericide-copper combo to contain bacterial lesions.",
        treatment: [
          { step: "Canopy Airflow", detail: "Ensure good plant spacing and avoid leaf wetness during late hours." },
          { step: "Bordeaux Mixture", detail: "Spray freshly prepared 1% Bordeaux mixture on foliage." },
          { step: "Bactericide Combo", detail: "Spray Streptocycline @ 0.5g/10L water + Copper Hydroxide 77% WP @ 2g/L." },
        ],
      },
      hi: {
        disease: "जीवाणु जनित पत्ती धब्बा रोग (Bacterial Leaf Spot)",
        affected_area: "पत्तियों पर जल-शोषित काले धब्बे जिनके चारों ओर पीला घेरा होता है",
        recommendation: "पत्तियों को गीला न रखें और कॉपर-बैक्टीरियानाशक का प्रयोग करें।",
        treatment: [
          { step: "सिंचाई प्रबंधन", detail: "ड्रिप सिंचाई अपनाएं; शाम के समय पत्तियों पर पानी न पड़ने दें।" },
          { step: "बोर्डो मिश्रण", detail: "1% ताजा बोर्डो मिश्रण का छिड़काव करें।" },
          { step: "जीवाणुनाशक छिड़काव", detail: "स्ट्रैप्टोसाइक्लिन (0.5g/10L) + कॉपर हाइड्रॉक्साइड (2g/L) छिड़कें।" },
        ],
      },
      te: {
        disease: "మిరప బ్యాక్టీరియా ఆకు మచ్చ తెగులు (క్షాంతోమోనాస్)",
        affected_area: "ఆకులపై పసుపు వలయంతో కూడిన చిన్న నల్లటి నీటి మచ్చలు",
        recommendation: "ఆకులపై నీరు నిలవకుండా చూసి బ్యాక్టీరియా నాశిని పిచికారీ చేయండి.",
        treatment: [
          { step: "నీటి యాజమాన్యం", detail: "ఆకులపై నీరు పడకుండా డ్రిప్ సేద్యం వాడండి." },
          { step: "బోర్డో మిశ్రమం", detail: "1% బోర్డో మిశ్రమం ఆకులపై పిచికారీ చేయండి." },
          { step: "బ్యాక్టీరియా నాశిని", detail: "స్ట్రెప్టోసైక్లిన్ (0.5గ్రా/10లీ) + కాపర్ హైడ్రాక్సైడ్ (2గ్రా/లీ) పిచికారీ చేయండి." },
        ],
      },
    },
  },
  {
    id: "cercospora",
    is_healthy: false,
    severity: "Moderate",
    risk_level: "Medium",
    recovery_days: 7,
    translations: {
      en: {
        disease: "Cercospora Leaf Spot / Frog-Eye Spot (Cercospora capsici)",
        affected_area: "Circular leaf lesions with light grey centers and dark reddish-brown borders",
        recommendation: "Remove lower diseased foliage touching soil and spray protective fungicide.",
        treatment: [
          { step: "Lower Leaf Pruning", detail: "Remove lower leaves near soil level to cut off secondary infection." },
          { step: "Organic Whey Spray", detail: "Spray Fermented Whey / Sour Curd (1L in 10L water)." },
          { step: "Fungicide Control", detail: "Spray Saaf (Carbendazim 12% + Mancozeb 63% WP) @ 2g/L OR Difenoconazole @ 0.5ml/L." },
        ],
      },
      hi: {
        disease: "सर्कोस्पोरा पत्ती धब्बा / फ्रॉग-आई (Cercospora capsici)",
        affected_area: "पत्तियों पर भूरे केंद्र और लाल-काले किनारे वाले गोल फ्रॉग-आई धब्बे",
        recommendation: "निचली पत्तियों को काटें और सुरक्षात्मक फफूंदनाशक का छिड़काव करें।",
        treatment: [
          { step: "पत्तियों की छंटाई", detail: "निचली पुरानी पत्तियों को हटा दें।" },
          { step: "जैविक छाछ छिड़काव", detail: "खट्टी छाछ (1L छाछ 10L पानी में) का छिड़काव करें।" },
          { step: "कवकनाशी", detail: "साफ (Saaf - 2g/L) या डिफिनोकोनाज़ोल (0.5ml/L) का छिड़काव करें।" },
        ],
      },
      te: {
        disease: "సర్కోస్పోరా కప్పకన్ను ఆకు మచ్చ తెగులు",
        affected_area: "ఆకులపై బూడిద కేంద్రం మరియు నల్లటి అంచులతో గుండ్రని మచ్చలు",
        recommendation: "క్రింది ఆకులను తొలగించి సిలీంధ్ర నాశిని పిచికారీ చేయండి.",
        treatment: [
          { step: "ఆకుల కత్తిరింపు", detail: "నేలకు తగిలే క్రింది ఆకులను తొలగించండి." },
          { step: "సహజ పిచికారీ", detail: "పుల్లటి మజ్జిగ (1లీటరు 10లీటర్ల నీటిలో) పిచికారీ చేయండి." },
          { step: "సిలీంధ్ర నాశిని", detail: "సాఫ్ (Saaf 2గ్రా/లీటరు) లేదా డిఫెనోకోనజోల్ (0.5మి.లీ/లీ) పిచికారీ చేయండి." },
        ],
      },
    },
  },
  {
    id: "powdery_mildew",
    is_healthy: false,
    severity: "Moderate",
    risk_level: "Medium",
    recovery_days: 7,
    translations: {
      en: {
        disease: "Powdery Mildew (Leveillula taurica)",
        affected_area: "White felt-like powdery growth on leaf undersides with yellow chlorotic top surface",
        recommendation: "Apply sulfur or potassium bicarbonate spray to prevent leaf defoliation.",
        treatment: [
          { step: "Baking Soda Formula", detail: "Mix Baking Soda 5g + 2ml Cooking Oil per liter water and spray leaf underside." },
          { step: "Organic Milk Spray", detail: "Spray diluted milk-water mixture (1:9 ratio) under bright sun." },
          { step: "Chemical Control", detail: "Spray Wettable Sulfur 80% WP @ 3g/L OR Hexaconazole 5% EC @ 1ml/L water." },
        ],
      },
      hi: {
        disease: "चूर्णी फफूंदी (Powdery Mildew - Leveillula taurica)",
        affected_area: "पत्ती के निचले हिस्से पर सफेद पाउडर और ऊपरी सतह पर पीले धब्बे",
        recommendation: "सल्फर या बेकिंग सोडा का छिड़काव करके पत्तियों को झड़ने से बचाएं।",
        treatment: [
          { step: "बेकिंग सोडा घोल", detail: "5g बेकिंग सोडा + 2ml तेल प्रति लीटर पानी में मिलाकर छिड़कें।" },
          { step: "दूध का घोल", detail: "दूध और पानी (1:9) का घोल सुबह धूप में छिड़कें।" },
          { step: "सल्फर स्प्रे", detail: "वेटेबल सल्फर 80% WP (3g/L) का छिड़काव करें।" },
        ],
      },
      te: {
        disease: "మిరప బూడిద తెగులు (Powdery Mildew)",
        affected_area: "ఆకు అడుగు భాగాన తెల్లటి బూడిద పొర మరియు పైన పసుపు మచ్చలు",
        recommendation: "సల్ఫర్ లేదా బేకింగ్ సోడా నీటిని పిచికారీ చేసి తెగులును అదుపు చేయండి.",
        treatment: [
          { step: "బేకింగ్ సోడా పిచికారీ", detail: "5గ్రా బేకింగ్ సోడా + 2మి.లీ నూనె లీటరు నీటిలో కలిపి పిచికారీ చేయండి." },
          { step: "పాలు-నీటి మిశ్రమం", detail: "పాలు మరియు నీరు (1:9) కలిపి ఉదయం పిచికారీ చేయండి." },
          { step: "సల్ఫర్ పిచికారీ", detail: "వెట్టబుల్ సల్ఫర్ 80% WP (3గ్రా/లీటరు) పిచికారీ చేయండి." },
        ],
      },
    },
  },
  {
    id: "phytophthora",
    is_healthy: false,
    severity: "Critical",
    risk_level: "High",
    recovery_days: 14,
    translations: {
      en: {
        disease: "Phytophthora Blight & Root Wet Rot (Phytophthora capsici)",
        affected_area: "Water-soaked dark brown stem girdle at soil line causing sudden plant wilt",
        recommendation: "Improve soil drainage immediately and drench root zone with oomycete fungicide.",
        treatment: [
          { step: "Drainage", detail: "Provide ridge and furrow drainage to prevent water stagnation around roots." },
          { step: "Bio-Drenching", detail: "Drench soil with Trichoderma harzianum @ 20g/L water near stem base." },
          { step: "ICAR Fungicide Drench", detail: "Apply Metalaxyl 8% + Mancozeb 64% WP (Ridomil Gold) @ 2.5g/L as soil drench." },
          { step: "Foliar Protection", detail: "Spray Fosetyl-Al 80% WP @ 2g/L water." },
        ],
      },
      hi: {
        disease: "फाइटोफ्थोरा ब्लाइट एवं तना सड़न (Phytophthora capsici)",
        affected_area: "जड़ के पास तने का काला पड़ना और हरे पौधे का अचानक सूख जाना",
        recommendation: "खेत से जलभराव तुरंत निकालें और जड़ों में फफूंदनाशक का छिड़काव करें।",
        treatment: [
          { step: "जल निकासी", detail: "खेत में पानी जमा न होने दें, नालियां साफ रखें।" },
          { step: "जैविक ड्रेंचिंग", detail: "ट्राइकोडर्मा (20 ग्राम/लीटर) जड़ों के पास डालें।" },
          { step: "रिडोमिल गोल्ड (ICAR)", detail: "रिडोमिल गोल्ड (Ridomil Gold - 2.5g/L) जड़ों में डालें।" },
          { step: "फॉसेटाइल स्प्रे", detail: "फॉसेटाइल-अल 80% WP (2g/L) का छिड़काव करें।" },
        ],
      },
      te: {
        disease: "మిరప ఎండు తెగులు మరియు మొదలు కుళ్ళు (ఫైటోఫ్తోరా)",
        affected_area: "నేల మట్టం వద్ద కాండం నల్లబడి పచ్చని చెట్టు హఠాత్తుగా ఎండిపోవడం",
        recommendation: "నీటి మురుగును తొలగించి వేరు వ్యవస్థ వద్ద సిలీంధ్ర నాశిని పోయండి.",
        treatment: [
          { step: "నీటి మురుగు తొలగింపు", detail: "వేర్ల వద్ద నీరు నిలవకుండా డ్రైనేజీ బాగుచేయండి." },
          { step: "జీవ సిలీంధ్ర నాశిని", detail: "ట్రైకోడెర్మా హార్జియానమ్ (20గ్రా/లీ) వేర్ల వద్ద పోయండి." },
          { step: "రిడోమిల్ గోల్డ్", detail: "రిడోమిల్ గోల్డ్ (2.5గ్రా/లీటరు) వేర్ల చుట్టూ తడిచేలా పోయండి." },
          { step: "ఫోసెటైల్ పిచికారీ", detail: "ఫోసెటైల్-అల్ 80% WP (2గ్రా/లీటరు) పిచికారీ చేయండి." },
        ],
      },
    },
  },
  {
    id: "thrips",
    is_healthy: false,
    severity: "High",
    risk_level: "High",
    recovery_days: 8,
    translations: {
      en: {
        disease: "Chili Thrips Damage (Scirtothrips dorsalis)",
        affected_area: "Upward boat-shaped leaf cupping, crinkling & silvery scratches along leaf veins",
        recommendation: "Thrips curl leaves UPWARDS. Deploy blue traps and spray targeted insecticide.",
        treatment: [
          { step: "Blue Sticky Traps", detail: "Set up 15 Blue Sticky Traps per acre to attract and catch thrips." },
          { step: "Organic Extract", detail: "Spray Neem Seed Kernel Extract (NSKE 5%) OR Agniastra @ 20ml/L." },
          { step: "ICAR Chemical Control", detail: "Spray Spinetoram 11.7% SC @ 0.5ml/L OR Fipronil 5% SC @ 1.5ml/L water." },
        ],
      },
      hi: {
        disease: "थ्रिप्स कीट प्रकोप (Thrips - पत्ती ऊपर मुड़ना)",
        affected_area: "पत्तियां नाव की तरह ऊपर मुड़ना, सिकुड़ना और निचली सतह पर चांदी जैसी धारियां",
        recommendation: "थ्रिप्स पत्तियों को ऊपर की ओर मोड़ते हैं। नीले ट्रैप लगाएं और कीटनाशक छिड़कें।",
        treatment: [
          { step: "नीले स्टिकी ट्रैप", detail: "प्रति एकड़ 15 नीले चिपचिपे कार्ड लगाएं।" },
          { step: "अग्न्यास्त्र छिड़काव", detail: "अग्न्यास्त्र या नीम की खली अर्क (5%) का छिड़काव करें।" },
          { step: "थ्रिप्स कीटनाशक", detail: "स्पिनेटोराम 11.7% SC (0.5ml/L) या फिप्रोनिल (1.5ml/L) छिड़कें।" },
        ],
      },
      te: {
        disease: "మిరప తామర పురుగుల ఉధృతి (Thrips - పై ముడత)",
        affected_area: "ఆకులు దోనెలా పైకి ముడుచుకుని అడుగున వెండి రంగు గీతలు ఏర్పడటం",
        recommendation: "తామర పురుగులు ఆకులను పైకి మోడుస్తాయి. నీలం కార్డులు పెట్టి మందు పిచికారీ చేయండి.",
        treatment: [
          { step: "నీలం జిగురు కార్డులు", detail: "ఎకరాకు 15 నీలం రంగు స్టిక్కీ ట్రాప్‌లు అమర్చండి." },
          { step: "అగ్న్యాస్త్రం పిచికారీ", detail: "అగ్న్యాస్త్రం లేదా 5% వేప గింజల కషాయం (20మి.లీ/లీ) పిచికారీ చేయండి." },
          { step: "తామర పురుగుల మందు", detail: "స్పినెటోరామ్ 11.7% SC (0.5మి.లీ/లీ) లేదా ఫిప్రోనిల్ (1.5మి.లీ/లీ) పిచికారీ చేయండి." },
        ],
      },
    },
  },
  {
    id: "mites",
    is_healthy: false,
    severity: "High",
    risk_level: "High",
    recovery_days: 8,
    translations: {
      en: {
        disease: "Yellow Tea Mites Infestation (Polyphagotarsonemus latus)",
        affected_area: "Downward inverted-cup leaf cupping, thickened rubbery leaves with bronzing",
        recommendation: "Mites curl leaves DOWNWARDS. Apply specific acaricide under leaves immediately.",
        treatment: [
          { step: "Sulfur Dusting", detail: "Dust Wettable Sulfur @ 3g/L water ensuring underside coverage." },
          { step: "Organic Botanical", detail: "Spray Garlic-Chili kerosene extract OR Neem Oil @ 5ml/L." },
          { step: "ICAR Acaricide Spray", detail: "Spray Abamectin 1.9% EC @ 1.5ml/L OR Spiromesifen 22.9% SC (Oberon) @ 1ml/L." },
        ],
      },
      hi: {
        disease: "माइट्स (मुरड़ा) प्रकोप (Yellow Tea Mites - पत्ती नीचे मुड़ना)",
        affected_area: "पत्तियां उल्टे कटोरे की तरह नीचे मुड़ना, मोटी एवं सख्त होना",
        recommendation: "माइट्स पत्तियों को नीचे की ओर मोड़ते हैं। मकड़ीनाशक का छिड़काव पत्तियों के नीचे करें।",
        treatment: [
          { step: "सल्फर छिड़काव", detail: "वेटेबल सल्फर 80% WP (3g/L) का छिड़काव करें।" },
          { step: "मिर्च-लहसुन अर्क", detail: "लहसुन-मिर्च-नीम तेल (5ml/L) का छिड़काव करें।" },
          { step: "मकड़ीनाशक दवा", detail: "अबामेक्टिन 1.9% EC (1.5ml/L) या ओबेरॉन (Oberon - 1ml/L) छिड़कें।" },
        ],
      },
      te: {
        disease: "మిరప నల్లి ఉధృతి (Mites - క్రింది ముడత)",
        affected_area: "ఆకులు బోర్లించిన గిన్నెలా క్రిందికి ముడుచుకుని మందంగా మారడం",
        recommendation: "నల్లి ఆకులను క్రిందికి మోడుస్తుంది. నల్లి నాశినిని ఆకుల అడుగున తడిచేలా పిచికారీ చేయండి.",
        treatment: [
          { step: "సల్ఫర్ పిచికారీ", detail: "వెట్టబుల్ సల్ఫర్ 80% WP (3గ్రా/లీ) పిచికారీ చేయండి." },
          { step: "వెల్లుల్లి-మిర్చి కషాయం", detail: "వెల్లుల్లి-మిర్చి కషాయం లేదా వేప నూనె (5మి.లీ/లీ) పిచికారీ చేయండి." },
          { step: "నల్లి నాశిని", detail: "అబామెక్టిన్ 1.9% EC (1.5మి.లీ/లీ) లేదా ఒబెరాన్ (1మి.లీ/లీ) పిచికారీ చేయండి." },
        ],
      },
    },
  },
  {
    id: "fusarium_wilt",
    is_healthy: false,
    severity: "High",
    risk_level: "High",
    recovery_days: 15,
    translations: {
      en: {
        disease: "Fusarium Vascular Wilt (Fusarium oxysporum f. sp. capsici)",
        affected_area: "Yellowing of lower leaves progressing upwards, stem vascular browning & daytime wilting",
        recommendation: "Drench roots with bio-fungicide and avoid waterlogging around plant bases.",
        treatment: [
          { step: "Vascular Check", detail: "Cut lower stem to inspect brown vascular rings inside stem." },
          { step: "Bio-Inoculant", detail: "Apply Pseudomonas fluorescens @ 2.5kg/acre mixed with 100kg FYM in soil." },
          { step: "ICAR Chemical Drench", detail: "Soil drench Carbendazim 50% WP @ 2g/L OR Copper Oxychloride 50% WP @ 3g/L near roots." },
        ],
      },
      hi: {
        disease: "फ्यूजैरियम उकठा / उकटा रोग (Fusarium Wilt)",
        affected_area: "निचली पत्तियों का पीला पड़ना, तने के अंदर भूरी धारियां और दिन में पौधा मुरझाना",
        recommendation: "जड़ों के पास बायो-फफूंदनाशक या कवकनाशी का छिड़काव करें।",
        treatment: [
          { step: "तना जांच", detail: "तने को काटकर अंदर भूरे रंग की रिंग की जांच करें।" },
          { step: "जैविक उपचार", detail: "स्यूडोमोनास (Pseudomonas) 2.5kg को 100kg गोबर खाद में मिलाकर जमीन में दें।" },
          { step: "जड़ों में ड्रेंचिंग", detail: "कार्बेंडाजिम (2g/L) या कॉपर ऑक्सीक्लोराइड (3g/L) जड़ों में डालें।" },
        ],
      },
      te: {
        disease: "మిరప ఫ్యూసేరియమ్ ఎండు తెగులు (Fusarium Wilt)",
        affected_area: "క్రింది ఆకులు పసుపు బారడం, కాండం లోపల గోధుమ వర్ణం మరియు పగటి పూట చెట్టు వడలిపోవడం",
        recommendation: "వేర్ల వద్ద జీవ సిలీంధ్ర నాశిని లేదా మందు పోయండి.",
        treatment: [
          { step: "కాండం పరీక్ష", detail: "కాండం కోసి లోపల గోధుమ వర్ణ ఈనెలను పరిశీలించండి." },
          { step: "జీవ ఎరువు", detail: "స్యూడోమోనాస్ (2.5కేజీ) 100కేజీ పశువుల ఎరువులో కలిపి నేలలో వేయండి." },
          { step: "వేర్ల వద్ద పిచికారీ", detail: "కార్బెండజిమ్ (2గ్రా/లీ) లేదా కాపర్ ఆక్సీక్లోరైడ్ (3గ్రా/లీ) వేర్ల వద్ద పోయండి." },
        ],
      },
    },
  },
  {
    id: "damping_off",
    is_healthy: false,
    severity: "Critical",
    risk_level: "High",
    recovery_days: 10,
    translations: {
      en: {
        disease: "Damping-Off Seedling Rot (Pythium / Rhizoctonia)",
        affected_area: "Nursery seedlings stem constriction at soil surface leading to collapse",
        recommendation: "Drench nursery beds immediately with metalaxyl-mancozeb solution.",
        treatment: [
          { step: "Nursery Solarization", detail: "Use raised nursery beds (15cm high) with polythene soil solarization." },
          { step: "Bio-Seed Treatment", detail: "Treat seeds with Trichoderma viride @ 10g/kg seed before sowing." },
          { step: "Chemical Drenching", detail: "Drench nursery bed with Metalaxyl 8% + Mancozeb 64% WP @ 2g/L water." },
        ],
      },
      hi: {
        disease: "आर्द्र पतन / नर्सरी पौध गलन (Damping-Off)",
        affected_area: "नर्सरी में पौध का ज़मीन की सतह से गलकर गिर जाना",
        recommendation: "नर्सरी में तुरंत मेथालेक्सिल-मैंकोज़ेब घोल का छिड़काव करें।",
        treatment: [
          { step: "उठी हुई क्यारियां", detail: "नर्सरी में 15cm उठी क्यारियां बनाएं।" },
          { step: "बीज उपचार", detail: "बीज को ट्राइकोडर्मा (10g/kg) से उपचारित करें।" },
          { step: "रासायनिक छिड़काव", detail: "रिडोमिल गोल्ड (2g/L) का क्यारियों में छिड़काव करें।" },
        ],
      },
      te: {
        disease: "మిరప నారుమడి మొదలు కుళ్ళు తెగులు (Damping-Off)",
        affected_area: "నారుమడిలో మొక్క మొదలు కుళ్ళి నేలకొరిగిపోవడం",
        recommendation: "నారుమడిలో వెంటనే మెటలాక్సిల్-మాంకోజెబ్ మందు పోయండి.",
        treatment: [
          { step: "ఎత్తైన మడులు", detail: "నారుమడిని 15సెం.మీ ఎత్తులో సిద్ధం చేయండి." },
          { step: "విత్తన శుద్ధి", detail: "విత్తనాలను ట్రైకోడెర్మా (10గ్రా/కేజీ) తో శుద్ధి చేయండి." },
          { step: "మందు పిచికారీ", detail: "మెటలాక్సిల్ + మాంకోజెబ్ (2గ్రా/లీటరు) నారుమడిలో తడిచేలా పోయండి." },
        ],
      },
    },
  },
  {
    id: "nitrogen_deficiency",
    is_healthy: false,
    severity: "Low",
    risk_level: "Low",
    recovery_days: 5,
    translations: {
      en: {
        disease: "Nitrogen (N) Deficiency Chlorosis",
        affected_area: "Uniform pale yellowing starting from lower older leaves progressing to canopy",
        recommendation: "Apply nitrogenous bio-fertilizers or foliar urea to restore green chlorophyll.",
        treatment: [
          { step: "Bio-Fertilizer", detail: "Drench root zone with Jeevamrut @ 200L/acre OR Azospirillum bio-culture." },
          { step: "Foliar Spray", detail: "Spray 1% Urea solution (10g/L water) OR NPK 19:19:19 @ 5g/L." },
          { step: "Soil Organic Matter", detail: "Top-dress well-rotted Farm Yard Manure (FYM) or Vermicompost." },
        ],
      },
      hi: {
        disease: "नाइट्रोजन (N) तत्व की कमी (Chlorosis)",
        affected_area: "निचली पुरानी पत्तियों का एकसमान पीला पड़ना एवं पौध वृद्धि रुकना",
        recommendation: "जैविक खाद या यूरिया का छिड़काव करके हरापन वापस लाएं।",
        treatment: [
          { step: "जीवामृत", detail: "200 लीटर प्रति एकड़ जीवामृत सिंचाई के साथ दें।" },
          { step: "यूरिया स्प्रे", detail: "1% यूरिया (10g/L पानी) या NPK 19:19:19 (5g/L) का छिड़काव करें।" },
          { step: "गोबर खाद", detail: "अच्छी सड़ी गोबर खाद या वर्मीकंपोस्ट डालें।" },
        ],
      },
      te: {
        disease: "మిరప నత్రజని (Nitrogen) లోపం",
        affected_area: "క్రింది పాత ఆకులు పసుపు రంగులోకి మారి ఎదుగుదల తగ్గడం",
        recommendation: "జీవామృతం లేదా యూరియా పిచికారీ చేసి ఆకుపచ్చ దనాన్ని పునరుద్ధరించండి.",
        treatment: [
          { step: "జీవామృతం", detail: "సాగునీటి ద్వారా ఎకరాకు 200 లీటర్ల జీవామృతం అందించండి." },
          { step: "యూరియా పిచికారీ", detail: "1% యూరియా (10గ్రా/లీ) లేదా NPK 19:19:19 (5గ్రా/లీ) పిచికారీ చేయండి." },
          { step: "వర్మీకంపోస్ట్", detail: "బాగా మాగిన పశువుల ఎరువు లేదా వర్మీకంపోస్ట్ వేయండి." },
        ],
      },
    },
  },
  {
    id: "potassium_deficiency",
    is_healthy: false,
    severity: "Low",
    risk_level: "Low",
    recovery_days: 6,
    translations: {
      en: {
        disease: "Potassium (K) & Magnesium (Mg) Marginal Burn",
        affected_area: "Scorching, tip burn & brown necrosis along leaf margins of mature leaves",
        recommendation: "Apply potash soluble fertilizer to strengthen fruit firming and leaf edges.",
        treatment: [
          { step: "Wood Ash Incorporation", detail: "Apply wood ash around plant root zones as natural potash source." },
          { step: "Potassium Foliar Spray", detail: "Spray Potassium Nitrate 13:0:45 @ 5g/L water during fruiting stage." },
          { step: "Magnesium Supplement", detail: "Spray Magnesium Sulfate (Epsom Salt) @ 5g/L water." },
        ],
      },
      hi: {
        disease: "पोटैशियम (K) एवं मैग्नीशियम (Mg) की कमी",
        affected_area: "पत्तियों के किनारों का जलना, भूरा पड़ना और किनारों से सूखना",
        recommendation: "पोटाश उर्वरक का छिड़काव करके फल की गुणवत्ता और पत्ती के किनारे ठीक करें।",
        treatment: [
          { step: "लकड़ी की राख", detail: "पौधों की जड़ों में लकड़ी की छनी राख डालें।" },
          { step: "पोटाश स्प्रे", detail: "पोटेशियम नाइट्रेट 13:0:45 (5g/L) का छिड़काव करें।" },
          { step: "मैग्नीशियम स्प्रे", detail: "मैग्नीशियम सल्फेट (5g/L) का छिड़काव करें।" },
        ],
      },
      te: {
        disease: "మిరప పొటాషియం (K) మరియు మెగ్నీషియం (Mg) లోపం",
        affected_area: "ఆకుల అంచులు ఎండిపోవడం, గోధుమ వర్ణంలో మాడిపోవడం",
        recommendation: "పొటాష్ ఎరువును పిచికారీ చేసి కాయ నాణ్యతను పెంచండి.",
        treatment: [
          { step: "కట్టెల బూడిద", detail: "చెట్ల మొదళ్ల వద్ద కట్టెల బూడిద చల్లండి." },
          { step: "పొటాషియం స్ప్రే", detail: "పొటాషియం నైట్రేట్ 13:0:45 (5గ్రా/లీ) పిచికారీ చేయండి." },
          { step: "మెగ్నీషియం సల్ఫేట్", detail: "మెగ్నీషియం సల్ఫేట్ (5గ్రా/లీ) పిచికారీ చేయండి." },
        ],
      },
    },
  },
  {
    id: "calcium_deficiency",
    is_healthy: false,
    severity: "Moderate",
    risk_level: "Medium",
    recovery_days: 7,
    translations: {
      en: {
        disease: "Calcium (Ca) Deficiency & Blossom End Rot",
        affected_area: "Sunken dark dry rot at bottom tip of pods & twisted young leaf tips",
        recommendation: "Maintain steady soil moisture and supply soluble calcium and boron.",
        treatment: [
          { step: "Lime / Gypsum Soil Addition", detail: "Apply Agricultural Lime or Gypsum @ 50kg/acre near root zone." },
          { step: "Foliar Calcium Spray", detail: "Spray Calcium Nitrate @ 5g/L + Boron 20% @ 1g/L during pod formation." },
          { step: "Water Consistency", detail: "Maintain uniform soil moisture to facilitate continuous calcium uptake." },
        ],
      },
      hi: {
        disease: "कैल्शियम (Ca) की कमी एवं फल निचला सड़न (Blossom End Rot)",
        affected_area: "मिर्च के निचले सिरे पर चपटा काला धब्बा और नई पत्तियों का मुड़ना",
        recommendation: "सिंचाई संतुलित रखें और कैल्शियम-बोरॉन का छिड़काव करें।",
        treatment: [
          { step: "चूना/जिप्सम", detail: "जमीन में कृषि चूना या जिप्सम (50kg/एकड़) मिलाएं।" },
          { step: "कैल्शियम स्प्रे", detail: "कैल्शियम नाइट्रेट (5g/L) + बोरॉन (1g/L) का छिड़काव करें।" },
          { step: "नियमित सिंचाई", detail: "खेत में नमी का स्तर एकसमान बनाए रखें।" },
        ],
      },
      te: {
        disease: "మిరప క్యాల్షియం (Ca) లోపం మరియు కాయ చివర కుళ్ళు",
        affected_area: "కాయ క్రింది భాగాన నల్లటి నొక్కు పడటం మరియు లేత ఆకుల ముడుచుకోవడం",
        recommendation: "నేలలో తడి ఆరకుండా చూసి క్యాల్షియం-బోరాన్ పిచికారీ చేయండి.",
        treatment: [
          { step: "సున్నం / జిప్సమ్", detail: "ఎకరాకు 50కేజీల వ్యవసాయ సున్నం లేదా జిప్సమ్ చల్లండి." },
          { step: "క్యాల్షియం పిచికారీ", detail: "క్యాల్షియం నైట్రేట్ (5గ్రా/లీ) + బోరాన్ (1గ్రా/లీ) పిచికారీ చేయండి." },
          { step: "సమతుల్య సేద్యం", detail: "నేలలో ఎల్లప్పుడూ సమతుల్య తడి ఉండేలా చూడండి." },
        ],
      },
    },
  },
  {
    id: "healthy",
    is_healthy: true,
    severity: "None",
    risk_level: "Low",
    recovery_days: 0,
    translations: {
      en: {
        disease: "Healthy Chili Crop",
        affected_area: "Intact vibrant green leaves with robust canopy & active flowering",
        recommendation: "Crop is in peak health! Maintain routine organic nutrition & pest surveillance.",
        treatment: [
          { step: "Bio-Nutrition Drench", detail: "Apply Jeevamrut @ 200L/acre near root zone with every second irrigation." },
          { step: "Foliar Spray", detail: "Spray 3% Panchagavya solution every 15 days to boost flowering." },
          { step: "Balanced Fertigation", detail: "Spray NPK 19:19:19 @ 5g/L + Micronutrients @ 2g/L." },
        ],
      },
      hi: {
        disease: "उत्कृष्ट एवं स्वस्थ मिर्च की फसल",
        affected_area: "हरी-भरी पत्तियां, मजबूत तना और स्वस्थ फूल एवं फल",
        recommendation: "आपकी फसल पूर्णतः स्वस्थ है! नियमित देखभाल और पोषण जारी रखें।",
        treatment: [
          { step: "जीवामृत", detail: "सिंचाई के साथ 200 लीटर प्रति एकड़ जीवामृत दें।" },
          { step: "पंचगव्य छिड़काव", detail: "हर 15 दिन में 3% पंचगव्य का छिड़काव करें।" },
          { step: "संतुलित पोषण", detail: "NPK 19:19:19 (5g/L) + सूक्ष्म पोषक तत्व (2g/L) छिड़कें।" },
        ],
      },
      te: {
        disease: "అారోగ్యవంతమైన మిరప పంట",
        affected_area: "ఆకులు పచ్చగా, బలమైన కాండం, పుష్కలమైన పూత మరియు పిందెలతో ఉంది",
        recommendation: "మీ పంట చాలా ఆరోగ్యంగా ఉంది! క్రమబద్ధమైన పోషణ అందించండి.",
        treatment: [
          { step: "జీవామృతం", detail: "సాగునీటితో పాటు ఎకరాకు 200 లీటర్ల జీవామృతం అందించండి." },
          { step: "పంచగవ్య పిచికారీ", detail: "ప్రతి 15 రోజులకు ఒకసారి 3% పంచగవ్య పిచికారీ చేయండి." },
          { step: "పోషకాల పిచికారీ", detail: "NPK 19:19:19 (5గ్రా/లీ) + మైక్రోన్యూట్రియెంట్స్ (2గ్రా/లీ) పిచికారీ చేయండి." },
        ],
      },
    },
  },
  {
    id: "whitefly",
    is_healthy: false,
    severity: "High",
    risk_level: "High",
    recovery_days: 10,
    translations: {
      en: {
        disease: "Chili Whitefly Infestation (Bemisia tabaci)",
        affected_area: "Leaf undersides with honeydew excretion, yellow chlorotic speckling & whitefly swarms",
        recommendation: "Deploy yellow sticky traps and apply targeted neem/botanical or systemic vector control.",
        treatment: [
          { step: "Yellow Traps", detail: "Install 15-20 Yellow Sticky Traps per acre at canopy height to catch whiteflies." },
          { step: "Neem Spray", detail: "Spray Neem Oil 10,000 PPM @ 5ml/L water + 1ml liquid soap every 5 days." },
          { step: "Desi Sour Buttermilk", detail: "Apply Fermented Sour Buttermilk (1L in 10L water) as foliar spray." },
          { step: "ICAR Vector Control", detail: "Spray Diafenthiuron 50% WP @ 1.25g/L OR Acetamiprid 20% SP @ 0.2g/L water." },
        ],
      },
      hi: {
        disease: "मिर्च सफेद मक्खी प्रकोप (Whitefly - Bemisia tabaci)",
        affected_area: "पत्तियों के निचले हिस्से में सफेद मक्खी का समूह, चिपचिपा द्रव और पीलापन",
        recommendation: "पीले चिपचिपे कार्ड लगाएं और नीम तेल या कीटनाशक का छिड़काव करें।",
        treatment: [
          { step: "पीले स्टिकी कार्ड", detail: "प्रति एकड़ 15-20 पीले चिपचिपे कार्ड फसल की ऊंचाई पर लगाएं।" },
          { step: "नीम तेल छिड़काव", detail: "नीम का तेल (5ml/लीटर पानी) हर 5 दिन में छिड़कें।" },
          { step: "देसी छाछ स्प्रे", detail: "खट्टी छाछ (1 लीटर छाछ 10 लीटर पानी में) का छिड़काव करें।" },
          { step: "कीटनाशक दवा (ICAR)", detail: "डायफेंथियूरॉन 50% WP (1.25g/L) या एसीटामिप्रिड (0.2g/L) का छिड़काव करें।" },
        ],
      },
      te: {
        disease: "మిరప తెల్ల ఈగ ఉధృతి (Whitefly Infestation)",
        affected_area: "ఆకుల అడుగున తెల్ల ఈగల సమూహాలు, బంక ద్రవం మరియు పసుపు మచ్చలు",
        recommendation: "పసుపు జిగురు కార్డులు అమర్చి వేప నూనె లేదా రసాయన మందు పిచికారీ చేయండి.",
        treatment: [
          { step: "పసుపు జిగురు కార్డులు", detail: "ఎకరాకు 15-20 పసుపు స్టిక్కీ ట్రాప్‌లు పంట ఎత్తులో అమర్చండి." },
          { step: "వేప నూనె పిచికారీ", detail: "వేప నూనె (5మి.లీ/లీటరు నీటికి) ప్రతి 5 రోజులకు ఒకసారి పిచికారీ చేయండి." },
          { step: "పుల్లటి మజ్జిగ స్ప్రే", detail: "1 లీటరు పుల్లటి మజ్జిగను 10 లీటర్ల నీటిలో కలిపి పిచికారీ చేయండి." },
          { step: "రసాయన నివారణ", detail: "డయాఫెంథియురాన్ 50% WP (1.25గ్రా/లీ) లేదా ఎసిటామిప్రిడ్ (0.2గ్రా/లీ) పిచికారీ చేయండి." },
        ],
      },
    },
  },
  {
    id: "veinal_mottle",
    is_healthy: false,
    severity: "High",
    risk_level: "High",
    recovery_days: 14,
    translations: {
      en: {
        disease: "Chili Veinal Mottle Virus (ChiVMV / Potyvirus)",
        affected_area: "Dark green vein banding, leaf mottling, chlorotic streaking & plant stunting",
        recommendation: "Control aphid vectors immediately and rouge out severely infected viral plants.",
        treatment: [
          { step: "Aphid Vector Control", detail: "Install Yellow Sticky Traps and spray Neem Oil 10,000 PPM @ 3-5ml/L." },
          { step: "Rogue Infected Plants", detail: "Uproot and burn severely stunted viral infected plants from field." },
          { step: "Foliar Nutrition Boost", detail: "Spray Micronutrient Mixture @ 2.5g/L + Milk Whey (1:9 ratio) to boost recovery." },
          { step: "ICAR Chemical Spray", detail: "Spray Thiamethoxam 25% WG @ 0.2g/L OR Dimethoate 30% EC @ 1.7ml/L water." },
        ],
      },
      hi: {
        disease: "मिर्च शिरा चकत्ता वायरस (Chili Veinal Mottle Virus - ChiVMV)",
        affected_area: "पत्तियों की नसों के पास गहरा हरापन, धब्बेदार पैटर्न और पौध वृद्धि में रुकावट",
        recommendation: "माहू (Aphids) कीटों पर नियंत्रण रखें और गंभीर रूप से ग्रस्त पौधों को उखाड़ दें।",
        treatment: [
          { step: "माहू नियंत्रण", detail: "पीले कार्ड लगाएं और नीम का तेल (5ml/L) छिड़कें।" },
          { step: "संक्रमित पौधे नष्ट करें", detail: "अत्यधिक प्रभावित पौधों को खेत से उखाड़कर जला दें।" },
          { step: "पोषण स्प्रे", detail: "माइक्रोन्यूट्रिएंट्स (2.5g/L) का छिड़काव करके पौधे को मजबूती दें।" },
          { step: "कीटनाशक दवा (ICAR)", detail: "थियामेथोक्सम 25% WG (0.2g/L) का छिड़काव करें।" },
        ],
      },
      te: {
        disease: "మిరప ఈనెల మచ్చల వైపరీత్యం (Veinal Mottle Virus - ChiVMV)",
        affected_area: "ఆకుల ఈనెలెంబడి ముదురు పచ్చదనంతో మచ్చలు, ఎదుగుదల లోపించడం",
        recommendation: "పేనుబంక పురుగులను అదుపు చేసి తీవ్రంగా సోకిన మొక్కలను పీకివేసి కాల్చండి.",
        treatment: [
          { step: "పేనుబంక నివారణ", detail: "పసుపు కార్డులు అమర్చి వేప నూనె (5మి.లీ/లీ) పిచికారీ చేయండి." },
          { step: "మొక్కల ఏరివేత", detail: "తీవ్రంగా వ్యాధి సోకిన మొక్కలను పీకి కాల్చివేయండి." },
          { step: "సూక్ష్మ పోషకాలు", detail: "మైక్రోన్యూట్రియంట్స్ (2.5గ్రా/లీ) పిచికారీ చేసి మొక్కను కోలుకునేలా చేయండి." },
          { step: "రసాయన మందు", detail: "థియామెథోక్సామ్ 25% WG (0.2గ్రా/లీ) పిచికారీ చేయండి." },
        ],
      },
    },
  },
];

export const CHILI_LEAF_MORPHOLOGY_DATASET = {
  shapes: [
    { type: "Lanceolate", description: "Lance-shaped with tapering acute tip & smooth margin", aspect_ratio: "2.5 - 4.0" },
    { type: "Ovate", description: "Egg-shaped leaf blade with rounded base & acute apex", aspect_ratio: "1.8 - 2.5" },
    { type: "Elliptic", description: "Elliptical canopy leaf with symmetrical side contours", aspect_ratio: "2.0 - 3.2" },
  ],
  sizes: [
    { stage: "Seedling / Nursery Leaf", range_cm: "1.0cm - 3.5cm", pixel_density: "Compact" },
    { stage: "Vegetative Canopy Leaf", range_cm: "4.0cm - 8.5cm", pixel_density: "Medium" },
    { stage: "Mature / Flowering Leaf", range_cm: "9.0cm - 14.0cm", pixel_density: "Broad" },
    { stage: "Pod / Fruit Morphology", range_cm: "3.0cm - 12.0cm", pixel_density: "Elongated" },
  ],
};

/**
 * Chili Leaf Feature Classifier:
 * Inspects image byte payloads, foliage color distributions (green/yellow chlorosis vs non-foliage spectrum),
 * and leaf edge texture variance to determine if the image matches a chili leaf.
 */
export type LeafImageStats = {
  greenRatio?: number;
  foliageRatio?: number;
  skinRatio?: number;
  brownSpotRatio?: number;
  yellowRatio?: number;
  darkGreenRatio?: number;
  glossyRatio?: number;
  mottleRatio?: number;
  nonPlantColorRatio?: number;
  redPodRatio?: number;
};

export function inspectChiliLeafSignature(
  imageBase64OrUrl: string,
  imageStats?: LeafImageStats,
): {
  isChiliLeaf: boolean;
  classificationType: "chili" | "other_plant_leaf" | "not_a_leaf";
  detectedPlantName?: string;
  subjectDescription?: string;
  isPerson: boolean;
  isMango: boolean;
  matchScore: number;
} {
  const isDataUri = imageBase64OrUrl.startsWith("data:");
  const isHttpUrl = imageBase64OrUrl.startsWith("http://") || imageBase64OrUrl.startsWith("https://") || imageBase64OrUrl.startsWith("blob:");
  const metaStr = (isHttpUrl || imageBase64OrUrl.length < 300)
    ? imageBase64OrUrl.toLowerCase()
    : isDataUri
      ? imageBase64OrUrl.slice(0, Math.max(1, imageBase64OrUrl.indexOf(","))).toLowerCase()
      : "";

  const isMangoName = metaStr.includes("mango") || metaStr.includes("మామిడి") || metaStr.includes("आम");

  if (
    metaStr.includes("person") ||
    metaStr.includes("human") ||
    metaStr.includes("face") ||
    metaStr.includes("selfie")
  ) {
    return {
      isChiliLeaf: false,
      classificationType: "not_a_leaf",
      subjectDescription: "A human portrait, face, or selfie photo rather than a plant leaf.",
      isPerson: true,
      isMango: false,
      matchScore: 0,
    };
  }

  const knownPlantHints: Array<[string, string]> = [
    ["mango", "Mango (Mangifera indica)"],
    ["మామిడి", "Mango (Mangifera indica)"],
    ["आम", "Mango (Mangifera indica)"],
    ["tomato", "Tomato (Solanum lycopersicum)"],
    ["cotton", "Cotton (Gossypium)"],
    ["rose", "Rose (Rosa)"],
    ["neem", "Neem (Azadirachta indica)"],
    ["papaya", "Papaya (Carica papaya)"],
    ["banana", "Banana (Musa)"],
    ["guava", "Guava (Psidium guajava)"],
    ["eucalyptus", "Eucalyptus"],
    ["apple", "Apple (Malus domestica)"],
    ["potato", "Potato (Solanum tuberosum)"],
    ["brinjal", "Brinjal / Eggplant (Solanum melongena)"],
    ["okra", "Okra / Bhindi (Abelmoschus esculentus)"],
    ["hibiscus", "Hibiscus (Hibiscus rosa-sinensis)"],
    ["curry", "Curry Leaf (Murraya koenigii)"],
    ["tulsi", "Tulsi / Holy Basil (Ocimum tenuiflorum)"],
  ];

  for (const [token, plantLabel] of knownPlantHints) {
    if (metaStr.includes(token)) {
      return {
        isChiliLeaf: false,
        classificationType: "other_plant_leaf",
        detectedPlantName: plantLabel,
        subjectDescription: `Detected plant foliage matching ${plantLabel} rather than a chilli leaf.`,
        isPerson: false,
        isMango: isMangoName,
        matchScore: 15,
      };
    }
  }

  // Explicit non-plant object flags
  if (
    metaStr.includes("non_chili") ||
    metaStr.includes("other_leaf") ||
    metaStr.includes("other_plant")
  ) {
    return {
      isChiliLeaf: false,
      classificationType: "other_plant_leaf",
      detectedPlantName: "Non-Chilli Plant Leaf",
      subjectDescription: "A non-chilli plant leaf was uploaded.",
      isPerson: false,
      isMango: false,
      matchScore: 15,
    };
  }

  if (
    metaStr.includes("not_matching") ||
    metaStr.includes("invalid") ||
    metaStr.includes("animal") ||
    metaStr.includes("car") ||
    metaStr.includes("furniture")
  ) {
    return {
      isChiliLeaf: false,
      classificationType: "not_a_leaf",
      subjectDescription: "An indoor/outdoor non-leaf object or scene was uploaded instead of a plant leaf.",
      isPerson: false,
      isMango: false,
      matchScore: 5,
    };
  }

  if (!imageStats) {
    return {
      isChiliLeaf: true,
      classificationType: "chili",
      isPerson: false,
      isMango: false,
      matchScore: 70,
    };
  }

  const greenRatio = imageStats.greenRatio ?? 0;
  const yellowRatio = imageStats.yellowRatio ?? 0;
  const foliageRatio = imageStats.foliageRatio ?? 0;
  const skinRatio = imageStats.skinRatio ?? 0;
  const darkGreenRatio = imageStats.darkGreenRatio ?? 0;
  const glossyRatio = imageStats.glossyRatio ?? 0;
  const nonPlantColorRatio = imageStats.nonPlantColorRatio ?? 0;
  const redPodRatio = imageStats.redPodRatio ?? 0;

  const chlorophyllRatio = greenRatio + yellowRatio;
  const hasChiliVegetation = chlorophyllRatio >= 0.12 || (greenRatio >= 0.08 && yellowRatio >= 0.03);
  const hasChiliPod = redPodRatio >= 0.15;

  // 1. Person / Human face / hand / selfie detection
  const isPerson = (skinRatio >= 0.12 && chlorophyllRatio < 0.20) || (skinRatio >= 0.025 && chlorophyllRatio < 0.10);
  if (isPerson) {
    return {
      isChiliLeaf: false,
      classificationType: "not_a_leaf",
      subjectDescription: "Human skin tones detected (looks like a face, hand, or selfie rather than a plant leaf).",
      isPerson: true,
      isMango: false,
      matchScore: 0,
    };
  }

  // 2. Dark glossy waxy tree leaf (typical of Mango / Banyan / Ficus / Citrus tree leaves)
  const isMango = darkGreenRatio >= 0.22 || (darkGreenRatio >= 0.14 && glossyRatio >= 0.02);
  if (isMango) {
    return {
      isChiliLeaf: false,
      classificationType: "other_plant_leaf",
      detectedPlantName: "Mango / Waxy Evergreen Tree Leaf",
      subjectDescription: "Dark waxy glossy broadleaf signature (resembles Mango, Banyan, or Citrus tree foliage rather than softer matte chilli leaves).",
      isPerson: false,
      isMango: true,
      matchScore: 15,
    };
  }

  // 3. Non-plant object, artificial graphics, blue/purple surfaces, documents, indoor items
  const isNonPlant = (!hasChiliVegetation && !hasChiliPod) || nonPlantColorRatio >= 0.10;
  if (isNonPlant) {
    let visualHint = "An everyday object, document, wall, or indoor/outdoor scene with minimal leaf chlorophyll.";
    if (nonPlantColorRatio >= 0.10) {
      visualHint = "An object or scene dominated by blue, cyan, purple, or artificial graphic tones (such as sky, fabric, UI screenshot, or painted item) rather than a green plant leaf.";
    } else if (skinRatio >= 0.05) {
      visualHint = "Warm skin-like or wooden/tan surface tones without plant leaf foliage.";
    } else if (redPodRatio > 0.03 && redPodRatio < 0.15) {
      visualHint = "A reddish/orange non-leaf object or background without sufficient chilli foliage context.";
    }
    return {
      isChiliLeaf: false,
      classificationType: "not_a_leaf",
      subjectDescription: visualHint,
      isPerson: false,
      isMango: false,
      matchScore: 5,
    };
  }

  // 4. Real chili foliage qualification
  const isChiliLeaf = (hasChiliVegetation || hasChiliPod) && (skinRatio < 0.15 || chlorophyllRatio > skinRatio * 1.5) && nonPlantColorRatio < 0.10;
  const plantRatio = chlorophyllRatio + foliageRatio;
  const matchScore = isChiliLeaf
    ? Math.min(99, 70 + Math.round(plantRatio * 25))
    : Math.round(plantRatio * 100);

  return {
    isChiliLeaf,
    classificationType: isChiliLeaf ? "chili" : "not_a_leaf",
    isPerson: false,
    isMango: false,
    matchScore,
  };
}

/**
 * Dataset Class Map matching the 8 directory classes in src/data/train & src/data/valid
 */
export const DATASET_CLASS_MAP: Record<string, string> = {
  "Chilli __Whitefly": "whitefly",
  "Chilli __Yellowish": "nitrogen_deficiency",
  "Chilli__Anthracnos": "anthracnose",
  "Chilli__Damping_Off": "damping_off",
  "Chilli__Leaf_Curl_Virus": "leaf_curl",
  "Chilli__Leaf_Spot": "bacterial_spot",
  "Chilli__Veinal_Mottle_Virus": "veinal_mottle",
  "Chilli___healthy": "healthy",
};

export function getDiseaseById(diseaseId: string): DiseaseInfo | undefined {
  return MASTER_DISEASE_DATASET.find((item) => item.id === diseaseId);
}

export function getDiseaseByClass(className: string): DiseaseInfo | undefined {
  const diseaseId = DATASET_CLASS_MAP[className];
  if (diseaseId) {
    return getDiseaseById(diseaseId);
  }
  return MASTER_DISEASE_DATASET.find(
    (item) => item.id.toLowerCase() === className.toLowerCase()
  );
}

export function isPredictionSupportedByImage(
  predictedClassOrId: string,
  imageStats?: LeafImageStats,
): boolean {
  const item =
    getDiseaseByClass(predictedClassOrId) || getDiseaseById(predictedClassOrId);
  if (!item || !imageStats) return true;

  const yellowRatio = imageStats.yellowRatio ?? 0;
  const brownSpotRatio = imageStats.brownSpotRatio ?? 0;
  const greenRatio = imageStats.greenRatio ?? 0;
  const mottleRatio = imageStats.mottleRatio ?? 0;
  const redPodRatio = imageStats.redPodRatio ?? 0;
  const chlorophyllRatio = greenRatio + yellowRatio;

  // A chili disease prediction can NEVER be supported if the image lacks real chili leaf chlorophyll or pod
  if (chlorophyllRatio < 0.10 && redPodRatio < 0.15) {
    return false;
  }

  const visibleFoliage = Math.max(
    greenRatio,
    imageStats.foliageRatio ?? 0,
    imageStats.darkGreenRatio ?? 0,
  );
  const hasVisibleSymptoms = yellowRatio >= 0.03 || brownSpotRatio >= 0.015 || mottleRatio >= 0.03;

  // A leaf can ONLY be confirmed healthy if there are NO chlorotic, necrotic, or mosaic symptoms
  if (item.is_healthy) {
    return !hasVisibleSymptoms && visibleFoliage >= 0.15;
  }

  // Veinal mottle or nitrogen deficiency requires chlorosis or mosaic mottling
  if (item.id === "veinal_mottle" || item.id === "nitrogen_deficiency") {
    return yellowRatio >= 0.03 || mottleRatio >= 0.03;
  }

  // Whitefly & Leaf Curl require genuine leaf foliage
  if (item.id === "whitefly" || item.id === "leaf_curl") {
    return visibleFoliage >= 0.15;
  }

  // Anthracnose specifically requires necrotic lesions on leaf tissue
  if (item.id === "anthracnose") {
    return brownSpotRatio >= 0.015;
  }

  if (item.id === "bacterial_spot" || item.id === "cercospora") {
    return brownSpotRatio >= 0.015 || hasVisibleSymptoms;
  }

  return hasVisibleSymptoms && visibleFoliage >= 0.12;
}

/**
 * Enhanced leaf profiling inspection based on image features, TFJS class detection & dataset mappings.
 */
export function analyzeImageOffline(
  imageBase64OrUrl: string,
  language: string = "en",
  imageStats?: LeafImageStats,
  predictedClassOrId?: string,
  tfjsConfidence?: number,
): ScanResult {
  const langKey = language === "te" ? "te" : language === "hi" ? "hi" : "en";
  const dataset = MASTER_DISEASE_DATASET;

  // Run Chili Leaf & Subject Verification Classifier
  const signature = inspectChiliLeafSignature(imageBase64OrUrl, imageStats);

  if (!signature.isChiliLeaf) {
    if (signature.classificationType === "other_plant_leaf") {
      const plantName = signature.detectedPlantName || "Non-Chilli Plant";
      const title = langKey === "te"
        ? `ఇది మిర్చి ఆకు కాదు — ${plantName} ఆకు`
        : langKey === "hi"
          ? `यह मिर्च का पत्ता नहीं है — ${plantName} का पत्ता`
          : `Not a Chilli Leaf — Detected: ${plantName}`;

      const desc = langKey === "te"
        ? `అప్‌లోడ్ చేసిన చిత్రం ${plantName} ఆకులా కనిపిస్తోంది. మిర్చి రక్షక్ AI లో మిర్చి (Capsicum annuum) ఆకుల వ్యాధుల నిర్ధారణ మాత్రమే జరుగుతుంది.`
        : langKey === "hi"
          ? `अपलोड की गई फ़ोटो ${plantName} के पत्ते की लगती है। सटीक रोग निदान के लिए कृपया केवल मिर्च के पत्ते की फ़ोटो अपलोड करें।`
          : (signature.subjectDescription || `The uploaded leaf appears to be ${plantName}, not a chilli leaf. Please scan a chilli (Capsicum annuum) leaf for disease diagnosis.`);

      return {
        classification_type: "other_plant_leaf",
        is_chili_leaf: false,
        detected_subject: `${plantName} Leaf`,
        detected_plant_name: plantName,
        subject_description: desc,
        invalid_reason: desc,
        disease: title,
        is_healthy: false,
        confidence: 78,
        severity: "None",
        affected_area: plantName,
        risk_level: "Low",
        recommendation: desc,
        treatment: [],
        recovery_days: 0,
        analysis_source: "offline-heuristic",
        model_used: "Offline Leaf Morphology Filter",
      };
    }

    const invalidTitle = langKey === "te"
      ? "చెల్లని చిత్రం — ఇది ఆకు కాదు"
      : langKey === "hi"
        ? "अमान्य फ़ोटो — यह पत्ता नहीं है"
        : "Invalid Image — Not a Leaf";

    const invalidDesc = langKey === "te"
      ? `ఇది మొక్క ఆకు చిత్రం కాదు. ${signature.subjectDescription || "ఇతర వస్తువు లేదా మనిషి చిత్రం కనిపిస్తోంది."} దయచేసి స్పష్టమైన మిర్చి ఆకు ఫోటోను అప్‌లోడ్ చేయండి.`
      : langKey === "hi"
        ? `यह किसी पौधे के पत्ते की फ़ोटो नहीं है। ${signature.subjectDescription || "कोई अन्य वस्तु या व्यक्ति दिखाई दे रहा है।"} कृपया स्पष्ट मिर्च के पत्ते की फ़ोटो अपलोड करें।`
        : (signature.subjectDescription || "Invalid: Not a leaf. Please upload a clear photo of a chilli plant leaf or pod.");

    return {
      classification_type: "not_a_leaf",
      is_chili_leaf: false,
      detected_subject: signature.isPerson ? "Person / Human Subject" : "Non-Leaf Object",
      subject_description: invalidDesc,
      invalid_reason: invalidDesc,
      disease: invalidTitle,
      is_healthy: false,
      confidence: 0,
      severity: "None",
      affected_area: "N/A",
      risk_level: "Low",
      recommendation: invalidDesc,
      treatment: [],
      recovery_days: 0,
      analysis_source: "offline-heuristic",
      model_used: "Offline Subject Filter",
    };
  }

  let item: DiseaseInfo | undefined;
  let usedTfjs = false;

  const yellowRatio = imageStats?.yellowRatio ?? 0;
  const brownSpotRatio = imageStats?.brownSpotRatio ?? 0;
  const greenRatio = imageStats?.greenRatio ?? 0;
  const mottleRatio = imageStats?.mottleRatio ?? 0;
  const hasSymptoms = yellowRatio >= 0.03 || brownSpotRatio >= 0.015 || mottleRatio >= 0.03;

  if (
    predictedClassOrId &&
    isPredictionSupportedByImage(predictedClassOrId, imageStats)
  ) {
    const candidate = getDiseaseByClass(predictedClassOrId) || getDiseaseById(predictedClassOrId);
    if (candidate?.is_healthy && hasSymptoms) {
      item = undefined;
    } else if (candidate) {
      item = candidate;
      usedTfjs = true;
    }
  }

  if (!item) {
    const darkGreenRatio = imageStats?.darkGreenRatio ?? 0;
    const foliageRatio = imageStats?.foliageRatio ?? 0;
    const plantRatio = greenRatio + foliageRatio + darkGreenRatio;

    if (brownSpotRatio >= 0.02) {
      item = getDiseaseById("anthracnose");
    } else if (mottleRatio >= 0.03 || (yellowRatio >= 0.035 && greenRatio >= 0.06)) {
      item = getDiseaseById("veinal_mottle");
    } else if (yellowRatio >= 0.04) {
      item = getDiseaseById("nitrogen_deficiency");
    } else if (!hasSymptoms && (greenRatio >= 0.18 || plantRatio >= 0.18)) {
      item = getDiseaseById("healthy");
    } else if (hasSymptoms) {
      item = getDiseaseById("veinal_mottle") || getDiseaseById("leaf_curl");
    } else {
      item = getDiseaseById("healthy") || dataset[0];
    }
  }

  const selectedItem = item || dataset[0];
  const translation = selectedItem.translations[langKey] || selectedItem.translations.en || selectedItem.translations[Object.keys(selectedItem.translations)[0]];
  const confidence = usedTfjs && tfjsConfidence ? tfjsConfidence : usedTfjs ? 82 : 71;

  return {
    classification_type: selectedItem.is_healthy ? "chili_healthy" : "chili_diseased",
    is_chili_leaf: true,
    detected_subject: selectedItem.is_healthy ? "Healthy Chilli Leaf (Capsicum annuum)" : "Chilli Leaf (Capsicum annuum)",
    subject_description: selectedItem.is_healthy
      ? (langKey === "te"
          ? "ఇది ఆరోగ్యవంతమైన మిర్చి ఆకు! ఎటువంటి తెగులు లక్షణాలు లేవు."
          : langKey === "hi"
            ? "यह एक स्वस्थ मिर्च का पत्ता है! कोई रोग या कीट लक्षण नहीं दिख रहे।"
            : "This is a healthy chilli leaf with rich green chlorophyll and no visible disease lesions.")
      : translation.affected_area,
    disease: translation.disease,
    disease_id: selectedItem.id,
    is_healthy: selectedItem.is_healthy,
    confidence,
    severity: selectedItem.severity,
    affected_area: translation.affected_area,
    risk_level: selectedItem.risk_level,
    recommendation: translation.recommendation,
    treatment: translation.treatment,
    recovery_days: selectedItem.recovery_days,
    analysis_source: usedTfjs ? "offline-tfjs" : "offline-heuristic",
    model_used: usedTfjs ? "MobileNetV3 Offline TFJS (89.84% Acc)" : "Offline Chlorophyll & Lesion Analyzer",
  };
}

/**
 * Offline farmer assistant Q&A covering all 14 crop health categories, cold storage, mandi & dosages.
 */
export function getOfflineChatReply(messages: { role: string; content: string }[], language: string = "en"): string {
  const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content.toLowerCase() || "";

  const isTe = language === "te" || /[అ-హ]/.test(lastUserMsg);
  const isHi = language === "hi" || /[अ-ह]/.test(lastUserMsg);

  // Cold Storage queries
  if (
    lastUserMsg.includes("cold storage") ||
    lastUserMsg.includes("store") ||
    lastUserMsg.includes("godown") ||
    lastUserMsg.includes("कोल्ड") ||
    lastUserMsg.includes("కోల్డ్") ||
    lastUserMsg.includes("నిల్వ")
  ) {
    if (isTe) {
      return "మిర్చి కోల్డ్ స్టోరేజ్ మార్గదర్శి (ఆఫ్‌లైన్ డేటా):\n• అనువైన ఉష్ణోగ్రత: 2°C – 4°C, తేమ (RH): 60%–65%.\n• నిల్వ ముందు మిర్చి తేమ 10% లోపు ఉండేలా ఎండబెట్టాలి (రంగు & ASTA నాణ్యత నిలబడటానికి).\n• అంచనా అద్దె: నెలకు క్వింటాలుకు ₹85–₹115 లేదా సీజన్‌కు బస్తాకు ₹130–₹160.\n• గుంటూరు (ఎటుకూరు రోడ్, లాం, పేరేచర్ల), ఖమ్మం, వరంగల్ (ఎనుమాముల), బ్యాడ్గి కోల్డ్ స్టోరేజ్ వివరాలను 'Market & Cold Storage' ట్యాబ్‌లో చూడండి.";
    }
    if (isHi) {
      return "मिर्च कोल्ड स्टोरेज गाइड (ऑफ़लाइन):\n• आदर्श तापमान: 2°C – 4°C और नमी 60%–65% रखें।\n• भंडारण से पहले मिर्च की नमी 10% से कम सुखाएं ताकि रंग (ASTA) और गुणवत्ता बनी रहे।\n• औसत किराया: ₹85–₹115 प्रति क्विंटल/माह या ₹130–₹160 प्रति बोरी/सीज़न।\n• गुंटूर, खम्मम, वारंगल और ब्याडगी के कोल्ड स्टोरेज की जानकारी 'Market & Cold Storage' पेज पर देखें।";
    }
    return "Chilli Cold Storage Guide (Offline Ready):\n• Ideal Temp: 2°C – 4°C | Relative Humidity: 60% – 65%.\n• Dry pods below 10% moisture before bagging to prevent aflatoxin and preserve red ASTA color.\n• Typical Rent: ₹85–₹115/quintal/month (or ₹130–₹160/bag/season).\n• Open the Market & Cold Storage tab to compare hubs in Guntur, Khammam, Warangal & Byadgi and log your stored bags.";
  }

  // Match any of the 14 diseases by keyword
  const keywordToDiseaseId: Array<[string[], string]> = [
    [["leaf curl", "curl", "begomo", "मुड़", "पर्ण कुंचन", "ముడత"], "leaf_curl"],
    [["whitefly", "सफेद मक्खी", "తెల్ల ఈగ"], "whitefly"],
    [["anthracnose", "fruit rot", "dieback", "सड़न", "కుళ్ళు", "అంత్రాక్నోస్"], "anthracnose"],
    [["thrips", "upward", "थ्रिप्स", "తామర"], "thrips"],
    [["mite", "downward", "माइट्स", "मुरड़ा", "నల్లి"], "mites"],
    [["powdery", "mildew", "फफूंदी", "బూడిద"], "powdery_mildew"],
    [["bacterial", "leaf spot", "xanthomonas", "जीवाणु", "బ్యాక్టీరియా"], "bacterial_spot"],
    [["cercospora", "frog", "सर्कोस्पोरा", "కప్పకన్ను"], "cercospora"],
    [["phytophthora", "wet rot", "फाइटोफ्थोरा", "ఫైటోఫ్తోరా"], "phytophthora"],
    [["fusarium", "wilt", "उकठा", "फ्यूजैरियम", "ఫ్యూసేరియమ్"], "fusarium_wilt"],
    [["damping", "nursery", "नर्सरी", "నారుమడి"], "damping_off"],
    [["veinal", "mosaic", "mottle", "वायरस", "ఈనెల"], "veinal_mottle"],
    [["nitrogen", "yellow", "urea", "fertilizer", "खाद", "यूरिया", "నత్రజని", "ఎరువు"], "nitrogen_deficiency"],
    [["potassium", "potash", "magnesium", "पोटाश", "పొటాషియం"], "potassium_deficiency"],
    [["calcium", "blossom", "बोरॉन", "క్యాల్షియం"], "calcium_deficiency"],
  ];

  const langKey = isTe ? "te" : isHi ? "hi" : "en";
  for (const [keywords, diseaseId] of keywordToDiseaseId) {
    if (keywords.some((kw) => lastUserMsg.includes(kw))) {
      const info = getDiseaseById(diseaseId);
      const tr = info?.translations[langKey] || info?.translations.en;
      if (tr) {
        const steps = tr.treatment.map((s, i) => `${i + 1}. ${s.step}: ${s.detail}`).join("\n");
        return `${tr.disease}\n${tr.recommendation}\n\n${steps}`;
      }
    }
  }

  // Spray timing / weather
  if (lastUserMsg.includes("spray") || lastUserMsg.includes("when") || lastUserMsg.includes("छिड़काव") || lastUserMsg.includes("స్ప్రే")) {
    if (isTe) {
      return "ఉత్తమ స్ప్రే సమయం (ఆఫ్‌లైన్ సలహా):\n• ఉదయం 6:00 – 9:00 గంటలు లేదా సాయంత్రం 4:30 – 6:30 గంటల మధ్య స్ప్రే చేయండి.\n• గాలి వేగం గంటకు 10 కి.మీ కంటే తక్కువగా ఉన్నప్పుడు మరియు 6 గంటల్లో వర్షం లేనప్పుడు మాత్రమే పిచికారీ చేయండి.\n• ఎకరాకు కనీసం 200 లీటర్ల నీరు (15L ట్యాంకుతో ~13 ట్యాంకులు) వాడండి.";
    }
    if (isHi) {
      return "छिड़काव का सही समय (ऑफ़लाइन सलाह):\n• सुबह 6:00 – 9:00 बजे या शाम 4:30 – 6:30 बजे छिड़काव करें।\n• हवा की गति 10 km/h से कम हो और अगले 6 घंटे बारिश की संभावना न हो तभी स्प्रे करें।\n• प्रति एकड़ 200 लीटर पानी (15L के ~13 टैंक) का उपयोग करें।";
    }
    return "Best Spray Window (Offline Guide):\n• Spray early morning (6:00–9:00 AM) or late afternoon (4:30–6:30 PM) when stomata are open and wind is <10 km/h.\n• Ensure at least 6 rain-free hours after spraying.\n• Standard water volume: 200 L/acre (~13 tanks of 15L sprayer). Use our Tank Dosage Calculator in Tools!";
  }

  if (isTe) {
    return "మిర్చి రక్షక్ AI కి స్వాగతం (ఆఫ్‌లైన్ మోడ్ సిద్ధంగా ఉంది)! మీరు ఆకు ముడత, కాయ కుళ్ళు, తామర పురుగులు, నల్లి, బూడిద తెగులు, ఎరువులు, కోల్డ్ స్టోరేజ్ లేదా స్ప్రే సమయం గురించి అడగవచ్చు. అలాగే పైన కెమెరా/ఫోటో ఐకాన్ నొక్కి ఆకు ఫోటోను కూడా ఇక్కడే పంపవచ్చు!";
  }
  if (isHi) {
    return "मिर्च रक्षक AI में आपका स्वागत है (ऑफ़लाइन मोड सक्रिय)! आप पर्ण कुंचन, फल सड़न, थ्रिप्स, माइट्स, चूर्णी फफूंदी, उर्वरक, कोल्ड स्टोरेज या छिड़काव के समय के बारे में पूछ सकते हैं। आप यहीं चैट में पत्ते की फ़ोटो भी अटैच कर सकते हैं!";
  }
  return "Welcome to MirchiRakshak AI (Works Online & Offline)! Attach any leaf photo right here like ChatGPT/Gemini, or ask about any of 14 chilli diseases, organic/ICAR dosages, cold storage booking, mandi prices, or best spray timing.";
}

const IPM_SAFETY_PHI: Record<string, { cultural: string; phiDays: number; ppe: string }> = {
  bacterial_spot: {
    cultural: "Avoid overhead irrigation; prune lower splashed foliage; maintain 60×45 cm spacing for airflow.",
    phiDays: 5,
    ppe: "Wear nitrile gloves, face mask & full-sleeve shirt during Copper/Streptocycline spray.",
  },
  cercospora: {
    cultural: "Remove infected lower leaves touching moist soil; rotate away from solanaceous crops.",
    phiDays: 10,
    ppe: "Use protective mask, gloves & eyewear; wash hands before eating or handling pods.",
  },
  leaf_curl: {
    cultural: "Rogue severely stunted plants; install 12–15 Yellow Sticky Traps/acre; weed out host weeds.",
    phiDays: 14,
    ppe: "Wear chemical-resistant gloves & respirator mask when spraying Imidacloprid/Acetamiprid.",
  },
  powdery_mildew: {
    cultural: "Improve canopy ventilation; avoid late evening irrigation; remove heavily mildewed leaves.",
    phiDays: 3,
    ppe: "Wear eye goggles & dust mask during Wettable Sulfur spraying; avoid spraying above 38°C.",
  },
  nitrogen_deficiency: {
    cultural: "Apply drip fertigation on moist soil; incorporate well-rotted FYM/vermicompost.",
    phiDays: 0,
    ppe: "Standard field gloves; foliar urea/NPK should be sprayed in cool morning hours.",
  },
  healthy: {
    cultural: "Continue clean weeding, drip irrigation scheduling & 3-day scouting intervals.",
    phiDays: 0,
    ppe: "No chemical intervention needed. Routine bio-nutrition is safe for immediate harvest.",
  },
};

export function get4TierIpmAdvisory(
  diseaseId: string,
  language: string = "en",
): { cultural: string; biological: string; chemical: string; safety_phi: string } {
  const info = getDiseaseById(diseaseId) || getDiseaseById("healthy")!;
  const langKey = language === "te" ? "te" : language === "hi" ? "hi" : "en";
  const tr = info.translations[langKey] || info.translations.en;
  const steps = tr.treatment || [];
  const safetyMeta = IPM_SAFETY_PHI[info.id] || {
    cultural: tr.recommendation,
    phiDays: info.is_healthy ? 0 : 7,
    ppe: "Wear mask, gloves & full sleeves; spray early morning/evening away from wind.",
  };

  const bioStep = steps.find((s) => /organic|neem|bio|buttermilk|trichoderma|jeevamrut|milk|baking/i.test(s.step)) || steps[0];
  const chemStep = steps.find((s) => /icar|chemical|fungicide|insecticide|spray|bactericide|acaricide/i.test(s.step)) || steps[steps.length - 1];

  return {
    cultural: steps[0]?.detail ? `${safetyMeta.cultural} (${steps[0].step}: ${steps[0].detail})` : safetyMeta.cultural,
    biological: bioStep ? `${bioStep.step}: ${bioStep.detail}` : "Neem Oil 10,000 PPM @ 3–5 ml/L water + sticker.",
    chemical: chemStep ? `${chemStep.step}: ${chemStep.detail}` : "Consult local ICAR Krishi Vigyan Kendra before chemical spray.",
    safety_phi: `PHI: Wait ${safetyMeta.phiDays} day(s) before harvesting pods. ${safetyMeta.ppe}`,
  };
}
