'use strict';

const Planner = (() => {
  const shops = [
    { name: 'Lidl', source: 'Lidl Sortiment', url: 'https://sortiment.lidl.ch/de/catalogsearch/result/?q=' },
    { name: 'Coop', source: 'Coop Online', url: 'https://www.coop.ch/de/search/?text=' },
    { name: 'Migros', source: 'Migros Migipedia', url: 'https://migipedia.migros.ch/de/suche?term=' }
  ];
  const categories = [
    ['produce', 'Früchte & Gemüse', 'leaf', /apfel|birne|banan|orange|zitrone|traube|beere|fruchte|kartoffel|erdapfel|rubli|karott|zucchetti|zucchini|gurke|salat|paprika|peperoni|tomat|avocado|brocc?ol|zwiebel|knoblauch|gemuse|petersili|basilikum|champignon|frucht|melon|mango|kiwi|kohl|ingwer|sellerie|spargel|lauch|porree|aubergin|randen|rote bete|pilz/],
    ['bakery', 'Brot & Backwaren', 'bread', /brot|baguette|zopf|gipfel|croissant|backwaren|semmel|toast|br[oö]tchen|ciabatta/],
    ['dairy', 'Milchprodukte & Eier', 'milk', /milch|jog[hu]+rt|quark|kase|mozzarella|burrata|parmesan|raclette|eier|butter|rahm|feta|skyr|kefir|sahne/],
    ['meat', 'Fleisch & Fisch', 'fish', /fleisch|poulet|schinken|speck|salami|bratwurst|hack|lachs|fisch|forelle|filet|steak|kalb|schwein|rind|wurst|crevetten/],
    ['pantry', 'Vorrat & Konserven', 'jar', /spaghetti|penne|pasta|nudel|reis|mehl|ge[wü]+rz|konserven|oliven|muesli|musli|haferflock|linsen|kichererbs|bouillon|konfi|honig|pesto|essig|zucker|passata|pelati|thon|thunfisch|tofu|salz|senf|ketchup|ol\b|oregan|backpulver/],
    ['snacks', 'Snacks & Süsses', 'snack', /schokolad|schoggi|chips|cracker|popcorn|guetzli|kekse|bonbon|snack|geback|gummi|praline|nuss/],
    ['drinks', 'Getränke', 'drop', /wasser|getrank|sirup|saft|schorle|kaffee|\btee\b|bier|\bwein\b|limonade|cola|rivella/],
    ['freezer', 'Tiefkühlprodukte', 'snow', /tiefkuhl|gefroren|\btk\b|glace|eiscreme/],
    ['household', 'Haushalt & Pflege', 'home', /waschmittel|waschpulver|papier|abwasch|spulmittel|spuhlmittel|kehricht|abfallsack|mullsack|mullbeutel|reiniger|seife|shampoo|duschgel|duschcreme|shower gel|body wash|batterie|zahnpasta|zahncreme|katzen|hunde|tierfutter|windeln|deo|pflege|schwamm/],
    ['other', 'Sonstiges', 'basket', /./]
  ];
  const units = [
    ['pack', 'Packung'], ['pcs', 'Stück'], ['g', 'g'], ['kg', 'kg'], ['ml', 'ml'],
    ['l', 'l'], ['roll', 'Rollen'], ['wash', 'Waschgänge']
  ];
  const equivalents = [
    ['spaghetti', 'spagetti', 'spaghettini', 'spaghettoni'],
    ['pasta', 'teigwaren', 'nudeln'],
    ['bauernbrot', 'buurebrot', 'burebrot'],
    ['brotli', 'brotchen', 'broetli', 'broetchen', 'semmeli', 'semmeln'],
    ['Vollmilch', 'voll milch'],
    ['eier', 'freilandeier', 'bodeneier', 'bodenhaltungseier', 'bioeier', 'ei', 'freiland eier'],
    ['rubli', 'ruebli', 'karotten', 'karotte', 'mohren', 'mohre'],
    ['Kartoffeln', 'Kartoffel', 'Erdäpfel', 'Erdapfel'],
    ['zwiebeln', 'zwiebel'], ['banane', 'bananen'], ['apfel', 'aepfel'],
    ['zucchetti', 'zucchini'], ['broccoli', 'brokkoli', 'brocoli'],
    ['Joghurt nature', 'Naturjoghurt', 'Naturejoghurt', 'Nature Joghurt', 'Jogurt nature', 'Joghurt natur'],
    ['Joghurt', 'Jogurt', 'Yoghurt', 'Yogurt'],
    ['Proteinjoghurt', 'Protein Joghurt', 'High Protein Joghurt', 'Protein Jogurt'],
    ['Hüttenkäse', 'Cottage Cheese'],
    ['toilettenpapier', 'wc papier', 'wcpapier', 'klopapier', 'toiletten rollen', 'toilettenrollen'],
    ['Abwaschmittel', 'Spülmittel', 'Spühlmittel', 'Geschirrspülmittel', 'Handabwaschmittel'],
    ['Waschmittel Caps', 'Waschmitteltabs', 'Waschmaschinen Tabs', 'Waschmaschinentabs',
      'Waschmittel Tabs', 'Waschmittel Pods', 'Waschkapseln', 'Waschpods', 'Waschcaps', 'Waschtabs'],
    ['basmati', 'basmatireis', 'basmati reis'],
    ['passata', 'passierte tomaten', 'tomaten passiert'],
    ['pelati', 'geschalte tomaten', 'tomaten geschalt', 'tomaten ganz geschalt'],
    ['thon', 'thunfisch'], ['mehl', 'weissmehl', 'weizenmehl', 'halbweissmehl'],
    ['Pouletbrust', 'Pouletbrustfilet', 'Pouletbrüstli', 'Poulet Brust', 'Hähnchenbrust', 'Hühnerbrust'],
    ['Poulet', 'Hähnchen', 'Huhn', 'Hühnchen'],
    ['Hackfleisch', 'Gehacktes', 'Faschiertes'],
    ['Kehrichtsäcke', 'Kehrichtsack', 'Müllbeutel', 'Mülltüten', 'Müllsäcke', 'Abfallsäcke', 'Abfallsack'],
    ['Cherrytomaten', 'Cherry Tomaten', 'Cherry Rispentomaten', 'Kirschtomaten'],
    ['Blumenkohl', 'Karfiol'],
    ['Peperoni', 'Gemüsepaprika', 'Gemüse Paprika'],
    ['Aubergine', 'Melanzani', 'Eierfrucht'],
    ['Nüsslisalat', 'Feldsalat', 'Rapunzel'],
    ['Randen', 'Rote Bete', 'Rote Beete'],
    ['Lauch', 'Porree'],
    ['Rosenkohl', 'Chöli'],
    ['Müesli', 'Müsli', 'Muesli'],
    ['Haferflocken', 'Hafer Flocken', 'Oats'],
    ['Schokolade', 'Schoggi'],
    ['Guetzli', 'Kekse', 'Biskuits', 'Plätzchen'],
    ['Glace', 'Eiscreme', 'Speiseeis'],
    ['Rahm', 'Sahne'],
    ['Haferdrink', 'Hafermilch', 'Hafer Drink', 'Oat Drink', 'Oat Milk'],
    ['Sojadrink', 'Sojamilch', 'Soja Drink', 'Soy Drink', 'Soy Milk'],
    ['Mandeldrink', 'Mandelmilch', 'Mandel Drink', 'Almond Drink', 'Almond Milk'],
    ['Kokosmilch', 'Kokosnussmilch', 'Kokos Milch', 'Kokosnuss Milch', 'Coconut Milk'],
    ['Kaffeebohnen', 'Bohnenkaffee', 'Kaffee Bohnen', 'Kaffee ganze Bohnen', 'Coffee Beans'],
    ['Gemüsebouillon', 'Gemüse Bouillon', 'Bouillon Gemüse', 'Gemüsebrühe', 'Gemüse Brühe'],
    ['Shampoo', 'Haarshampoo', 'Haar Shampoo'],
    ['Antischuppenshampoo', 'Anti-Schuppen Shampoo', 'Anti Schuppen Haarshampoo',
      'Schuppenshampoo', 'Schuppen Shampoo', 'Shampoo gegen Schuppen'],
    ['Duschgel', 'Duschcreme', 'Duschcrème', 'Shower Gel', 'Body Wash'],
    ['Haarspülung', 'Haar Spülung', 'Conditioner'],
    ['Geschenkpapier', 'Geschenk Papier', 'Einwickelpapier', 'Geschenkrollen'],
    ['Magerquark', 'Mager Quark'],
    ['Zitronensaft', 'Saft Zitrone', 'Saft aus Zitronen'],
    ['Backpulver', 'Back Pulver'],
    ['Mineralwasser', 'Mineral Wasser'],
    ['Essiggurken', 'Gewürzgurken', 'Cornichons'],
    ['Crevetten', 'Garnelen', 'Shrimps'],
    ['Hundefutter', 'Hunde Futter', 'Hundenahrung'],
    ['Katzenfutter', 'Katzen Futter', 'Katzennahrung'],
    ['Windeln', 'Windel', 'Babywindeln'],
    ['Zahnpasta', 'Zahncreme', 'Zahncrème'],
    ['Küchenrolle', 'Haushaltspapier', 'Haushaltpapier', 'Küchenpapier', 'Haushaltsrolle']
  ].map(words => ({ words, keys: words.map(fold) }));
  const genericForms = [
    'saft', 'sirup', 'schorle', 'nektar', 'drink', 'konfiture', 'mus', 'kompott', 'konserve', 'kuchen',
    'joghurt', 'glace', 'salat', 'suppe', 'sauce', 'pesto', 'carbonara', 'bolognese', 'fertiggericht',
    'baby', 'brei', 'mischung', 'eintopf', 'duft', 'aroma', 'shampoo', 'dusche', 'riegel', 'bonbon'
  ];
  const breadVarieties = 'vollkorn|ruch|halbweiss|weiss|dinkel|roggen|weizen|hafer|mehrkorn|sauerteig|kartoffel';
  const breadVarietyTerm = new RegExp('^(' + breadVarieties + ')brote?$');
  const splitBreadVariety = new RegExp('\\b(' + breadVarieties + ')\\s+brote?\\b', 'g');
  const breadRoll = /\b(?:[a-z]*brot(?:chen|li)|[a-z]*burli|[a-z]*weggli|semmel(?:i|n)?)\b/;
  const breadAlternative = /\b(?:[a-z]*baguett[a-z]*|[a-z]*ciabatta[s]?|[a-z]*fladenbrote?|[a-z]*knackebrote?|zwieback|pita|burger buns?|hot dog buns?|[a-z]*zopf)\b/;
  const breadUnrelated = /\b(?:magenbrot|fruchtebrot|bananenbrot|lebkuchen|sandwich|aufstrich|brotaufstrich|brotbackmischung|backmischung|paniermehl|panierbrot|brotscheiben to go|brotdose|brotmesser|brotchips|brotgewurz|brotaufbewahrung|brotbeutel|brotsack)\b/;
  const pastaTerms = /^(?:pasta|teigwaren|nudeln?)$/;
  const pastaForms = /\b(?:pasta|teigwaren|nudeln?|spaghetti(?:ni)?|spaghettoni|penne|fusilli|farfalle|tagliatelle|linguine|maccheroni|makkaroni|hornli|rigatoni|cannelloni|pappardelle|lasagneblatter)\b/;
  const pastaAccessory = /\b\w*(?:zange|loffel|maschine|aufsatz|kochbuch|pastateller)\b/;
  const groceryForms = new Map([
    ['kase', /\b(?:[a-z]*kase(?:scheiben)?|chas|emmentaler|gruyere|grana padano|raclette|tomme|brie|gouda|feta|mozzarella|burrata|parmesan|cheddar|appenzeller|camembert|manchego)\b/],
    ['milch', /\b(?:milch|vollmilch|[a-z]*magermilch|biomilch|uhtmilch|frischmilch|landmilch|bergmilch|weidemilch|heumilch|kuhmilch|alpenmilch)\b/],
    ['poulet', /\b(?:poulet|hahnchen|huhn|huhnchen)(?:brust(?:filet|li)?|schenkel|flugel|oberschenkel|unterschenkel|filet|geschnetzeltes)?\b/],
    ['hackfleisch', /\b(?:[a-z]*hackfleisch|[a-z]*gehacktes|faschiertes)\b/],
    ['joghurt', /\b(?:[a-z]*joghurt|[a-z]*jogurt|yogurt|yoghurt)\b/],
    ['kaffee', /\b(?:[a-z]*kaffee(?:bohnen|kapseln|pads)?|espresso|lungo|ristretto)\b/],
    ['shampoo', /\b[a-z]*shampoo(?:s)?\b/],
    ['mineralwasser', /\b(?:[a-z]*mineralwasser|tafelwasser|sprudelwasser|sodawasser)\b/],
    ['waschmittel', /\b[a-z]*(?:waschmittel|waschpulver|waschgel|waschkapseln|waschcaps|waschpods)\b/],
    ['reis', /\b(?:reis|basmatireis|jasminreis|risottoreis|langkornreis|rundkornreis|vollkornreis|milchreis|naturreis|wildreis|sushireis|parboiled)\b/],
    ['tomate', /\b(?:[a-z]*tomaten?)\b/],
    ['tomaten', /\b(?:[a-z]*tomaten?)\b/],
    ['apfel', /\b(?:[a-z]*apfel|gala|braeburn|jonagold|golden delicious|granny smith)\b/],
    ['kiwi', /\b(?:kiwi|kiwis|kiwifrucht|kiwifruchte)\b/],
    ['schokolade', /\b(?:[a-z]*schokolade|[a-z]*schoggi|schoggitafel|schokoladentafel[n]?)\b/]
  ]);
  const typedSizes = /(?:^|\s)\d+(?:[.,]\d+)?\s*(?:kilogramm|gramm|milliliter|liter|kg|g|ml|cl|dl|l|stück|stk\.?|packungen?|rollen?|waschgänge)(?=$|\s)/gi;
  const headShoulders = /\bhead\s*(?:(?:&|and|und|['’]?\s*n\s*['’]?)\s*)?shoulders?\b/i;
  const shampooHead = /\bshampoohead\b/i;
  const hairConditioner = /\b(?:conditioner|(?:haar)?spulung|serum)\b/;
  const cosmeticForm = /shampoo|spulung|conditioner|maske|kopfhaut|duschgel|duschcreme|schaumbad|badeseife|hautcreme|korperlotion/;
  const alternativeCareForm = /trockenshampoo|trocken shampoo|shampoo pulver|festes shampoo|shampoobar|shampoo bar/;
  const petCareForm = /fellpflege|tiershampoo|hundeshampoo|katzenshampoo|hundeschampoo|hundepflege|katzenpflege/;
  const laundryCaps = /\b(?:[a-z]*wasch(?:mittel|maschinen)?(?:kapseln?|caps?|pods?|tabs?)|caps?|pods?|tabs?|kapseln?|discs?)\b/;
  const laundryContext = /\b(?:wasch[a-z]*|wasche[a-z]*|[a-z]*waschmittel|[a-z]*waschgang[e]?|ariel|persil|lenor|formil|tandil|coral|perwoll|elan|total|senti mat|denkmit|vanish)\b/;
  const laundryGeneric = /^(?:waschmaschinen?|waschmittel|wasche|waschen|waschgange?)$/;
  const notLaundryDetergent = /geschirr|spulmaschine|spulmittel|abwasch|finish|somat|entkalk|reiniger|reinigungs?tab|wasserenthart|weichspul|fleckenentferner|hygienespul|wcale|toilett|kaffee|kaffeemaschine/;
  const unwantedForms = new Map([
    ['kase', /borek|platzli|toast|stange|croissant|flutes|cracker|maissnack|sandwich|chips|burger|kase snack|kasesnack|jogh?urt|yogurt|wurze|dip|kuchen|suppe|gewurz/],
    ['poulet', /nugget|paniert|cordon|wurst|cervelas|chorizo|burger|lyoner|gewurz|aufschnitt|hauchdunn|salami|schinken|smoky|geraucher|raucher|aufstrich|charcuterie|tiersnack|futter|ragout|fertiggericht|sandwich|schinkli|\b(?:sheba|whiskas|edgard|adult|pate|pastete)\b/],
    ['hackfleisch', /mischung|ersatz|vegan|pflanzlich|sugo|gewurz|bolognese|tatar|burger|mix |hornli|makkaroni|topf|carbonara|fleischersatz|fertiggericht|lasagne|suppen|gefullt|plant based|veggie|vegetarisch|soja|erbse|v love|quorn|cornatur|beyond meat/],
    ['joghurt', /hipp|milupa|quetsch|baby|brei|getrank|ayran|milchdrink|fruhstucksschnitte|konfiture/],
    ['proteinjoghurt', /\b(?:protein)?riegel\b|proteinbar|powerbar|energybar|whey pulver|brownie|cake mix|proteinpulver/],
    ['huttenkase', /bowl|sandwich|toast|salatdressing|mischung/],
    ['kartoffeln', /chips|rosti|stock|pommes|frites|knodel|gratin|susskartoffel|gnocchi|puffer|puree|quetschbeutel/],
    ['peperoni', /\boliven\b|aufstrich|frischkase|gerostet|eingelegt|getrocknet|antipasti|sauce|soße|chips|dip|paste/],
    ['tomaten', /getrocknet|pelati|marinier|geschalt|passier|essig|ketchup|konzentrat|tomatenmark/],
    ['kaffee', /filterpapier|reinig|entkalker|ersatzteil|kaffeemaschine|tasse|becher|dessert|kaffeeloffel|kapselhalter|kaffeemuhle/],
    ['kaffeebohnen', /gemahlen|instant|loslich|kapsel|kaffeepad|filterpapier|kaffeemuhle|kaffeesatz/],
    ['haferdrink', cosmeticForm],
    ['sojadrink', cosmeticForm],
    ['mandeldrink', cosmeticForm],
    ['kokosmilch', cosmeticForm]
  ]);
  const shoppingWords = /^(?:und|mit|der|die|das|von|fur|ein|eine|einen|bitte)$/;
  const variantsOnly = /^(?:bio|frisch(?:e|er|es)?|extra|vegan(?:e|er|es)?|schweizer|gross|klein|nature|uht|laktosefrei|glutenfrei|zuckerfrei|alkoholfrei|koffeinfrei|ungezuckert|zero|light|tiefgekuhlt|tiefgekuhlte|tk)$/;
  const constraints = [
    ['bio', /\b(?:bio[a-z]*|demeter)\b/],
    ['glutenfrei', /\b(?:glutenfrei[a-z]*|ohne gluten)\b/],
    ['laktosefrei', /\b(?:laktosefrei[a-z]*|ohne laktose)\b/],
    ['zuckerfrei', /\b(?:zuckerfrei[a-z]*|ohne zucker|zero sugar|zero zucchero|zero)\b/],
    ['alkoholfrei', /\b(?:alkoholfrei[a-z]*|ohne alkohol|0 0)\b/],
    ['koffeinfrei', /\b(?:koffeinfrei[a-z]*|entkoffeiniert[a-z]*|ohne koffein|decaf[a-z]*)\b/],
    ['vegan', /\b(?:vegan[a-z]*|plant based|rein pflanzlich)\b/],
    ['tiefgekuhlt', /\b(?:tiefgekuhlt[a-z]*|gefroren[a-z]*|tiefkuhl|tk|surgeles)\b/]
  ];
  const spellingWords = [
    ...equivalents.flatMap(group => group.words.slice(0, 1)),
    'Bananen', 'Äpfel', 'Tomaten', 'Butter', 'Kaffee', 'Käse', 'Waschmittel', 'Zitronen',
    'Erdbeeren', 'Himbeeren', 'Zwiebeln', 'Gewürzgurken', 'Kartoffeln', 'Mandeln', 'Knoblauch',
    'Apfelsaft', 'Orangensaft', 'Mineralwasser', 'Hafermilch', 'Schweinefleisch', 'Rindfleisch',
    'Trauben', 'Brokkoli', 'Avocado', 'Erdnüsse', 'Paniermehl', 'Mayonnaise', 'Mozzarella'
  ];
  const vocabulary = new Map(spellingWords.map(word => [fold(word), word]));
  const spellingCache = new Map();

  function normal(value) {
    return String(value || '').toLowerCase().replace(/ß/g, 'ss').normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function fold(value) {
    return normal(value).replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
  }

  function searchText(value) {
    return fold(value).replace(headShoulders, 'head shoulders').replace(shampooHead, 'head shoulders shampoo')
      .replace(/\bspagetti\b/g, 'spaghetti').replace(splitBreadVariety, '$1brot');
  }

  function laundryQuery(text) {
    return laundryCaps.test(text) && laundryContext.test(text) && !notLaundryDetergent.test(text);
  }

  function withoutQuantity(value) {
    return String(value || '').replace(typedSizes, ' ').replace(/\s+/g, ' ').trim() || String(value || '').trim();
  }

  function oneEdit(left, right) {
    if (Math.abs(left.length - right.length) > 1 || left === right) return false;
    let i = 0;
    while (i < Math.min(left.length, right.length) && left[i] === right[i]) i++;
    if (left.length === right.length) {
      return left.slice(i + 1) === right.slice(i + 1)
        || (left[i] === right[i + 1] && left[i + 1] === right[i] && left.slice(i + 2) === right.slice(i + 2));
    }
    return left.length > right.length ? left.slice(i + 1) === right.slice(i) : left.slice(i) === right.slice(i + 1);
  }

  function correctedWord(word) {
    if (!/^[a-z]{6,}$/.test(word) || vocabulary.has(word)
        || equivalents.some(group => group.keys.includes(word))) return '';
    if (!spellingCache.has(word)) {
      const matches = [...vocabulary.keys()].filter(candidate => oneEdit(word, candidate));
      if (spellingCache.size >= 128) spellingCache.delete(spellingCache.keys().next().value);
      spellingCache.set(word, matches.length === 1 ? vocabulary.get(matches[0]) : '');
    }
    return spellingCache.get(word);
  }

  function breadForm(title) {
    if (breadUnrelated.test(title)) return '';
    if (breadRoll.test(title)) return /schoggi|schoko|schokolade/.test(title) ? 'other' : 'roll';
    if (breadAlternative.test(title)) return 'other';
    if (/\b(?:[a-z]*brote?|toast(?:brot)?|bread)\b/.test(title)) return 'loaf';
    return '';
  }

  function autoCategory(value) {
    const normalized = fold(value);
    const match = [7, 8, 6, 5, 4, 3, 2, 1, 0].map(i => categories[i])
      .find(category => category[3].test(normalized));
    return match ? match[0] : 'other';
  }

  function categoryFor(item, offer) {
    if (item.category !== 'auto') return item.category;
    const requested = autoCategory(item.name);
    if (requested !== 'other') return requested;
    return autoCategory(offer ? offer.name + ' ' + (offer.category || '') : item.name);
  }

  function numberSize(value, unit) {
    if (!/^(?:[0-9]+(?:[.,][0-9]{1,3})?|[.,][0-9]{1,3})$/.test(String(value).trim())) return null;
    const number = Number(String(value).trim().replace(',', '.'));
    const ratio = unit === 'kg' || unit === 'l' ? 1000 : 1;
    const converted = Math.round(number * ratio * 1000) / 1000;
    if (!Number.isInteger(converted) || converted <= 0 || converted > 1_000_000) return null;
    return { value: converted, unit: ({ kg: 'g', l: 'ml' })[unit] || unit };
  }

  function packSize(text, name = '') {
    const raw = String(text || '').trim().replace(/[\u00a0\u202f]/g, ' ');
    const size = raw.replace(/^(?:ein |pro )/i, '');
    const pattern = /^(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|gr?\.?|ml|cl|dl|l|lt|stk\.?|st\.?|pce|pcs|stück(?:e)?|rollen?|rol\.?|waschg(?:änge)?|waschladungen?|wg|wl)\s*$/i;
    const explicit = String(name).match(/(\d+)\s*(rollen?|waschgänge)\b/i);
    const match = size.match(pattern);
    if (explicit && (!match || /^(?:stk\.?|pce|stück|st\.?)$/i.test(match[3]))) {
      return { value: Number(explicit[1]), unit: /^rol/i.test(explicit[2]) ? 'roll' : 'wash' };
    }
    if (!match && /^(?:stk\.?|stück|pce)$/i.test(size)) return { value: 1, unit: 'pcs' };
    if (!match) return null;
    const unit = match[3].toLowerCase().replace(/\.$/, '');
    const kinds = { kg: 'g', g: 'g', gr: 'g', ml: 'ml', cl: 'ml', dl: 'ml', l: 'ml', lt: 'ml' };
    const factors = { kg: 1000, l: 1000, lt: 1000, cl: 10, dl: 100 };
    const value = Number(match[1] || 1) * Number(match[2].replace(',', '.')) * (factors[unit] || 1);
    if (!Number.isFinite(value) || value <= 0) return null;
    return { value, unit: kinds[unit] || (/^rol/.test(unit) ? 'roll' : /^(?:w[gl]|wasch)/.test(unit) ? 'wash' : 'pcs') };
  }

  function tokens(value) {
    return value.split(' ').filter(token => token && !shoppingWords.test(token));
  }

  function hasPhrase(text, phrase) {
    return (' ' + text + ' ').includes(' ' + phrase + ' ');
  }

  function hasCompound(text, term) {
    const words = text.split(' ');
    if (term.includes(' ')) return words.includes(term.replace(/ /g, ''));
    if (term.length < 7) return false;
    return words.some((word, i) => i + 1 < words.length && word + words[i + 1] === term);
  }

  function hasTerm(text, term) {
    if (term === 'brot' || term === 'brote') return breadForm(text) === 'loaf';
    if (/^(?:broe?tli|broe?tchen|semmeli|semmeln)$/.test(term)) return breadForm(text) === 'roll';
    if (pastaTerms.test(term)) return pastaForms.test(text) && !pastaAccessory.test(text);
    if (/^(?:aa|lr6)$/.test(term)) return /\b(?:aa|lr6|mignon)\b/.test(text);
    if (/^(?:aaa|lr03)$/.test(term)) return /\b(?:aaa|lr03|micro)\b/.test(text);
    if (hasPhrase(text, term) || hasCompound(text, term)) return true;
    if (/^(?:rinds?|schweins?|kalbs?|lamm)$/.test(term)) {
      const meat = term.replace(/s$/, '');
      if (text.split(' ').some(word => word === meat + 'hackfleisch' || word === meat + 'shackfleisch')) return true;
    }
    const family = groceryForms.get(term);
    if (family && family.test(text)) return true;
    const variety = term.match(breadVarietyTerm);
    if (variety && breadForm(text) === 'loaf' && text.split(' ').some(token =>
      token === variety[1] || token.endsWith(variety[1] + 'brot') || token.endsWith(variety[1] + 'brote'))) return true;
    const group = equivalents.find(set => set.keys.includes(term));
    if (group && group.keys.some(alias => hasPhrase(text, alias) || hasCompound(text, alias)
        || (groceryForms.has(alias) && groceryForms.get(alias).test(text)))) return true;
    return term.length >= 5 && text.split(' ').some(token =>
      [term + 'e', term + 'en', term + 'n', term + 's', term + 'er'].includes(token) ||
      [token + 'e', token + 'en', token + 'n', token + 's', token + 'er'].includes(term));
  }

  function relevance(offer, request) {
    const query = searchText(withoutQuantity(request)).split(' ')
      .map(word => fold(correctedWord(word) || word)).join(' ');
    const title = searchText(offer.name);
    const detail = searchText(offer.detail);
    const full = (title + ' ' + detail).trim();
    const words = tokens(query);
    if (!words.length || !title) return 0;
    const category = searchText(offer.category);
    const shampooBrand = hasPhrase(query, 'head shoulders');
    if (shampooBrand && !hasPhrase(title, 'head shoulders')
        && !(title.includes('shampoo') && detail.startsWith('head shoulders'))) return 0;
    if (laundryQuery(query)) {
      const candidate = title + ' ' + category;
      if (!laundryCaps.test(title) || !laundryContext.test(candidate) || notLaundryDetergent.test(candidate)) return 0;
      const modifiers = words.filter(word => !laundryCaps.test(word) && !laundryGeneric.test(word));
      return modifiers.every(word => hasTerm(full, word)) ? 2 : 1;
    }

    const core = words.filter(word => !variantsOnly.test(word)).join(' ');
    const canonical = equivalents.find(group => group.keys.includes(core));
    const kind = canonical ? canonical.keys[0] : core;
    const wrongForm = unwantedForms.has(kind) && unwantedForms.get(kind).test(title + ' ' + category);
    const requestedForms = query + (canonical ? ' ' + canonical.keys.join(' ') : '') + (shampooBrand ? ' shampoo' : '');
    const blockedForms = genericForms.some(form =>
      !requestedForms.includes(form) && title.split(' ').some(token => token === form || token.endsWith(form)));
    const noMilk = query === 'milch' && /hafer|mandel|soja|kokos|ziegen|schaf|pulver|kondens|schoggi/.test(title);
    const plainPaper = equivalents.find(set => set.keys[0] === 'toilettenpapier').keys.includes(query)
      && /feucht|reinigung|spender|box /.test(title);
    const plainFruit = /^(apfel|aepfel|banane|bananen|birne|birnen)$/.test(query)
      && /hipp|quark|creme|puree|getrocknet|chips|musli|fruchtmix/.test(full);
    const unsuitable = wrongForm || (query === 'eier' && /gekocht|picnic|picknick|schoggi|farbig|biofarben|farbe/.test(full))
      || (query === 'spaghetti' && /linsen|kichererbs|spaghettikurbis|hipp|glasnudeln|sugo|yeti/.test(title))
      || (words.some(word => pastaTerms.test(word) || /^spaghet/.test(word))
        && !pastaAccessory.test(query) && (pastaAccessory.test(title) || /\b(?:hipp|bambini|fixfertig|miracoli|sugo)\b/.test(title)))
      || (query === 'pouletbrust' && /geraucher|rauch|mariniert|streifen|geschnetzelt|paniert|medaillon|aufschnitt/.test(full))
      || (query === 'butter' && /krauter|gesalzen|knoblauch|gipfel/.test(title));
    const qualifiers = constraints.filter(([label]) => words.some(word => label === 'bio' ? word === 'bio' : word.startsWith(label)));
    const missingConstraint = qualifiers.some(([label, rule]) => label !== 'bio' && !rule.test(full));
    const grade = qualifiers.some(([label, rule]) => label === 'bio' && !rule.test(full)) ? 1 : 2;
    const base = words.filter(word => !qualifiers.some(([label]) => word.startsWith(label)));
    const percentage = String(request).match(/\b(\d+(?:[.,]\d+)?)\s*%/);
    const titlePercentages = [...String(offer.name).matchAll(/\b(\d+(?:[.,]\d+)?)\s*%/g)];
    if (blockedForms || noMilk || plainPaper || plainFruit || unsuitable || missingConstraint) return 0;
    if (percentage && !titlePercentages.some(match => Number(match[1].replace(',', '.')) === Number(percentage[1].replace(',', '.')))) return 0;

    if (shampooBrand) {
      const modifiers = base.filter(word => !['head', 'shoulders'].includes(word));
      const product = full + ' ' + category;
      if (!modifiers.length && hairConditioner.test(title) && !title.includes('shampoo')) return 1;
      return modifiers.every(word => hasTerm(product, word)) ? grade : 1;
    }

    if (kind === 'shampoo' && (petCareForm.test(title + ' ' + category)
        || hairConditioner.test(title) && !title.includes('shampoo'))) return 0;
    if (kind === 'shampoo' && alternativeCareForm.test(title)) return 1;
    if (kind === 'antischuppenshampoo' && hasTerm(title, 'shampoo')
        && hasTerm(detail, 'anti schuppen') && !hasTerm(title, 'antischuppenshampoo')) return 1;
    if (kind === 'gemusebouillon' && /\b(?:rind|huhn|fleischsuppe)\b/.test(full) && !hasTerm(title, 'gemusebouillon')) return 1;
    if (words.some(word => /^(?:batterie|batterien|akku|akkus)$/.test(word))
        && words.some(word => /^(?:aa|aaa|lr6|lr03)$/.test(word) && !hasTerm(title, word))) {
      return /\b(?:batterie|batterien|akku|akkus)\b/.test(title) && words.some(word =>
        /^(?:aa|aaa|lr6|lr03)$/.test(word) && hasTerm(detail, word)) ? 1 : 0;
    }

    if (hasTerm(title, query) || (base.length && base.every(word => hasTerm(full, word))
        && base.some(word => hasTerm(title, word)))) {
      return query === 'spaghetti' && /linguine/.test(title) ? 1 : grade;
    }
    if ((query === 'brot' || query === 'brote') && breadForm(title)) return 1;
    const main = words.filter(word => !variantsOnly.test(word));
    if (main.length && main.every(word => hasTerm(title, word))) return 1;
    return 0;
  }

  function aliasQueries(value) {
    const parts = value.split(/\s+/);
    for (let width = Math.min(3, parts.length); width > 0; width--) {
      for (let i = 0; i <= parts.length - width; i++) {
        const fragment = fold(parts.slice(i, i + width).join(' '));
        const group = equivalents.find(candidate => candidate.keys.includes(fragment));
        if (group) {
          return group.words.filter(word => normal(word) !== normal(parts.slice(i, i + width).join(' ')))
            .map(word => [...parts.slice(0, i), word, ...parts.slice(i + width)].join(' '));
        }
      }
    }
    return [];
  }

  function queries(value) {
    const product = withoutQuantity(value);
    const expanded = product.replace(shampooHead, 'Head & Shoulders Shampoo');
    if (headShoulders.test(expanded)) {
      return [expanded.replace(headShoulders, 'Head & Shoulders'),
        expanded.replace(headShoulders, 'Head Shoulders'), 'Head'].filter(term => term.length <= 100);
    }
    const corrected = product.split(/\s+/).map(word => correctedWord(fold(word)) || word).join(' ');
    const normalized = fold(product);
    const aliases = aliasQueries(corrected);
    const variants = /^(?:brot|brote)$/.test(normalized) ? ['Ruchbrot', 'Halbweissbrot']
      : laundryQuery(normalized) && !aliases.length ? ['Waschmittel Caps', 'Waschmitteltabs'] : aliases;
    const shampooFallback = equivalents.some(group => group.keys[0] === 'antischuppenshampoo'
      && group.keys.includes(normalized)) ? 'Shampoo' : '';
    const broadened = corrected.replace(/\b(?:bio|frisch(?:e|er|es)?|schweizer|extra)\b/gi, ' ')
      .replace(/\s+/g, ' ').trim();
    const tail = product.split(/\s+/).slice(-2).join(' ');
    const plain = product.replace(/\s*[&+]\s*/g, ' ');
    const candidates = [product, corrected, variants[0], shampooFallback, plain, broadened, ...variants.slice(1), tail];
    const unique = new Map();
    for (const term of candidates) {
      if (term && term.length >= 2 && term.length <= 100) unique.set(term.toLowerCase(), term);
    }
    return [...unique.values()].slice(0, 3);
  }

  function pieceSize(offer, size) {
    if (size && size.unit === 'pcs') return size;
    const title = searchText(offer.name);
    const form = breadForm(title);
    if (!size || offer.weighed) return null;
    const count = (offer.name + ' ' + offer.size).match(/\b(\d+)\s*(?:stück|stk\.?|pcs)(?![a-z])/i);
    const multipack = (offer.size + ' ' + offer.name).match(/\b(\d+)\s*[x×]\s*\d+(?:[.,]\d+)?\s*(?:g|kg|ml|cl|dl|l)\b/i);
    const value = count ? Number(count[1]) : multipack ? Number(multipack[1]) : 0;
    if (value > 0) return { value, unit: 'pcs' };
    const singleRoll = size.unit === 'g' && form === 'roll' && size.value <= 100
      && !/\b(?:packung|mix|mini|frischback)\b/.test(title);
    const container = size.unit === 'ml' && /\b(?:flasche|dose|tetra ?pak|karton|[a-z]*shampoo|duschgel|duschcreme|shower gel|body wash|haarspulung|conditioner|mundspulung)\b/.test(title);
    if ((form === 'loaf' && size.unit === 'g') || singleRoll || container) return { value: 1, unit: 'pcs' };
    return null;
  }

  function calculate(offer, item) {
    const need = numberSize(item.amount, item.unit);
    if (!need || !Number.isSafeInteger(offer.cents) || offer.cents <= 0) return null;
    const pack = packSize(offer.size, offer.name);
    let size = need.unit === 'pcs' ? pieceSize(offer, pack) : pack;
    const isLaundry = laundryQuery(searchText(item.name));
    if (need.unit === 'wash' || (need.unit === 'pcs' && isLaundry)) {
      const title = offer.name + ' ' + offer.size;
      const loads = title.match(/\b(?:(\d+)\s*[x×]\s*)?(\d+)\s*(?:waschg(?:änge)?|wg|wl|waschladungen?|caps?|pods?|tabs?|kapseln?)(?![a-z])/i);
      const count = loads ? Number(loads[1] || 1) * Number(loads[2]) : 0;
      if (count > 0) size = { value: count, unit: need.unit };
      else if (isLaundry && size && ['pcs', 'wash'].includes(size.unit)) {
        size = { value: size.value, unit: need.unit };
      } else if (isLaundry && pack && pack.unit === 'wash' && need.unit === 'pcs') {
        size = { value: pack.value, unit: 'pcs' };
      } else if (isLaundry && need.unit === 'wash') {
        const pieces = pieceSize(offer, pack);
        if (pieces) size = { value: pieces.value, unit: 'wash' };
      }
    }
    if (need.unit !== 'pack' && (!size || size.unit !== need.unit)) return null;
    if (offer.weighed) {
      if (need.unit !== 'g' || !size || size.unit !== 'g') return null;
      return { packs: 0, cost: Math.round(need.value * offer.cents / size.value), size, estimated: true };
    }
    const packs = need.unit === 'pack' ? need.value : Math.ceil(need.value / size.value - 1e-10);
    const cost = packs * offer.cents;
    return Number.isSafeInteger(cost) ? { packs, cost, size } : null;
  }

  function choices(rows, item, shop, preferredKey) {
    const found = new Map();
    for (const offer of rows) {
      const key = shop + ':' + offer.id;
      const score = key === preferredKey ? 2 : relevance(offer, item.name);
      const rating = calculate(offer, item);
      if (!score || !rating) continue;
      if (!found.has(key)) found.set(key, { ...offer, shop, key, score });
    }
    const sorted = rank([...found.values()], item);
    const matches = sorted.filter(offer => offer.score === 2).slice(0, 10);
    const similar = sorted.filter(offer => offer.score === 1).slice(0, 6);
    const preferred = found.get(preferredKey);
    if (preferred && !matches.includes(preferred)) matches.push(preferred);
    return matches.concat(similar);
  }

  function rank(offers, item) {
    return offers.map(offer => ({ offer, calculation: calculate(offer, item) }))
      .filter(row => row.calculation)
      .sort((a, b) => b.offer.score - a.offer.score || a.calculation.cost - b.calculation.cost
        || a.calculation.packs - b.calculation.packs || a.offer.shop - b.offer.shop
        || a.offer.name.localeCompare(b.offer.name, 'de-CH'))
      .map(row => row.offer);
  }

  function autoOffer(item) {
    const offers = rank(item.offers, item).filter(offer => offer.score === 2);
    return offers.find(offer => !offer.saved) || offers[0] || null;
  }

  return { shops, categories, units, normal, categoryFor, numberSize, packSize, relevance, queries, withoutQuantity,
    calculate, choices, rank, autoOffer };
})();

if (typeof module !== 'undefined') module.exports = Planner;
