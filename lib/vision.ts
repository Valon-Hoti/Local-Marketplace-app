import { CONFIG } from '../constants/Config';
import { checkRateLimit, getRemainingRateLimitTime } from './security';

// Google Cloud Vision API Integration
// Free Tier: 1,000 units/month

// In-memory cache for dynamically translated labels to prevent redundant network calls
const DYNAMIC_TRANSLATION_CACHE: Record<string, string> = {};

// Helper to capitalize first letter of each keyword
const capitalize = (text: string): string => {
    if (!text) return '';
    return text.charAt(0).toUpperCase() + text.slice(1);
};

// Comprehensive dictionary for instant, offline Albanian translations of common Vision labels
const STATIC_ALBANIAN_TRANSLATIONS: Record<string, string> = {
    // FURNITURE & HOME DECOR
    "furniture": "Mobilje", "table": "Tavolinë", "chair": "Karrige", "desk": "Tavolinë Pune",
    "couch": "Divan", "sofa": "Divan", "bed": "Krevat", "wood": "Dru", "room": "Dhomë",
    "cabinet": "Dollap", "shelf": "Raft", "lamp": "Llambë", "mirror": "Pasqyrë", "rug": "Tapet",
    "carpet": "Tapet", "curtain": "Perde", "door": "Derë", "window": "Dritare", "floor": "Dysheme",
    "pillow": "Jastëk", "cushion": "Jastëk", "mattress": "Dyshek", "wardrobe": "Dollap Rrobash",
    "drawer": "Sirtar", "stool": "Stol", "bench": "Bankë", "armchair": "Kolltuk",
    "dining table": "Tavolinë Ngrënie", "coffee table": "Tavolinë Mesit", "vase": "Vazo",
    "clock": "Orë Muri", "wall clock": "Orë Muri", "lighting": "Ndriçim", "chandelier": "Kandil",
    "interior design": "Dizajn Enterieri", "property": "Pronë", "real estate": "Patundshmëri",
    "hardwood": "Dru i Fortë", "plywood": "Kompensatë", "rectangle": "Drejtkëndësh",

    // ELECTRONICS, COMPUTERS & GADGETS
    "computer": "Kompjuter", "laptop": "Laptop", "keyboard": "Tastierë", "mouse": "Mius",
    "monitor": "Monitor", "electronics": "Elektronikë", "electronic device": "Pajisje Elektronike",
    "phone": "Telefon", "mobile phone": "Telefon Celular", "smartphone": "Telefon Inteligjent",
    "tablet": "Tablet", "camera": "Kamerë", "television": "Televizor", "tv": "Televizor",
    "headphones": "Kufje", "earphones": "Kufje", "audio equipment": "Pajisje Audio",
    "speaker": "Altoparlant", "battery": "Bateri", "charger": "Karikues", "cable": "Kabllo",
    "screen": "Ekran", "display device": "Ekran", "remote": "Telekomandë",
    "smartwatch": "Orë Inteligjente", "gadget": "Pajisje", "personal computer": "Kompjuter",
    "desktop computer": "Kompjuter Tavoline", "computer hardware": "Pjesë Kompjuteri",
    "peripheral": "Pajisje Periferike", "mobile phone case": "Mbrojtëse Telefoni",
    "printer": "Printer", "game console": "Konzolë Lojërash", "video game": "Video Lojë",
    "communication device": "Pajisje Komunikimi", "portable communications device": "Pajisje Komunikimi Portative",
    "telephony": "Telefoni", "mobile device": "Pajisje Mobile", "output device": "Pajisje Dalëse",
    "input device": "Pajisje Hyrëse", "computer monitor": "Monitor Kompjuteri",
    "display": "Ekran", "flat panel display": "Ekran i Sheshtë", "led-backlit lcd display": "Ekran LED",
    "netbook": "Netbook", "touchscreen": "Ekran me Prekje", "technology": "Teknologji",
    "multimedia": "Multimedja", "audio": "Audio", "wire": "Tel", "usb": "USB",
    "electronic engineering": "Inxhinieri Elektronike", "circuit component": "Komponent Qarku",

    // FASHION, CLOTHING & ACCESSORIES
    "clothing": "Veshje", "apparel": "Veshje", "shirt": "Këmishë", "t-shirt": "Bluzë",
    "active shirt": "Bluzë Sportive", "top": "Bluzë", "outerwear": "Veshje e Sipërme",
    "pants": "Pantallona", "trousers": "Pantallona", "jeans": "Xhinse", "denim": "Xhins",
    "shoe": "Këpucë", "shoes": "Këpucë", "footwear": "Këpucë", "sneakers": "Atlete",
    "dress": "Fustan", "jacket": "Xhaketë", "coat": "Pallto", "hoodie": "Duks",
    "sweater": "Triko", "cardigan": "Triko", "skirt": "Fund", "suit": "Kostum",
    "tie": "Kollare", "hat": "Kapelë", "cap": "Kapele", "scarf": "Shall", "gloves": "Doreza",
    "sock": "Çorape", "socks": "Çorape", "boot": "Çizme", "boots": "Çizme", "sandals": "Sandale",
    "slippers": "Papuçe", "bag": "Çantë", "handbag": "Çantë Dore", "backpack": "Çantë Shpine",
    "luggage and bags": "Çanta & Valixhe", "wallet": "Portofol", "glasses": "Syze",
    "sunglasses": "Syze Dielli", "eyewear": "Syze", "watch": "Orë", "jewelry": "Bizhuteri",
    "fashion accessory": "Aksesor Mode", "ring": "Unazë", "necklace": "Gjerdan",
    "bracelet": "Byzylyk", "umbrella": "Çadër", "belt": "Rrip", "sleeve": "Mëngë",
    "collar": "Jakë", "pocket": "Xhep", "sportswear": "Veshje Sportive",
    "textile": "Tekstil", "pattern": "Model", "fashion design": "Dizajn Mode",
    "electric blue": "Blu Elektrike", "magenta": "Rozë e Thellë", "font": "Shkronjë",
    "material property": "Veti Materiali", "fashion": "Modë", "street fashion": "Modë Rruge",
    "shorts": "Pantallona të Shkurtra", "uniform": "Uniformë", "costume": "Kostum",
    "jersey": "Fanellë", "blouse": "Bluzë", "swimwear": "Veshje Noti",

    // VEHICLES & AUTOMOTIVE
    "car": "Veturë", "vehicle": "Automjet", "motor vehicle": "Automjet", "automotive design": "Dizajn Automjeti",
    "automotive exterior": "Pjesë e Jashtme Automjeti", "automotive lighting": "Drita Automjeti",
    "automotive tire": "Gomë Automjeti", "wheel": "Rrotë", "tire": "Gomë", "rim": "Bandash",
    "bicycle": "Biçikletë", "bike": "Biçikletë", "motorcycle": "Motor", "scooter": "Skuter",
    "truck": "Kamion", "bus": "Autobus", "van": "Furgon", "boat": "Varkë", "helmet": "Helmetë",
    "motorcycle helmet": "Helmetë Motori", "headlamp": "Fener", "bumper": "Parakolp",
    "steering wheel": "Timon", "vehicle door": "Derë Makine", "tread": "Gomë",
    "land vehicle": "Automjet Tokësor", "family car": "Veturë Familjare",
    "city car": "Veturë Qyteti", "sports car": "Veturë Sportive",
    "compact car": "Veturë Kompakte", "mid-size car": "Veturë e Mesme",
    "sedan": "Sedan", "hatchback": "Hatchback", "suv": "SUV",
    "grille": "Grilë", "hood": "Kapak Motori", "fender": "Krahëror",
    "windshield": "Xham i Përparmë", "vehicle registration plate": "Targë",
    "license plate": "Targë", "fuel line": "Gyp Karburanti",

    // MUSIC, SPORTS & HOBBIES
    "guitar": "Kitare", "piano": "Piano", "drum": "Daulle", "violin": "Violinë",
    "music": "Muzikë", "instrument": "Instrument", "musical instrument": "Instrument Muzikor",
    "toy": "Lodër", "game": "Lojë", "ball": "Top", "sport": "Sport", "sports equipment": "Pajisje Sportive",
    "racket": "Raketë", "book": "Libër", "stationery": "Mjete Shkollore",
    "exercise": "Ushtrim", "fitness": "Fitnes", "gym": "Palester",
    "recreation": "Argëtim", "outdoor": "Natyrë", "camping": "Kamping",

    // KITCHEN, APPLIANCES & TOOLS
    "tool": "Vegël", "drill": "Trapan", "hammer": "Çekiç", "screwdriver": "Kaçavidë",
    "wrench": "Çelës Vegël", "bottle": "Shishe", "cup": "Filxhan", "glass": "Gotë",
    "plate": "Pjatë", "bowl": "Tas", "fork": "Pirun", "knife": "Thikë", "spoon": "Lugë",
    "pan": "Tigan", "pot": "Tenxhere", "cookware": "Enë Gatimi", "tableware": "Enë Tavoline",
    "appliance": "Pajisje Shtëpiake", "home appliance": "Pajisje Shtëpiake",
    "major appliance": "Pajisje Shtëpiake", "refrigerator": "Frigorifer", "fridge": "Frigorifer",
    "oven": "Furrë", "stove": "Sobë", "microwave": "Mikrovalë", "washer": "Lavatriçe",
    "washing machine": "Lavatriçe", "dishwasher": "Enëlarëse",
    "kitchen": "Kuzhinë", "kitchen appliance": "Pajisje Kuzhine",
    "small appliance": "Pajisje e Vogël", "blender": "Blender", "toaster": "Pjekës Buke",
    "mixer": "Mikser", "kettle": "Çajnik", "iron": "Hekur",

    // NATURE, PETS & MISCELLANEOUS
    "plant": "Bimë", "flower": "Lule", "tree": "Pemë", "grass": "Bar", "sky": "Qiell",
    "building": "Ndërtesë", "house": "Shtëpi", "road": "Rrugë", "water": "Ujë",
    "food": "Ushqim", "fruit": "Frutë", "vegetable": "Perime", "dog": "Qen", "cat": "Mace",
    "pet": "Kafshë Shtëpiake", "animal": "Kafshë", "leather": "Lëkurë", "metal": "Metal",
    "plastic": "Plastikë", "box": "Kuti", "carton": "Karton",

    // COMMON GENERIC VISION LABELS (often returned by Google Vision)
    "product": "Produkt", "brand": "Markë", "logo": "Logo", "label": "Etiketë",
    "design": "Dizajn", "art": "Art", "illustration": "Ilustrim", "graphics": "Grafikë",
    "photo": "Foto", "photograph": "Fotografi", "image": "Imazh", "picture": "Foto",
    "color": "Ngjyrë", "red": "E Kuqe", "blue": "Blu", "green": "E Gjelbër",
    "yellow": "E Verdhë", "white": "E Bardhë", "black": "E Zezë", "orange": "Portokalli",
    "purple": "Vjollcë", "pink": "Rozë", "grey": "Gri", "gray": "Gri", "brown": "Kafe",
    "circle": "Rreth", "triangle": "Trekëndësh", "square": "Katror",
    "line": "Vijë", "shape": "Formë", "symbol": "Simbol", "sign": "Shenjë",
    "text": "Tekst", "number": "Numër", "word": "Fjalë",
    "container": "Enë", "package": "Pako", "packaging": "Paketim",
    "object": "Objekt", "thing": "Gjë", "item": "Artikull", "stuff": "Gjëra",
    "new": "E Re", "used": "E Përdorur", "vintage": "Vintage", "antique": "Antike",
    "handmade": "Punë Dore", "craft": "Zanat", "diy": "Vetë-Bërje",
    "event": "Ngjarje", "gesture": "Gjest", "happy": "I Lumtur", "fun": "Argëtim",
    "smile": "Buzëqeshje", "portrait": "Portret", "selfie": "Selfie",
    "azure": "Blu Qielli", "aqua": "Ngjyrë Uji", "teal": "Ngjyrë Blu-Gjelbër",
    "beige": "Bezhë", "ivory": "Ngjyrë Fildishi", "gold": "Ar", "silver": "Argjend",
    "chrome": "Krom", "copper": "Bakër", "bronze": "Bronz",
    "matte": "Mat", "glossy": "Me Shkëlqim", "transparent": "Transparent",
    "opaque": "I Errët", "shiny": "Me Shkëlqim", "rough": "I Ashpër", "smooth": "I Lëmuar",
    "natural": "Natyral", "synthetic": "Sintetik", "organic": "Organik",
    "composite material": "Material Kompozit", "material": "Material",
    "engineering": "Inxhinieri", "machine": "Makinë", "equipment": "Pajisje",
    "device": "Pajisje", "mechanism": "Mekanizëm",
    "landscape": "Peizazh", "nature": "Natyrë", "garden": "Kopsht",
    "ground": "Tokë", "soil": "Dhè", "stone": "Gur", "rock": "Shkëmb",
    "sand": "Rërë", "snow": "Borë", "ice": "Akull", "rain": "Shi",
    "sun": "Diell", "cloud": "Re", "mountain": "Mal", "river": "Lumë", "lake": "Liqen",
    "sea": "Det", "ocean": "Oqean", "beach": "Plazh", "forest": "Pyll",
    "person": "Person", "people": "Njerëz", "man": "Burrë", "woman": "Grua",
    "child": "Fëmijë", "baby": "Bebe", "face": "Fytyrë", "hand": "Dorë",
    "finger": "Gisht", "eye": "Sy", "hair": "Flokë", "body": "Trup",
    "writing": "Shkrim", "paper": "Letër", "pen": "Stilolaps", "pencil": "Laps",
    "notebook": "Fletore", "magazine": "Revistë", "newspaper": "Gazetë",
    "office": "Zyrë", "office supplies": "Mjete Zyre",
    "bathroom": "Banjë", "bedroom": "Dhomë Gjumi", "living room": "Dhomë Ndenjeje",
    "ceiling": "Tavan", "wall": "Mur", "roof": "Çati", "stairs": "Shkallë",
    "fence": "Gardh", "gate": "Portë", "bridge": "Urë", "tower": "Kullë",
    "church": "Kishë", "mosque": "Xhami", "school": "Shkollë", "hospital": "Spital",
    "store": "Dyqan", "shop": "Dyqan", "market": "Treg", "restaurant": "Restorant",
    "street": "Rrugë", "city": "Qytet", "town": "Qytet", "village": "Fshat",
    "country": "Vend", "map": "Hartë", "flag": "Flamur",
    "money": "Para", "coin": "Monedhë", "price": "Çmim",
    "sale": "Shitje", "discount": "Zbritje", "offer": "Ofertë",
    "delivery": "Dërgesë", "shipping": "Dërgim", "order": "Porosi",
    "receipt": "Faturë", "invoice": "Faturë", "ticket": "Biletë",
    "key": "Çelës", "lock": "Bravë", "chain": "Zinxhir", "rope": "Litar",
    "nail": "Gozhdë", "screw": "Vidë", "nut": "Dado", "bolt": "Bulon",
    "pipe": "Tub", "hose": "Gyp", "valve": "Valvul", "switch": "Çelës",
    "button": "Buton", "handle": "Dorezë", "knob": "Dorezë",
    "tape": "Shirit", "glue": "Ngjitës", "paint": "Bojë", "brush": "Furçë"
};

// Batch translate English labels to a target language dynamically using translation API
const translateLabels = async (missingWords: string[], targetLang: string): Promise<Record<string, string>> => {
    if (missingWords.length === 0) return {};

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        const query = encodeURIComponent(missingWords.join('\n'));
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${targetLang}&dt=t&q=${query}`;

        const res = await fetch(url, {
            signal: controller.signal,
            headers: { 'Accept': 'application/json' },
        });
        clearTimeout(timeoutId);

        if (!res.ok) return {};

        const data = await res.json();
        const results: Record<string, string> = {};

        if (Array.isArray(data) && Array.isArray(data[0])) {
            const lines = data[0]
                .map((item: any) => (Array.isArray(item) && typeof item[0] === 'string' ? item[0].replace(/\n$/, '').trim() : ''))
                .filter(Boolean);

            if (lines.length === missingWords.length) {
                missingWords.forEach((word, idx) => {
                    const translated = lines[idx];
                    // Only cache if the translation is actually different from the original
                    if (translated && translated.toLowerCase() !== word.toLowerCase()) {
                        results[word.toLowerCase()] = translated;
                    }
                });
            } else {
                data[0].forEach((item: any) => {
                    if (Array.isArray(item) && item[0] && item[1]) {
                        const orig = String(item[1]).replace(/\n$/, '').trim().toLowerCase();
                        const trans = String(item[0]).replace(/\n$/, '').trim();
                        // Only cache if the translation is actually different from the original
                        if (orig && trans && trans.toLowerCase() !== orig) {
                            results[orig] = trans;
                        }
                    }
                });
            }
        }

        return results;
    } catch (err) {
        console.warn(`Dynamic translation to ${targetLang} failed or timed out:`, err);
        return {};
    }
};

export const analyzeImage = async (base64Image: string, lang: string = 'sq'): Promise<{ label: string, score: number }[]> => {
    try {
        if (!CONFIG.GOOGLE_CLOUD_VISION_API_KEY) {
            throw new Error("Çelësi i Google Cloud Vision API mungon në konfigurim.");
        }

        // Rate Limit: Max 4 requests per 120 seconds to prevent abuse and billing spikes
        const allowed = checkRateLimit('vision_api_rate', 4, 120000);
        if (!allowed) {
            const waitSec = getRemainingRateLimitTime('vision_api_rate', 120000);
            throw new Error(`Keni bërë shumë kërkime me foto në një kohë të shkurtër. Ju lutem prisni ${waitSec} sekonda para se të provoni përsëri.`);
        }

        // Sanitize Base64: Remove data URI prefix if present
        const cleanBase64 = base64Image.replace(/^data:image\/[a-zA-Z]+;base64,/, '');

        // Max payload size check (~5MB in Base64)
        if (cleanBase64.length > 7000000) {
            throw new Error("Fotoja është shumë e madhe. Ju lutem zgjidhni një foto më të vogël (nën 5MB).");
        }

        const API_URL = `https://vision.googleapis.com/v1/images:annotate?key=${CONFIG.GOOGLE_CLOUD_VISION_API_KEY}`;

        const body = {
            requests: [
                {
                    image: {
                        content: cleanBase64,
                    },
                    features: [
                        {
                            type: 'LABEL_DETECTION',
                            maxResults: 10,
                        },
                    ],
                },
            ],
        };

        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
        });

        const data = await response.json();

        // Check for Google API Errors specifically
        if (data.error) {
            console.error("Google Vision API Error Full:", JSON.stringify(data));

            const isBillingError = JSON.stringify(data.error).includes('BILLING_DISABLED') ||
                data.error.message?.includes('billing');

            if (isBillingError) {
                throw new Error("Google Vision API kërkon që të aktivizoni Billing (Pagesat) në Google Cloud Console. Edhe për Free Tier duhet kartë krediti.");
            }

            throw new Error(data.error.message || "Google Vision API Error");
        }

        if (!response.ok) {
            throw new Error(`HTTP Error: ${response.status} ${response.statusText}`);
        }

        if (!data.responses || data.responses.length === 0) {
            console.warn("Google returned empty responses array");
            throw new Error("Google nuk ktheu asnjë përgjigje valide.");
        }

        const labels = data.responses[0].labelAnnotations;

        if (!labels || labels.length === 0) {
            return [];
        }

        const isEnglish = (lang || '').toLowerCase().startsWith('en');

        // 1. IF APP IS IN ENGLISH: Return purely English labels without translating to Albanian
        if (isEnglish) {
            const seenEn = new Set<string>();
            const englishResults: { label: string; score: number }[] = [];

            for (const item of labels) {
                const desc = capitalize((item.description || '').trim());
                if (desc && !seenEn.has(desc.toLowerCase())) {
                    seenEn.add(desc.toLowerCase());
                    englishResults.push({
                        label: desc,
                        score: item.score || 0,
                    });
                }
            }

            return englishResults;
        }

        // 2. IF APP IS IN ALBANIAN: Translate all detected labels to Albanian
        // Check which labels are missing from both static dictionary and dynamic cache
        const missingForTranslation: string[] = [];
        for (const item of labels) {
            const englishText = (item.description || '').trim();
            const lowerText = englishText.toLowerCase();
            if (
                englishText &&
                !STATIC_ALBANIAN_TRANSLATIONS[lowerText] &&
                !DYNAMIC_TRANSLATION_CACHE[lowerText] &&
                !missingForTranslation.includes(englishText)
            ) {
                missingForTranslation.push(englishText);
            }
        }

        // Dynamically translate any unknown words to Albanian in one batch request
        if (missingForTranslation.length > 0) {
            const newTranslations = await translateLabels(missingForTranslation, 'sq');
            for (const [enKey, sqVal] of Object.entries(newTranslations)) {
                if (sqVal) {
                    DYNAMIC_TRANSLATION_CACHE[enKey.toLowerCase()] = sqVal;
                }
            }
        }

        // Assemble Albanian results, avoiding duplicates (e.g. if Couch & Sofa both map to Divan)
        const seenSq = new Set<string>();
        const albanianResults: { label: string; score: number }[] = [];

        for (const item of labels) {
            const englishText = (item.description || '').trim();
            const lowerText = englishText.toLowerCase();
            const score = item.score || 0;

            const translated =
                DYNAMIC_TRANSLATION_CACHE[lowerText] ||
                STATIC_ALBANIAN_TRANSLATIONS[lowerText] ||
                englishText;

            const finalLabel = capitalize(translated);

            if (finalLabel && !seenSq.has(finalLabel.toLowerCase())) {
                seenSq.add(finalLabel.toLowerCase());
                albanianResults.push({
                    label: finalLabel,
                    score: score,
                });
            }
        }

        return albanianResults;
    } catch (error: any) {
        console.error('Error analyzing image:', error);
        throw new Error(error.message || "Gabim i panjohur gjatë analizimit.");
    }
};
