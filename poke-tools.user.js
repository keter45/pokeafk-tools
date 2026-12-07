// ==UserScript==
// @name         PokeAFK Tools
// @namespace    pokeafk-tools
// @version      2.8.4
// @description  Ferramentas para o pokeAFK só de leitura: filtros e base de preços no mercado, tiers no mapa e na ficha, recomendações de builds, potencial no PC, monitor de contas e widget do OBS para lives. Não clica nem aperta teclas no jogo.
// @homepageURL  https://github.com/keter45/pokeafk-tools
// @supportURL   https://github.com/keter45/pokeafk-tools/issues
// @updateURL    https://raw.githubusercontent.com/keter45/pokeafk-tools/main/poke-tools.user.js
// @downloadURL  https://raw.githubusercontent.com/keter45/pokeafk-tools/main/poke-tools.user.js
// @match        https://pokeafk.io/*
// @run-at       document-idle
// @sandbox      JavaScript
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_addValueChangeListener
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @grant        GM_openInTab
// @connect      127.0.0.1
// @noframes
// ==/UserScript==

// Gerado por build-userscript.mjs a partir de src/. Não edite este arquivo: edite src/ e rode
// node scripts/build-userscript.mjs.
(() => {
  'use strict';

  // ==== src/settings.js ====
  // ---- Módulos ----
  // Each part of the script can be turned off in the userscript manager's menu. The choice lives in
  // the manager's storage (shared by every tab and container) and applies on the next page load.
  const MODULES = {
    tiers: 'Tiers, filtros do mercado e ficha',
    monitor: 'Monitor de contas',
    obs: 'Widget do OBS (live)',
  };
  // Modules that start off until the player turns them on.
  const MODULE_DEFAULTS = { obs: false };
  const MODULES_KEY = 'modules';
  const hasModuleStore = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';

  function readModules() {
    let saved = {};
    try {
      saved = (hasModuleStore ? GM_getValue(MODULES_KEY, {}) : {}) || {};
    } catch {}
    return Object.fromEntries(Object.keys(MODULES).map(id => [id, typeof saved[id] === 'boolean' ? saved[id] : MODULE_DEFAULTS[id] !== false]));
  }

  const enabledModules = readModules();
  const moduleEnabled = id => enabledModules[id] === true;

  if (hasModuleStore && typeof GM_registerMenuCommand === 'function') {
    for (const [id, label] of Object.entries(MODULES)) {
      const on = moduleEnabled(id);
      GM_registerMenuCommand(`${on ? '✅' : '⬜'} ${label}`, () => {
        const next = { ...readModules(), [id]: !on };
        GM_setValue(MODULES_KEY, next);
        const verb = on ? 'desligado' : 'ligado';
        if (confirm(`${label}: ${verb}. Recarregar a página para aplicar?`)) location.reload();
      });
    }
  }

  // Lets the old separate scripts know this one is installed, so they stay quiet.
  document.documentElement.dataset.pokeTools = '';

  // ==== src/data/guide.js ====
  // Gerado por build-data.mjs a partir de pokepedia-data.json e competitive-data.json. Não edite à mão.
  const MARKET_GUIDE = /* GUIDE_DATA_START */ {
    "sourceUrl": "https://pokeafk.io/pokepedia/",
    "competitiveSources": {"gen3Sets":"https://data.pkmn.cc/sets/gen3.json","gen2Sets":"https://data.pkmn.cc/sets/gen2.json","gen1Sets":"https://data.pkmn.cc/sets/gen1.json","gen3Tiers":"https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/mods/gen3/formats-data.ts","gen3Random":"https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/random-battles/gen3/sets.json"},
    "tierThresholds": {"pve":{"S":66.7,"A":53,"B":38.7,"C":25.8,"D":0},"pvp":{"S":73.4,"A":62.3,"B":53.2,"C":34.2,"D":0},"boss":{"S":61.7,"A":43.9,"B":35.8,"C":24.1,"D":0},"general":{"S":62.4,"A":53.7,"B":44,"C":29.4,"D":0}},
    "missingProfiles": [],
    "huntWild": {"hp":255,"def":160,"spd":160,"hunts":28},
    "species": {
      "1": {"name":"Bulbasaur","finals":[3],"variants":["3-mega"]},
      "2": {"name":"Ivysaur","finals":[3],"variants":["3-mega"]},
      "3": {"name":"Venusaur","finals":[3],"variants":["3-mega"]},
      "4": {"name":"Charmander","finals":[6],"variants":["6-mega-x","6-mega-y"]},
      "5": {"name":"Charmeleon","finals":[6],"variants":["6-mega-x","6-mega-y"]},
      "6": {"name":"Charizard","finals":[6],"variants":["6-mega-x","6-mega-y"]},
      "7": {"name":"Squirtle","finals":[9],"variants":["9-mega"]},
      "8": {"name":"Wartortle","finals":[9],"variants":["9-mega"]},
      "9": {"name":"Blastoise","finals":[9],"variants":["9-mega"]},
      "10": {"name":"Caterpie","finals":[12]},
      "11": {"name":"Metapod","finals":[12]},
      "12": {"name":"Butterfree","finals":[12]},
      "13": {"name":"Weedle","finals":[15],"variants":["15-mega"]},
      "14": {"name":"Kakuna","finals":[15],"variants":["15-mega"]},
      "15": {"name":"Beedrill","finals":[15],"variants":["15-mega"]},
      "16": {"name":"Pidgey","finals":[18],"variants":["18-mega"]},
      "17": {"name":"Pidgeotto","finals":[18],"variants":["18-mega"]},
      "18": {"name":"Pidgeot","finals":[18],"variants":["18-mega"]},
      "19": {"name":"Rattata","finals":[20]},
      "20": {"name":"Raticate","finals":[20]},
      "21": {"name":"Spearow","finals":[22]},
      "22": {"name":"Fearow","finals":[22]},
      "23": {"name":"Ekans","finals":[24]},
      "24": {"name":"Arbok","finals":[24]},
      "25": {"name":"Pikachu","finals":[26]},
      "26": {"name":"Raichu","finals":[26]},
      "27": {"name":"Sandshrew","finals":[28]},
      "28": {"name":"Sandslash","finals":[28]},
      "29": {"name":"Nidoran♀","finals":[31]},
      "30": {"name":"Nidorina","finals":[31]},
      "31": {"name":"Nidoqueen","finals":[31]},
      "32": {"name":"Nidoran♂","finals":[34]},
      "33": {"name":"Nidorino","finals":[34]},
      "34": {"name":"Nidoking","finals":[34]},
      "35": {"name":"Clefairy","finals":[36]},
      "36": {"name":"Clefable","finals":[36]},
      "37": {"name":"Vulpix","finals":[38]},
      "38": {"name":"Ninetales","finals":[38]},
      "39": {"name":"Jigglypuff","finals":[40]},
      "40": {"name":"Wigglytuff","finals":[40]},
      "41": {"name":"Zubat","finals":[169]},
      "42": {"name":"Golbat","finals":[169]},
      "43": {"name":"Oddish","finals":[45,182]},
      "44": {"name":"Gloom","finals":[45,182]},
      "45": {"name":"Vileplume","finals":[45]},
      "46": {"name":"Paras","finals":[47]},
      "47": {"name":"Parasect","finals":[47]},
      "48": {"name":"Venonat","finals":[49]},
      "49": {"name":"Venomoth","finals":[49]},
      "50": {"name":"Diglett","finals":[51]},
      "51": {"name":"Dugtrio","finals":[51]},
      "52": {"name":"Meowth","finals":[53]},
      "53": {"name":"Persian","finals":[53]},
      "54": {"name":"Psyduck","finals":[55]},
      "55": {"name":"Golduck","finals":[55]},
      "56": {"name":"Mankey","finals":[57]},
      "57": {"name":"Primeape","finals":[57]},
      "58": {"name":"Growlithe","finals":[59]},
      "59": {"name":"Arcanine","finals":[59]},
      "60": {"name":"Poliwag","finals":[62,186]},
      "61": {"name":"Poliwhirl","finals":[62,186]},
      "62": {"name":"Poliwrath","finals":[62]},
      "63": {"name":"Abra","finals":[65],"variants":["65-mega"]},
      "64": {"name":"Kadabra","finals":[65],"variants":["65-mega"]},
      "65": {"name":"Alakazam","finals":[65],"variants":["65-mega"]},
      "66": {"name":"Machop","finals":[68]},
      "67": {"name":"Machoke","finals":[68]},
      "68": {"name":"Machamp","finals":[68]},
      "69": {"name":"Bellsprout","finals":[71]},
      "70": {"name":"Weepinbell","finals":[71]},
      "71": {"name":"Victreebel","finals":[71]},
      "72": {"name":"Tentacool","finals":[73]},
      "73": {"name":"Tentacruel","finals":[73]},
      "74": {"name":"Geodude","finals":[76]},
      "75": {"name":"Graveler","finals":[76]},
      "76": {"name":"Golem","finals":[76]},
      "77": {"name":"Ponyta","finals":[78]},
      "78": {"name":"Rapidash","finals":[78]},
      "79": {"name":"Slowpoke","finals":[80,199],"variants":["80-mega"]},
      "80": {"name":"Slowbro","finals":[80],"variants":["80-mega"]},
      "81": {"name":"Magnemite","finals":[82]},
      "82": {"name":"Magneton","finals":[82]},
      "83": {"name":"Farfetch'd","finals":[83]},
      "84": {"name":"Doduo","finals":[85]},
      "85": {"name":"Dodrio","finals":[85]},
      "86": {"name":"Seel","finals":[87]},
      "87": {"name":"Dewgong","finals":[87]},
      "88": {"name":"Grimer","finals":[89]},
      "89": {"name":"Muk","finals":[89]},
      "90": {"name":"Shellder","finals":[91]},
      "91": {"name":"Cloyster","finals":[91]},
      "92": {"name":"Gastly","finals":[94],"variants":["94-mega"]},
      "93": {"name":"Haunter","finals":[94],"variants":["94-mega"]},
      "94": {"name":"Gengar","finals":[94],"variants":["94-mega"]},
      "95": {"name":"Onix","finals":[208],"variants":["208-mega"]},
      "96": {"name":"Drowzee","finals":[97]},
      "97": {"name":"Hypno","finals":[97]},
      "98": {"name":"Krabby","finals":[99]},
      "99": {"name":"Kingler","finals":[99]},
      "100": {"name":"Voltorb","finals":[101]},
      "101": {"name":"Electrode","finals":[101]},
      "102": {"name":"Exeggcute","finals":[103]},
      "103": {"name":"Exeggutor","finals":[103]},
      "104": {"name":"Cubone","finals":[105]},
      "105": {"name":"Marowak","finals":[105]},
      "106": {"name":"Hitmonlee","finals":[106]},
      "107": {"name":"Hitmonchan","finals":[107]},
      "108": {"name":"Lickitung","finals":[108]},
      "109": {"name":"Koffing","finals":[110]},
      "110": {"name":"Weezing","finals":[110]},
      "111": {"name":"Rhyhorn","finals":[112]},
      "112": {"name":"Rhydon","finals":[112]},
      "113": {"name":"Chansey","finals":[242]},
      "114": {"name":"Tangela","finals":[114]},
      "115": {"name":"Kangaskhan","finals":[115],"variants":["115-mega"]},
      "116": {"name":"Horsea","finals":[230]},
      "117": {"name":"Seadra","finals":[230]},
      "118": {"name":"Goldeen","finals":[119]},
      "119": {"name":"Seaking","finals":[119]},
      "120": {"name":"Staryu","finals":[121]},
      "121": {"name":"Starmie","finals":[121]},
      "122": {"name":"Mr. Mime","finals":[122]},
      "123": {"name":"Scyther","finals":[212],"variants":["212-mega"]},
      "124": {"name":"Jynx","finals":[124]},
      "125": {"name":"Electabuzz","finals":[125]},
      "126": {"name":"Magmar","finals":[126]},
      "127": {"name":"Pinsir","finals":[127],"variants":["127-mega"]},
      "128": {"name":"Tauros","finals":[128]},
      "129": {"name":"Magikarp","finals":[130],"variants":["130-mega"]},
      "130": {"name":"Gyarados","finals":[130],"variants":["130-mega"]},
      "131": {"name":"Lapras","finals":[131]},
      "132": {"name":"Ditto","finals":[132]},
      "133": {"name":"Eevee","finals":[135,134,136,196,197]},
      "134": {"name":"Vaporeon","finals":[134]},
      "135": {"name":"Jolteon","finals":[135]},
      "136": {"name":"Flareon","finals":[136]},
      "137": {"name":"Porygon","finals":[233]},
      "138": {"name":"Omanyte","finals":[139]},
      "139": {"name":"Omastar","finals":[139]},
      "140": {"name":"Kabuto","finals":[141]},
      "141": {"name":"Kabutops","finals":[141]},
      "142": {"name":"Aerodactyl","finals":[142],"variants":["142-mega"]},
      "143": {"name":"Snorlax","finals":[143]},
      "144": {"name":"Articuno","finals":[144]},
      "145": {"name":"Zapdos","finals":[145]},
      "146": {"name":"Moltres","finals":[146]},
      "147": {"name":"Dratini","finals":[149]},
      "148": {"name":"Dragonair","finals":[149]},
      "149": {"name":"Dragonite","finals":[149]},
      "150": {"name":"Mewtwo","finals":[150]},
      "151": {"name":"Mew","finals":[151]},
      "152": {"name":"Chikorita","finals":[154]},
      "153": {"name":"Bayleef","finals":[154]},
      "154": {"name":"Meganium","finals":[154]},
      "155": {"name":"Cyndaquil","finals":[157]},
      "156": {"name":"Quilava","finals":[157]},
      "157": {"name":"Typhlosion","finals":[157]},
      "158": {"name":"Totodile","finals":[160]},
      "159": {"name":"Croconaw","finals":[160]},
      "160": {"name":"Feraligatr","finals":[160]},
      "161": {"name":"Sentret","finals":[162]},
      "162": {"name":"Furret","finals":[162]},
      "163": {"name":"Hoothoot","finals":[164]},
      "164": {"name":"Noctowl","finals":[164]},
      "165": {"name":"Ledyba","finals":[166]},
      "166": {"name":"Ledian","finals":[166]},
      "167": {"name":"Spinarak","finals":[168]},
      "168": {"name":"Ariados","finals":[168]},
      "169": {"name":"Crobat","finals":[169]},
      "170": {"name":"Chinchou","finals":[171]},
      "171": {"name":"Lanturn","finals":[171]},
      "172": {"name":"Pichu","finals":[26]},
      "173": {"name":"Cleffa","finals":[36]},
      "174": {"name":"Igglybuff","finals":[40]},
      "175": {"name":"Togepi","finals":[176]},
      "176": {"name":"Togetic","finals":[176]},
      "177": {"name":"Natu","finals":[178]},
      "178": {"name":"Xatu","finals":[178]},
      "179": {"name":"Mareep","finals":[181],"variants":["181-mega"]},
      "180": {"name":"Flaaffy","finals":[181],"variants":["181-mega"]},
      "181": {"name":"Ampharos","finals":[181],"variants":["181-mega"]},
      "182": {"name":"Bellossom","finals":[182]},
      "183": {"name":"Marill","finals":[184]},
      "184": {"name":"Azumarill","finals":[184]},
      "185": {"name":"Sudowoodo","finals":[185]},
      "186": {"name":"Politoed","finals":[186]},
      "187": {"name":"Hoppip","finals":[189]},
      "188": {"name":"Skiploom","finals":[189]},
      "189": {"name":"Jumpluff","finals":[189]},
      "190": {"name":"Aipom","finals":[190]},
      "191": {"name":"Sunkern","finals":[192]},
      "192": {"name":"Sunflora","finals":[192]},
      "193": {"name":"Yanma","finals":[193]},
      "194": {"name":"Wooper","finals":[195]},
      "195": {"name":"Quagsire","finals":[195]},
      "196": {"name":"Espeon","finals":[196]},
      "197": {"name":"Umbreon","finals":[197]},
      "198": {"name":"Murkrow","finals":[198]},
      "199": {"name":"Slowking","finals":[199]},
      "200": {"name":"Misdreavus","finals":[200]},
      "201": {"name":"Unown","finals":[201]},
      "202": {"name":"Wobbuffet","finals":[202]},
      "203": {"name":"Girafarig","finals":[203]},
      "204": {"name":"Pineco","finals":[205]},
      "205": {"name":"Forretress","finals":[205]},
      "206": {"name":"Dunsparce","finals":[206]},
      "207": {"name":"Gligar","finals":[207]},
      "208": {"name":"Steelix","finals":[208],"variants":["208-mega"]},
      "209": {"name":"Snubbull","finals":[210]},
      "210": {"name":"Granbull","finals":[210]},
      "211": {"name":"Qwilfish","finals":[211]},
      "212": {"name":"Scizor","finals":[212],"variants":["212-mega"]},
      "213": {"name":"Shuckle","finals":[213]},
      "214": {"name":"Heracross","finals":[214],"variants":["214-mega"]},
      "215": {"name":"Sneasel","finals":[215]},
      "216": {"name":"Teddiursa","finals":[217]},
      "217": {"name":"Ursaring","finals":[217]},
      "218": {"name":"Slugma","finals":[219]},
      "219": {"name":"Magcargo","finals":[219]},
      "220": {"name":"Swinub","finals":[221]},
      "221": {"name":"Piloswine","finals":[221]},
      "222": {"name":"Corsola","finals":[222]},
      "223": {"name":"Remoraid","finals":[224]},
      "224": {"name":"Octillery","finals":[224]},
      "225": {"name":"Delibird","finals":[225]},
      "226": {"name":"Mantine","finals":[226]},
      "227": {"name":"Skarmory","finals":[227]},
      "228": {"name":"Houndour","finals":[229],"variants":["229-mega"]},
      "229": {"name":"Houndoom","finals":[229],"variants":["229-mega"]},
      "230": {"name":"Kingdra","finals":[230]},
      "231": {"name":"Phanpy","finals":[232]},
      "232": {"name":"Donphan","finals":[232]},
      "233": {"name":"Porygon2","finals":[233]},
      "234": {"name":"Stantler","finals":[234]},
      "235": {"name":"Smeargle","finals":[235]},
      "236": {"name":"Tyrogue","finals":[107,106,237]},
      "237": {"name":"Hitmontop","finals":[237]},
      "238": {"name":"Smoochum","finals":[124]},
      "239": {"name":"Elekid","finals":[125]},
      "240": {"name":"Magby","finals":[126]},
      "241": {"name":"Miltank","finals":[241]},
      "242": {"name":"Blissey","finals":[242]},
      "243": {"name":"Raikou","finals":[243]},
      "244": {"name":"Entei","finals":[244]},
      "245": {"name":"Suicune","finals":[245]},
      "246": {"name":"Larvitar","finals":[248],"variants":["248-mega"]},
      "247": {"name":"Pupitar","finals":[248],"variants":["248-mega"]},
      "248": {"name":"Tyranitar","finals":[248],"variants":["248-mega"]},
      "249": {"name":"Lugia","finals":[249]},
      "250": {"name":"Ho-Oh","finals":[250]},
      "251": {"name":"Celebi","finals":[251]},
      "252": {"name":"Treecko","finals":[254],"variants":["254-mega"]},
      "253": {"name":"Grovyle","finals":[254],"variants":["254-mega"]},
      "254": {"name":"Sceptile","finals":[254],"variants":["254-mega"]},
      "255": {"name":"Torchic","finals":[257],"variants":["257-mega"]},
      "256": {"name":"Combusken","finals":[257],"variants":["257-mega"]},
      "257": {"name":"Blaziken","finals":[257],"variants":["257-mega"]},
      "258": {"name":"Mudkip","finals":[260],"variants":["260-mega"]},
      "259": {"name":"Marshtomp","finals":[260],"variants":["260-mega"]},
      "260": {"name":"Swampert","finals":[260],"variants":["260-mega"]},
      "261": {"name":"Poochyena","finals":[262]},
      "262": {"name":"Mightyena","finals":[262]},
      "263": {"name":"Zigzagoon","finals":[264]},
      "264": {"name":"Linoone","finals":[264]},
      "265": {"name":"Wurmple","finals":[267,269]},
      "266": {"name":"Silcoon","finals":[267]},
      "267": {"name":"Beautifly","finals":[267]},
      "268": {"name":"Cascoon","finals":[269]},
      "269": {"name":"Dustox","finals":[269]},
      "270": {"name":"Lotad","finals":[272]},
      "271": {"name":"Lombre","finals":[272]},
      "272": {"name":"Ludicolo","finals":[272]},
      "273": {"name":"Seedot","finals":[275]},
      "274": {"name":"Nuzleaf","finals":[275]},
      "275": {"name":"Shiftry","finals":[275]},
      "276": {"name":"Taillow","finals":[277]},
      "277": {"name":"Swellow","finals":[277]},
      "278": {"name":"Wingull","finals":[279]},
      "279": {"name":"Pelipper","finals":[279]},
      "280": {"name":"Ralts","finals":[282],"variants":["282-mega"]},
      "281": {"name":"Kirlia","finals":[282],"variants":["282-mega"]},
      "282": {"name":"Gardevoir","finals":[282],"variants":["282-mega"]},
      "283": {"name":"Surskit","finals":[284]},
      "284": {"name":"Masquerain","finals":[284]},
      "285": {"name":"Shroomish","finals":[286]},
      "286": {"name":"Breloom","finals":[286]},
      "287": {"name":"Slakoth","finals":[289]},
      "288": {"name":"Vigoroth","finals":[289]},
      "289": {"name":"Slaking","finals":[289]},
      "290": {"name":"Nincada","finals":[291,292]},
      "291": {"name":"Ninjask","finals":[291]},
      "292": {"name":"Shedinja","finals":[292]},
      "293": {"name":"Whismur","finals":[295]},
      "294": {"name":"Loudred","finals":[295]},
      "295": {"name":"Exploud","finals":[295]},
      "296": {"name":"Makuhita","finals":[297]},
      "297": {"name":"Hariyama","finals":[297]},
      "298": {"name":"Azurill","finals":[184]},
      "299": {"name":"Nosepass","finals":[299]},
      "300": {"name":"Skitty","finals":[301]},
      "301": {"name":"Delcatty","finals":[301]},
      "302": {"name":"Sableye","finals":[302],"variants":["302-mega"]},
      "303": {"name":"Mawile","finals":[303],"variants":["303-mega"]},
      "304": {"name":"Aron","finals":[306],"variants":["306-mega"]},
      "305": {"name":"Lairon","finals":[306],"variants":["306-mega"]},
      "306": {"name":"Aggron","finals":[306],"variants":["306-mega"]},
      "307": {"name":"Meditite","finals":[308],"variants":["308-mega"]},
      "308": {"name":"Medicham","finals":[308],"variants":["308-mega"]},
      "309": {"name":"Electrike","finals":[310],"variants":["310-mega"]},
      "310": {"name":"Manectric","finals":[310],"variants":["310-mega"]},
      "311": {"name":"Plusle","finals":[311]},
      "312": {"name":"Minun","finals":[312]},
      "313": {"name":"Volbeat","finals":[313]},
      "314": {"name":"Illumise","finals":[314]},
      "315": {"name":"Roselia","finals":[315]},
      "316": {"name":"Gulpin","finals":[317]},
      "317": {"name":"Swalot","finals":[317]},
      "318": {"name":"Carvanha","finals":[319],"variants":["319-mega"]},
      "319": {"name":"Sharpedo","finals":[319],"variants":["319-mega"]},
      "320": {"name":"Wailmer","finals":[321]},
      "321": {"name":"Wailord","finals":[321]},
      "322": {"name":"Numel","finals":[323],"variants":["323-mega"]},
      "323": {"name":"Camerupt","finals":[323],"variants":["323-mega"]},
      "324": {"name":"Torkoal","finals":[324]},
      "325": {"name":"Spoink","finals":[326]},
      "326": {"name":"Grumpig","finals":[326]},
      "327": {"name":"Spinda","finals":[327]},
      "328": {"name":"Trapinch","finals":[330]},
      "329": {"name":"Vibrava","finals":[330]},
      "330": {"name":"Flygon","finals":[330]},
      "331": {"name":"Cacnea","finals":[332]},
      "332": {"name":"Cacturne","finals":[332]},
      "333": {"name":"Swablu","finals":[334],"variants":["334-mega"]},
      "334": {"name":"Altaria","finals":[334],"variants":["334-mega"]},
      "335": {"name":"Zangoose","finals":[335]},
      "336": {"name":"Seviper","finals":[336]},
      "337": {"name":"Lunatone","finals":[337]},
      "338": {"name":"Solrock","finals":[338]},
      "339": {"name":"Barboach","finals":[340]},
      "340": {"name":"Whiscash","finals":[340]},
      "341": {"name":"Corphish","finals":[342]},
      "342": {"name":"Crawdaunt","finals":[342]},
      "343": {"name":"Baltoy","finals":[344]},
      "344": {"name":"Claydol","finals":[344]},
      "345": {"name":"Lileep","finals":[346]},
      "346": {"name":"Cradily","finals":[346]},
      "347": {"name":"Anorith","finals":[348]},
      "348": {"name":"Armaldo","finals":[348]},
      "349": {"name":"Feebas","finals":[350]},
      "350": {"name":"Milotic","finals":[350]},
      "351": {"name":"Castform","finals":[351]},
      "352": {"name":"Kecleon","finals":[352]},
      "353": {"name":"Shuppet","finals":[354],"variants":["354-mega"]},
      "354": {"name":"Banette","finals":[354],"variants":["354-mega"]},
      "355": {"name":"Duskull","finals":[356]},
      "356": {"name":"Dusclops","finals":[356]},
      "357": {"name":"Tropius","finals":[357]},
      "358": {"name":"Chimecho","finals":[358]},
      "359": {"name":"Absol","finals":[359],"variants":["359-mega"]},
      "360": {"name":"Wynaut","finals":[202]},
      "361": {"name":"Snorunt","finals":[362],"variants":["362-mega"]},
      "362": {"name":"Glalie","finals":[362],"variants":["362-mega"]},
      "363": {"name":"Spheal","finals":[365]},
      "364": {"name":"Sealeo","finals":[365]},
      "365": {"name":"Walrein","finals":[365]},
      "366": {"name":"Clamperl","finals":[367,368]},
      "367": {"name":"Huntail","finals":[367]},
      "368": {"name":"Gorebyss","finals":[368]},
      "369": {"name":"Relicanth","finals":[369]},
      "370": {"name":"Luvdisc","finals":[370]},
      "371": {"name":"Bagon","finals":[373],"variants":["373-mega"]},
      "372": {"name":"Shelgon","finals":[373],"variants":["373-mega"]},
      "373": {"name":"Salamence","finals":[373],"variants":["373-mega"]},
      "374": {"name":"Beldum","finals":[376],"variants":["376-mega"]},
      "375": {"name":"Metang","finals":[376],"variants":["376-mega"]},
      "376": {"name":"Metagross","finals":[376],"variants":["376-mega"]},
      "377": {"name":"Regirock","finals":[377]},
      "378": {"name":"Regice","finals":[378]},
      "379": {"name":"Registeel","finals":[379]},
      "380": {"name":"Latias","finals":[380]},
      "381": {"name":"Latios","finals":[381]},
      "382": {"name":"Kyogre","finals":[382]},
      "383": {"name":"Groudon","finals":[383]},
      "384": {"name":"Rayquaza","finals":[384]},
      "385": {"name":"Jirachi","finals":[385]},
      "386": {"name":"Deoxys","finals":[386]}
    },
    "profiles": {
      "3": {"id":3,"name":"Venusaur","types":["grass","poison"],"stats":{"hp":80,"atk":82,"def":83,"spa":100,"spd":100,"spe":80},"pve":{"tier":"A","score":54.7,"role":"special","priority":["spa"],"natures":["Bold","Brave","Calm"],"moves":["SolarBeam","Energy Ball","Growth","Sludge Bomb"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Remoraid · Whirl Islands (2.497 abates/h, 1.026.195 XP/h); Nv. 150 em Donphan · Rota 43 (1.896 abates/h, 1.869.297 XP/h); Nv. 300 em Nightmare Steelix (898 abates/h, 1.854.755 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.797 abates/h, 7.008.329 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":76.2,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Calm","Modest"],"moves":["Energy Ball","Sludge Bomb","Synthesis","Leech Seed"],"note":"Duelo de referência: 76,6/100 (perfil especial). Gen 3: UUBL; set \"Disabler\" com 4/4 golpes por nível.","smogon":{"tier":"UUBL","covered":4,"slots":4}},"boss":{"tier":"A","score":56.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Energy Ball","SolarBeam","Sludge Bomb","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 139,4, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":62.5}},
      "6": {"id":6,"name":"Charizard","types":["fire","flying"],"stats":{"hp":78,"atk":84,"def":78,"spa":109,"spd":85,"spe":100},"pve":{"tier":"S","score":76.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Fire Spin","Growl"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (2.035 abates/h, 1.111.228 XP/h); Nv. 150 em Forretress · Rota 43 (2.704 abates/h, 1.719.565 XP/h); Nv. 300 em Nightmare Steelix (2.035 abates/h, 4.202.723 XP/h); Nv. 520 em Mega Scizor · Relic Forest (2.336 abates/h, 8.676.813 XP/h).","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["bug","flying"]}]},"pvp":{"tier":"B","score":56.4,"role":"special","priority":["spa","hp","def"],"natures":["Bold","Relaxed","Calm"],"moves":["Ember","Flamethrower","Scary Face","Dragon Rage"],"note":"Duelo de referência: 62,3/100 (perfil especial). Gen 3: OU; set \"Mixed Attacker\" com 0/4 golpes por nível (faltam Fire Blast, Hidden Power Grass, Substitute / Dragon Claw, Focus Punch / Beat Up).","smogon":{"tier":"OU","covered":0,"slots":4}},"boss":{"tier":"C","score":35.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Fire Spin","Growl"],"note":"Dano estimado por segundo contra um alvo só (boss): 87."},"general":{"tier":"A","score":56}},
      "9": {"id":9,"name":"Blastoise","types":["water"],"stats":{"hp":79,"atk":83,"def":100,"spa":85,"spd":105,"spe":78},"pve":{"tier":"A","score":57.5,"role":"special","priority":["spa"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Water Gun","Hydro Pump","Rain Dance"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.876 abates/h, 1.181.999 XP/h); Nv. 150 em Pupitar · Ice Path (2.621 abates/h, 2.020.566 XP/h); Nv. 300 em Nightmare Steelix (1.944 abates/h, 4.013.398 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (839 abates/h, 3.114.984 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"A","score":63,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Brave","Quiet"],"moves":["Rain Dance","Surf","Protect","Hydro Pump"],"note":"Duelo de referência: 66,7/100 (perfil especial). Gen 3: UU; set \"Standard\" com 2/4 golpes por nível (faltam Ice Beam, Rest).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":44,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Skull Bash","Surf","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 108,3, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":54.8}},
      "12": {"id":12,"name":"Butterfree","types":["bug","flying"],"stats":{"hp":60,"atk":45,"def":50,"spa":80,"spd":80,"spe":70},"pve":{"tier":"C","score":26.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Psybeam","Confusion","Silver Wind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (2.149 abates/h, 883.349 XP/h); Nv. 150 em Meganium · National Park (580 abates/h, 676.044 XP/h); Nv. 300 em Salamence · Meteor Falls (440 abates/h, 911.135 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (759 abates/h, 2.932.865 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["grass"]}]},"pvp":{"tier":"D","score":29.4,"role":"special","priority":["spa","spe"],"natures":["Modest","Timid","Quiet"],"moves":["Gust","Psybeam","Stun Spore","Silver Wind"],"note":"Duelo de referência: 31,9/100 (perfil especial). Gen 3: ZU; set \"Double Powder\" com 2/4 golpes por nível (faltam Psychic, Hidden Power Fire).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":21.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Psybeam","Confusion","Silver Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 53,7."},"general":{"tier":"D","score":26}},
      "15": {"id":15,"name":"Beedrill","types":["bug","poison"],"stats":{"hp":65,"atk":80,"def":40,"spa":45,"spd":80,"spe":75},"pve":{"tier":"C","score":25.8,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Pin Missile","Twineedle","Fury Attack","Rage"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.228 abates/h, 915.846 XP/h); Nv. 150 em Girafarig · Rota 43 (997 abates/h, 795.556 XP/h); Nv. 300 em Metagross · Victory Road (280 abates/h, 556.629 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (799 abates/h, 3.086.505 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["psychic","steel"]},{"types":["normal","psychic"]}]},"pvp":{"tier":"C","score":40.3,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Impish","Careful"],"moves":["Twineedle","Pursuit","Harden","Agility"],"note":"Duelo de referência: 45,8/100 (perfil físico). Gen 3: ZU; set \"Choice Band\" com 1/4 golpes por nível (faltam Sludge Bomb, Hidden Power Bug / Hidden Power Rock, Brick Break).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"C","score":24.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Twineedle","Cut","Pin Missile","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 61,3, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":30.3}},
      "18": {"id":18,"name":"Pidgeot","types":["normal","flying"],"stats":{"hp":83,"atk":80,"def":75,"spa":70,"spd":70,"spe":91},"pve":{"tier":"B","score":39.7,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Gust","Quick Attack","Fly","Whirlwind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.623 abates/h, 1.147.621 XP/h); Nv. 150 em Jumpluff · Rota 43 (1.076 abates/h, 1.007.755 XP/h); Nv. 300 em Salamence · Meteor Falls (719 abates/h, 1.489.886 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.496 abates/h, 4.417.513 XP/h). Usa dano físico e especial.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"B","score":55,"role":"mixed","priority":["atk","spa","hp","spd"],"natures":["Gentle","Sassy","Brave"],"moves":["Quick Attack","Tackle","Agility","Gust"],"note":"Duelo de referência: 61,9/100 (perfil misto). Gen 3: NU; set \"All-out Attacker\" com 1/4 golpes por nível (faltam Double-Edge, Aerial Ace / Hidden Power Flying, Hidden Power Ground / Return / Toxic / Facade).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"B","score":38.9,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Quick Attack","Wing Attack","Tackle","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 95,6, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":44.5}},
      "20": {"id":20,"name":"Raticate","types":["normal"],"stats":{"hp":55,"atk":81,"def":60,"spa":50,"spd":70,"spe":97},"pve":{"tier":"C","score":33,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Quick Attack","Tackle","Hyper Fang","Strength"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.531 abates/h, 1.040.253 XP/h); Nv. 150 em Houndoom · Rota 43 (977 abates/h, 1.025.114 XP/h); Nv. 300 em Salamence · Meteor Falls (620 abates/h, 1.283.435 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.056 abates/h, 3.118.101 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":40.1,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Adamant","Relaxed"],"moves":["Quick Attack","Hyper Fang","Tail Whip","Pursuit"],"note":"Duelo de referência: 42,9/100 (perfil físico). Gen 3: NU; set \"Choice Band\" com 1/4 golpes por nível (faltam Double-Edge / Return, Shadow Ball, Hidden Power Ground).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"B","score":41.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Quick Attack","Tackle","Hyper Fang","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 102,3."},"general":{"tier":"C","score":38.2}},
      "22": {"id":22,"name":"Fearow","types":["normal","flying"],"stats":{"hp":65,"atk":90,"def":65,"spa":61,"spd":61,"spe":100},"pve":{"tier":"B","score":51.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Drill Peck","Peck","Aerial Ace","Agility"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (2.470 abates/h, 1.746.053 XP/h); Nv. 150 em Jumpluff · Rota 43 (1.421 abates/h, 1.331.945 XP/h); Nv. 300 em Salamence · Meteor Falls (719 abates/h, 1.489.886 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.035 abates/h, 6.009.996 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"B","score":57.6,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Brave","Impish"],"moves":["Drill Peck","Fury Attack","Leer","Agility"],"note":"Duelo de referência: 63,1/100 (perfil físico). Gen 3: RUBL; set \"Choice Band\" com 1/4 golpes por nível (faltam Quick Attack, Return, Hidden Power Ground).","smogon":{"tier":"RUBL","covered":1,"slots":4}},"boss":{"tier":"A","score":49.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Drill Peck","Fury Attack","Aerial Ace","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 122,4, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":53}},
      "24": {"id":24,"name":"Arbok","types":["poison"],"stats":{"hp":60,"atk":85,"def":69,"spa":65,"spd":79,"spe":80},"pve":{"tier":"D","score":19.7,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Bite","Strength","Poison Sting","Wrap"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.990 abates/h, 817.894 XP/h); Nv. 150 em Xatu · Rota 43 (600 abates/h, 527.189 XP/h); Nv. 300 em Salamence · Meteor Falls (360 abates/h, 745.521 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (540 abates/h, 1.594.202 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"C","score":47.9,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Gentle","Adamant"],"moves":["Bite","Strength","Glare","Screech"],"note":"Duelo de referência: 51,6/100 (perfil físico). Gen 3: PU; set \"Offensive\" com 2/4 golpes por nível (faltam Sludge Bomb, Earthquake).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"D","score":20.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Strength","Poison Sting","Wrap"],"note":"Dano estimado por segundo contra um alvo só (boss): 50,4."},"general":{"tier":"C","score":29.4}},
      "26": {"id":26,"name":"Raichu","types":["electric"],"stats":{"hp":60,"atk":90,"def":55,"spa":90,"spd":80,"spe":100},"pve":{"tier":"B","score":45.5,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Thunderbolt","ThunderShock","Thunder","Quick Attack"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Remoraid · Whirl Islands (2.647 abates/h, 1.087.763 XP/h); Nv. 150 em Xatu · Rota 43 (1.763 abates/h, 1.549.771 XP/h); Nv. 300 em Salamence · Meteor Falls (819 abates/h, 1.695.858 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.551 abates/h, 5.040.722 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"B","score":56.5,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Relaxed","Sassy","Gentle"],"moves":["ThunderShock","Thunder Wave","Light Screen","Quick Attack"],"note":"Duelo de referência: 60,2/100 (perfil misto). Gen 3: RU; set \"Wish\" com 2/4 golpes por nível (faltam Hidden Power Grass / Hidden Power Ice, Wish).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"B","score":42.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["ThunderShock","Thunderbolt","Quick Attack","Thunder"],"note":"Dano estimado por segundo contra um alvo só (boss): 103,8."},"general":{"tier":"B","score":48.1}},
      "28": {"id":28,"name":"Sandslash","types":["ground"],"stats":{"hp":75,"atk":100,"def":110,"spa":45,"spd":55,"spe":65},"pve":{"tier":"D","score":21.5,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Slash","Strength","Fury Swipes","Sand Tomb"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.896 abates/h, 779.190 XP/h); Nv. 150 em Houndoom · Rota 43 (580 abates/h, 608.208 XP/h); Nv. 300 em Salamence · Meteor Falls (420 abates/h, 869.736 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (620 abates/h, 1.830.026 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"D","score":30.3,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Adamant","Naughty"],"moves":["Slash","Defense Curl","Poison Sting","Sand-Attack"],"note":"Duelo de referência: 31,5/100 (perfil físico). Gen 3: UU; set \"Swords Dance\" com 0/4 golpes por nível (faltam Earthquake, Rock Slide / Rapid Spin, Hidden Power Bug / Rapid Spin, Swords Dance).","smogon":{"tier":"UU","covered":0,"slots":4}},"boss":{"tier":"C","score":26.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Fury Swipes","Cut","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 64,4."},"general":{"tier":"D","score":26}},
      "31": {"id":31,"name":"Nidoqueen","types":["poison","ground"],"stats":{"hp":90,"atk":82,"def":87,"spa":75,"spd":85,"spe":76},"pve":{"tier":"C","score":30,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Lonely"],"moves":["Double Kick","Surf","Bite","Body Slam"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.163 abates/h, 888.926 XP/h); Nv. 150 em Pupitar · Ice Path (1.533 abates/h, 1.181.727 XP/h); Nv. 300 em Nightmare Steelix (779 abates/h, 1.608.865 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (600 abates/h, 1.771.092 XP/h). Usa dano físico e especial.","targets":[{"types":["bug","poison"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"B","score":54.3,"role":"physical","priority":["atk","hp","spe","def"],"natures":["Jolly","Impish","Hasty"],"moves":["Tail Whip","Body Slam","Crunch","Surf"],"note":"Duelo de referência: 61,1/100 (perfil físico). Gen 3: UU; set \"Standard\" com 0/4 golpes por nível (faltam Earthquake, Shadow Ball, Sludge Bomb, Ice Beam).","smogon":{"tier":"UU","covered":0,"slots":4}},"boss":{"tier":"C","score":28.1,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Double Kick","Body Slam","Crunch","Surf"],"note":"Dano estimado por segundo contra um alvo só (boss): 69,2."},"general":{"tier":"C","score":37.5}},
      "34": {"id":34,"name":"Nidoking","types":["poison","ground"],"stats":{"hp":81,"atk":92,"def":77,"spa":85,"spd":75,"spe":85},"pve":{"tier":"C","score":26.8,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Thrash","Peck","Horn Attack","Double Kick"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (779 abates/h, 550.832 XP/h); Nv. 150 em Houndoom · Rota 43 (680 abates/h, 712.850 XP/h); Nv. 300 em Salamence · Meteor Falls (540 abates/h, 1.118.047 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.095 abates/h, 3.233.785 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":44.8,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Brave","Impish","Careful"],"moves":["Thrash","Double Kick","Horn Attack","Poison Sting"],"note":"Duelo de referência: 49,1/100 (perfil físico). Gen 3: UU; set \"Standard\" com 0/4 golpes por nível (faltam Earthquake, Megahorn, Shadow Ball, Ice Beam).","smogon":{"tier":"UU","covered":0,"slots":4}},"boss":{"tier":"B","score":37.2,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Thrash","Double Kick","Horn Attack","Fury Attack"],"note":"Dano estimado por segundo contra um alvo só (boss): 91,4."},"general":{"tier":"C","score":36.3}},
      "36": {"id":36,"name":"Clefable","types":["fairy"],"stats":{"hp":95,"atk":70,"def":73,"spa":85,"spd":90,"spe":60},"pve":{"tier":"C","score":30.4,"role":"special","priority":["spa"],"natures":["Bold","Calm","Gentle"],"moves":["Moonblast","Disarming Voice","Sing","Minimize"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (1.533 abates/h, 629.948 XP/h); Nv. 150 em Donphan · Rota 43 (540 abates/h, 532.300 XP/h); Nv. 300 em Salamence · Meteor Falls (898 abates/h, 1.860.145 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (898 abates/h, 2.919.107 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":69,"role":"special","priority":["spa"],"natures":["Modest","Quiet","Mild"],"moves":["Moonblast","Cosmic Power","Moonlight","Charm"],"note":"Duelo de referência: 76,2/100 (perfil especial). Gen 3: RU; set \"Cosmic Power Staller\" com 2/4 golpes por nível (faltam Rest, Seismic Toss).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"C","score":25.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Moonblast","Disarming Voice","Sing","Minimize"],"note":"Dano estimado por segundo contra um alvo só (boss): 62,6."},"general":{"tier":"C","score":41.6}},
      "38": {"id":38,"name":"Ninetales","types":["fire"],"stats":{"hp":73,"atk":76,"def":75,"spa":81,"spd":100,"spe":100},"pve":{"tier":"A","score":65.6,"role":"special","priority":["spa"],"natures":["Bold","Brave","Calm"],"moves":["Flamethrower","Ember","Quick Attack","Fire Spin"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Sunkern · National Park (2.653 abates/h, 1.090.308 XP/h); Nv. 150 em Forretress · Rota 43 (2.704 abates/h, 1.719.565 XP/h); Nv. 300 em Nightmare Steelix (1.569 abates/h, 3.240.356 XP/h); Nv. 520 em Mega Scizor · Relic Forest (2.035 abates/h, 7.558.796 XP/h).","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["grass"]}]},"pvp":{"tier":"B","score":59,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Rash","Calm"],"moves":["Ember","Flamethrower","Quick Attack","Confuse Ray"],"note":"Duelo de referência: 63,1/100 (perfil especial). Gen 3: RU; set \"Grudge\" com 2/4 golpes por nível (faltam Fire Blast, Hidden Power Grass / Substitute).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"C","score":30.3,"role":"special","priority":["spa"],"natures":["Mild","Rash","Quiet"],"moves":["Ember","Flamethrower","Quick Attack","Fire Spin"],"note":"Dano estimado por segundo contra um alvo só (boss): 74,5."},"general":{"tier":"B","score":51.6}},
      "40": {"id":40,"name":"Wigglytuff","types":["normal","fairy"],"stats":{"hp":140,"atk":70,"def":45,"spa":75,"spd":50,"spe":45},"pve":{"tier":"C","score":32.9,"role":"physical","priority":["atk","spe"],"natures":["Brave","Quiet","Relaxed"],"moves":["Double-Edge","Body Slam","Disarming Voice","Play Rough"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.228 abates/h, 915.846 XP/h); Nv. 150 em Houndoom · Rota 43 (799 abates/h, 838.142 XP/h); Nv. 300 em Salamence · Meteor Falls (779 abates/h, 1.613.540 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (779 abates/h, 3.009.707 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":53.2,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Brave","Impish"],"moves":["Body Slam","Disarming Voice","Play Rough","Rest"],"note":"Duelo de referência: 61,2/100 (perfil físico). Gen 3: PU; set \"Offensive Sub\" com 1/4 golpes por nível (faltam Shadow Ball, Substitute, Seismic Toss / Focus Punch / Fire Blast).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"B","score":37.5,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Double-Edge","Body Slam","Hyper Voice","Play Rough"],"note":"Dano estimado por segundo contra um alvo só (boss): 92,2."},"general":{"tier":"C","score":41.2}},
      "45": {"id":45,"name":"Vileplume","types":["grass","poison"],"stats":{"hp":75,"atk":80,"def":85,"spa":100,"spd":90,"spe":50},"pve":{"tier":"C","score":34.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Energy Ball","Moonblast","Mega Drain"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (1.514 abates/h, 622.406 XP/h); Nv. 150 em Feraligatr · Slowpoke Well (1.017 abates/h, 1.167.080 XP/h); Nv. 300 em Nightmare Steelix (660 abates/h, 1.362.103 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.056 abates/h, 4.118.047 XP/h).","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["water"]}]},"pvp":{"tier":"S","score":75.7,"role":"special","priority":["spa","def","hp","spd"],"natures":["Lax","Bold","Sassy"],"moves":["Petal Dance","Stun Spore","Moonlight","Sleep Powder"],"note":"Duelo de referência: 80,9/100 (perfil especial). Gen 3: UU; set \"Cleric\" com 3/4 golpes por nível (faltam Sludge Bomb / Hidden Power Grass).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"A","score":47.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Moonblast","Mega Drain","Absorb"],"note":"Dano estimado por segundo contra um alvo só (boss): 117."},"general":{"tier":"B","score":52.6}},
      "47": {"id":47,"name":"Parasect","types":["bug","grass"],"stats":{"hp":60,"atk":95,"def":80,"spa":60,"spd":80,"spe":30},"pve":{"tier":"D","score":18.1,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Slash","Cut","Growth","Leech Life"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.729 abates/h, 710.520 XP/h); Nv. 150 em Houndoom · Rota 43 (420 abates/h, 440.538 XP/h); Nv. 300 em Salamence · Meteor Falls (320 abates/h, 662.699 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (560 abates/h, 1.653.178 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"D","score":17.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Cut","Spore","Stun Spore"],"note":"Duelo de referência: 15,9/100 (perfil físico). Gen 3: ZU; set \"Special Attacker\" com 3/4 golpes por nível (faltam Hidden Power Ice / Hidden Power Fire).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"D","score":21.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Cut","Growth","Scratch"],"note":"Dano estimado por segundo contra um alvo só (boss): 53,5, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":19}},
      "49": {"id":49,"name":"Venomoth","types":["bug","poison"],"stats":{"hp":70,"atk":65,"def":60,"spa":90,"spd":75,"spe":90},"pve":{"tier":"B","score":40,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Psychic","Psybeam","Silver Wind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (2.755 abates/h, 1.132.463 XP/h); Nv. 150 em Qwilfish · Rota 27 (1.587 abates/h, 895.228 XP/h); Nv. 300 em Salamence · Meteor Falls (779 abates/h, 1.613.540 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.514 abates/h, 4.471.933 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["poison","water"]}]},"pvp":{"tier":"C","score":41.7,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Rash","Bold"],"moves":["Gust","Psychic","Stun Spore","Silver Wind"],"note":"Duelo de referência: 43,4/100 (perfil especial). Gen 3: NU; set \"Lead Support\" com 2/4 golpes por nível (faltam Baton Pass, Substitute).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":24.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Psybeam","Psychic","Silver Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 61,3."},"general":{"tier":"C","score":35.5}},
      "51": {"id":51,"name":"Dugtrio","types":["ground"],"stats":{"hp":35,"atk":80,"def":50,"spa":50,"spd":70,"spe":120},"pve":{"tier":"A","score":53.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Dig","Slash","Sand Tomb"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.931 abates/h, 1.204.479 XP/h); Nv. 150 em Houndoom · Rota 43 (2.369 abates/h, 2.485.458 XP/h); Nv. 300 em Metagross · Victory Road (1.115 abates/h, 2.215.876 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.587 abates/h, 4.687.248 XP/h).","targets":[{"types":["bug","poison"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"D","score":33.8,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Lax","Adamant"],"moves":["Slash","Sand-Attack","Earthquake","Dig"],"note":"Duelo de referência: 32,4/100 (perfil físico). Gen 3: UU (sem Arena Trap no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Hidden Power Bug, Aerial Ace, Rock Slide / Beat Up / Sunny Day).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"C","score":32.6,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Slash","Cut","Earthquake","Dig"],"note":"Dano estimado por segundo contra um alvo só (boss): 80,1."},"general":{"tier":"C","score":40}},
      "53": {"id":53,"name":"Persian","types":["normal"],"stats":{"hp":65,"atk":70,"def":60,"spa":65,"spd":65,"spe":115},"pve":{"tier":"C","score":26.6,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Scratch","Slash","Pay Day","Play Rough"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.176 abates/h, 894.439 XP/h); Nv. 150 em Houndoom · Rota 43 (680 abates/h, 712.850 XP/h); Nv. 300 em Salamence · Meteor Falls (560 abates/h, 1.159.408 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (779 abates/h, 2.300.716 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":43.5,"role":"physical","priority":["atk","spe"],"natures":["Jolly","Hasty","Naive"],"moves":["Slash","Fury Swipes","Screech","Play Rough"],"note":"Duelo de referência: 46,9/100 (perfil físico). Gen 3: RU; set \"Choice Band\" com 1/4 golpes por nível (faltam Return / Double-Edge, Hidden Power Ground / Hidden Power Fighting, Shadow Ball).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"C","score":31.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Cut","Play Rough","Fury Swipes"],"note":"Dano estimado por segundo contra um alvo só (boss): 77,1."},"general":{"tier":"C","score":33.8}},
      "55": {"id":55,"name":"Golduck","types":["water"],"stats":{"hp":80,"atk":82,"def":78,"spa":95,"spd":80,"spe":85},"pve":{"tier":"B","score":47.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Hydro Pump","Confusion","Tail Whip"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.578 abates/h, 1.059.641 XP/h); Nv. 150 em Pupitar · Ice Path (2.578 abates/h, 1.987.793 XP/h); Nv. 300 em Nightmare Steelix (1.459 abates/h, 3.012.548 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (680 abates/h, 2.523.856 XP/h).","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"C","score":45.2,"role":"special","priority":["spa","hp"],"natures":["Modest","Quiet","Calm"],"moves":["Surf","Confusion","Hydro Pump","Tail Whip"],"note":"Duelo de referência: 44,5/100 (perfil especial). Gen 3: UU; set \"Calm Mind\" com 2/4 golpes por nível (faltam Calm Mind, Psychic).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":28.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Confusion","Hydro Pump","Tail Whip"],"note":"Dano estimado por segundo contra um alvo só (boss): 69,4."},"general":{"tier":"C","score":40.3}},
      "57": {"id":57,"name":"Primeape","types":["fighting"],"stats":{"hp":65,"atk":105,"def":60,"spa":60,"spd":70,"spe":95},"pve":{"tier":"C","score":31,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Karate Chop","Low Kick","Cross Chop"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Caça do Castelo de Fuchsia (1.076 abates/h, 633.477 XP/h); Nv. 150 em Houndoom · Rota 43 (1.231 abates/h, 1.291.438 XP/h); Nv. 300 em Salamence · Meteor Falls (580 abates/h, 1.200.761 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.095 abates/h, 3.233.785 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":66.8,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Adamant","Impish"],"moves":["Thrash","Screech","Karate Chop","Low Kick"],"note":"Duelo de referência: 75,4/100 (perfil físico). Gen 3: RU; set \"Choice Band\" com 1/4 golpes por nível (faltam Focus Punch / Earthquake, Rock Slide, Hidden Power Ghost / Hidden Power Flying).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"A","score":45.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Karate Chop","Cross Chop","Low Kick"],"note":"Dano estimado por segundo contra um alvo só (boss): 111."},"general":{"tier":"B","score":47.6}},
      "59": {"id":59,"name":"Arcanine","types":["fire"],"stats":{"hp":90,"atk":110,"def":80,"spa":100,"spd":80,"spe":95},"pve":{"tier":"S","score":71.9,"role":"mixed","priority":["spa","atk","spe"],"natures":["Quiet","Brave","Hasty"],"moves":["Flamethrower","Flame Wheel","Ember","Agility"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (2.380 abates/h, 1.299.525 XP/h); Nv. 150 em Jumpluff · Rota 43 (1.746 abates/h, 1.635.991 XP/h); Nv. 300 em Nightmare Steelix (1.746 abates/h, 3.605.466 XP/h); Nv. 520 em Mega Scizor · Relic Forest (2.241 abates/h, 8.322.930 XP/h). Com golpe de reforço mantido ativo. Usa dano físico e especial.","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["flying","grass"]}]},"pvp":{"tier":"A","score":73.3,"role":"physical","priority":["atk","hp","spd","spe"],"natures":["Jolly","Careful","Hasty"],"moves":["Flame Wheel","Bite","Agility","Play Rough"],"note":"Duelo de referência: 78,9/100 (perfil físico). Gen 3: UU; set \"Barkanine\" com 2/4 golpes por nível (faltam Howl, Hidden Power Fighting).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":51,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Flame Wheel","Bite","Flamethrower","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 125,5, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":65.4}},
      "62": {"id":62,"name":"Poliwrath","types":["water","fighting"],"stats":{"hp":90,"atk":85,"def":95,"spa":70,"spd":90,"spe":70},"pve":{"tier":"C","score":35.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Belly Drum","Body Slam","Dive"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.163 abates/h, 888.926 XP/h); Nv. 150 em Houndoom · Rota 43 (1.587 abates/h, 1.665.060 XP/h); Nv. 300 em Salamence · Meteor Falls (600 abates/h, 1.242.103 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.017 abates/h, 3.304.017 XP/h). Com golpe de reforço mantido ativo.","warn":["Belly Drum gasta 50% da vida a cada uso (recarga de 30 s; o Ataque fica no máximo por 10 s). Na caça, conte com poções a cada uso."],"targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":54.4,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Adamant","Lonely","Naughty"],"moves":["Body Slam","Waterfall","Rain Dance","Dive"],"note":"Duelo de referência: 60,3/100 (perfil físico). Gen 3: RU; set \"Belly Drum\" com 1/4 golpes por nível (faltam Substitute, Brick Break, Hidden Power Ghost / Hidden Power Rock / Return).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"B","score":36.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Body Slam","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 89,1, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":42}},
      "65": {"id":65,"name":"Alakazam","types":["psychic"],"stats":{"hp":55,"atk":50,"def":45,"spa":135,"spd":85,"spe":120},"pve":{"tier":"S","score":82,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Psychic","Psybeam","Confusion","Calm Mind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (2.470 abates/h, 1.746.053 XP/h); Nv. 150 em Donphan · Rota 43 (1.944 abates/h, 1.916.325 XP/h); Nv. 300 em Salamence · Meteor Falls (1.797 abates/h, 3.721.602 XP/h); Nv. 520 em Mega Venusaur · Relic Forest (2.470 abates/h, 9.540.313 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["grass","poison"]},{"types":["dragon","flying"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":67.3,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Rash","Calm"],"moves":["Psybeam","Psychic","Confusion","Calm Mind"],"note":"Duelo de referência: 67,1/100 (perfil especial). Gen 3: UUBL; set \"Calm Mind Sweeper\" com 3/4 golpes por nível (faltam Fire Punch).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"S","score":62.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Psychic","Confusion","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 153, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":70.5}},
      "68": {"id":68,"name":"Machamp","types":["fighting"],"stats":{"hp":90,"atk":130,"def":80,"spa":65,"spd":85,"spe":55},"pve":{"tier":"B","score":40.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Karate Chop","Low Kick","Vital Throw","Cross Chop"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Stantler · National Park (1.384 abates/h, 873.226 XP/h); Nv. 150 em Houndoom · Rota 43 (1.711 abates/h, 1.795.284 XP/h); Nv. 300 em Nightmare Steelix (580 abates/h, 1.197.282 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.459 abates/h, 4.741.298 XP/h).","targets":[{"types":["dark","water"]},{"types":["ground","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":57,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Relaxed","Sassy","Brave"],"moves":["Strength","Vital Throw","Leer","Low Kick"],"note":"Duelo de referência: 61,3/100 (perfil físico). Gen 3: UUBL; set \"Bulk Up\" com 1/4 golpes por nível (faltam Bulk Up, Rock Slide, Hidden Power Ghost / Hidden Power Bug).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"A","score":46.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Low Kick","Vital Throw","Cross Chop"],"note":"Dano estimado por segundo contra um alvo só (boss): 113,7."},"general":{"tier":"B","score":48}},
      "71": {"id":71,"name":"Victreebel","types":["grass","poison"],"stats":{"hp":80,"atk":105,"def":65,"spa":100,"spd":60,"spe":70},"pve":{"tier":"B","score":52.3,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Brave"],"moves":["Razor Leaf","Energy Ball","Growth","Vine Whip"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.747 abates/h, 1.128.922 XP/h); Nv. 150 em Pupitar · Ice Path (2.747 abates/h, 2.117.758 XP/h); Nv. 300 em Nightmare Steelix (580 abates/h, 1.197.282 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.797 abates/h, 7.008.329 XP/h). Com golpe de reforço mantido ativo. Usa dano físico e especial.","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"C","score":51.2,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Gentle","Lax","Mild"],"moves":["Power Whip","Energy Ball","Razor Leaf","Growth"],"note":"Duelo de referência: 56,1/100 (perfil misto). Gen 3: RU; set \"Swords Dance\" com 1/4 golpes por nível (faltam Swords Dance, Sludge Bomb, Hidden Power Ground).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"S","score":61.7,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Power Whip","Razor Leaf","Energy Ball","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 151,9, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":55.1}},
      "73": {"id":73,"name":"Tentacruel","types":["water","poison"],"stats":{"hp":80,"atk":70,"def":65,"spa":80,"spd":120,"spe":100},"pve":{"tier":"A","score":53,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","Waterfall","Acid"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.927 abates/h, 1.202.816 XP/h); Nv. 150 em Pupitar · Ice Path (2.313 abates/h, 1.783.614 XP/h); Nv. 300 em Nightmare Steelix (1.694 abates/h, 3.498.077 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (839 abates/h, 3.114.984 XP/h).","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"B","score":62,"role":"mixed","priority":["spa","atk","hp","spe"],"natures":["Sassy","Relaxed","Hasty"],"moves":["Surf","BubbleBeam","Waterfall","Barrier"],"note":"Duelo de referência: 65/100 (perfil misto). Gen 3: UU; set \"Mirror Coat\" com 2/4 golpes por nível (faltam Giga Drain / Toxic, Mirror Coat).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":40.1,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","BubbleBeam","Acid","Waterfall"],"note":"Dano estimado por segundo contra um alvo só (boss): 98,6."},"general":{"tier":"B","score":51.7}},
      "76": {"id":76,"name":"Golem","types":["rock","ground"],"stats":{"hp":80,"atk":110,"def":130,"spa":55,"spd":65,"spe":45},"pve":{"tier":"A","score":54.7,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Earthquake","Rock Throw","Rock Blast","Double-Edge"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Houndour · Rota 34 (2.719 abates/h, 1.174.558 XP/h); Nv. 150 em Houndoom · Rota 43 (2.020 abates/h, 2.119.286 XP/h); Nv. 300 em Metagross · Victory Road (1.017 abates/h, 2.021.042 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.035 abates/h, 6.009.996 XP/h).","targets":[{"types":["bug","poison"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":49.1,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Adamant","Naughty","Jolly"],"moves":["Defense Curl","Rock Throw","Earthquake","Rock Blast"],"note":"Duelo de referência: 47,6/100 (perfil físico). Gen 3: UU; set \"Choice Band\" com 3/4 golpes por nível (faltam Rock Slide / Hidden Power Rock).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"B","score":38.9,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Double-Edge","Earthquake","Rock Blast","Rock Throw"],"note":"Dano estimado por segundo contra um alvo só (boss): 95,7."},"general":{"tier":"B","score":47.6}},
      "78": {"id":78,"name":"Rapidash","types":["fire"],"stats":{"hp":65,"atk":100,"def":70,"spa":80,"spd":80,"spe":105},"pve":{"tier":"C","score":37.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Stomp","Tackle","Strength","Bounce"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.571 abates/h, 1.056.546 XP/h); Nv. 150 em Houndoom · Rota 43 (1.115 abates/h, 1.169.242 XP/h); Nv. 300 em Salamence · Meteor Falls (719 abates/h, 1.489.886 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.270 abates/h, 3.749.157 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":48.8,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Careful","Naughty"],"moves":["Strength","Tackle","Agility","Bounce"],"note":"Duelo de referência: 50,5/100 (perfil físico). Gen 3: RU; set \"Baton Pass\" com 2/4 golpes por nível (faltam Baton Pass, Hidden Power Grass / Hidden Power Ice).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"C","score":35.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Take Down","Strength","Stomp","Bounce"],"note":"Dano estimado por segundo contra um alvo só (boss): 87,7."},"general":{"tier":"C","score":40.6}},
      "80": {"id":80,"name":"Slowbro","types":["water","psychic"],"stats":{"hp":95,"atk":75,"def":110,"spa":100,"spd":80,"spe":30},"pve":{"tier":"A","score":55.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Psychic","Water Gun","Confusion"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.671 abates/h, 1.097.670 XP/h); Nv. 150 em Donphan · Rota 43 (1.944 abates/h, 1.916.325 XP/h); Nv. 300 em Nightmare Steelix (1.421 abates/h, 2.935.397 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.641 abates/h, 4.846.052 XP/h).","targets":[{"types":["bug","poison"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":66.3,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Gentle"],"moves":["Surf","Water Gun","Psychic","Yawn"],"note":"Duelo de referência: 70,3/100 (perfil especial). Gen 3: UUBL; set \"Defensive\" com 2/4 golpes por nível (faltam Rest, Calm Mind / Thunder Wave).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":32.8,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Psychic","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 80,6."},"general":{"tier":"B","score":51.4}},
      "82": {"id":82,"name":"Magneton","types":["electric","steel"],"stats":{"hp":50,"atk":60,"def":95,"spa":120,"spd":70,"spe":70},"pve":{"tier":"C","score":28.6,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Tri Attack","Swift","Zap Cannon"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (1.212 abates/h, 661.642 XP/h); Nv. 150 em Xatu · Rota 43 (997 abates/h, 876.308 XP/h); Nv. 300 em Salamence · Meteor Falls (660 abates/h, 1.366.061 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (859 abates/h, 2.790.301 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"B","score":56.2,"role":"special","priority":["spa","hp","spd","spe"],"natures":["Sassy","Timid","Hasty"],"moves":["ThunderShock","Metal Sound","Tri Attack","Thunder Wave"],"note":"Duelo de referência: 60,1/100 (perfil especial). Gen 3: OU; set \"Trapper\" com 1/4 golpes por nível (faltam Thunderbolt, Hidden Power Fire / Hidden Power Grass, Protect / Substitute).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"C","score":31.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Swift","Tri Attack","Zap Cannon"],"note":"Dano estimado por segundo contra um alvo só (boss): 77,1."},"general":{"tier":"C","score":38.7}},
      "83": {"id":83,"name":"Farfetch'd","types":["normal","flying"],"stats":{"hp":52,"atk":65,"def":55,"spa":58,"spd":62,"spe":60},"pve":{"tier":"C","score":36,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Swords Dance","False Swipe","Agility"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.523 abates/h, 1.036.825 XP/h); Nv. 150 em Houndoom · Rota 43 (957 abates/h, 1.004.417 XP/h); Nv. 300 em Salamence · Meteor Falls (660 abates/h, 1.366.061 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.308 abates/h, 3.862.267 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":38.9,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Gentle","Sassy"],"moves":["Slash","Swords Dance","Agility","Fly"],"note":"Duelo de referência: 42,3/100 (perfil físico). Gen 3: ZU; set \"Knock Off\" com 4/4 golpes por nível.","smogon":{"tier":"ZU","covered":4,"slots":4}},"boss":{"tier":"A","score":48.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Cut","Swords Dance","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 118,4, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":41}},
      "85": {"id":85,"name":"Dodrio","types":["normal","flying"],"stats":{"hp":60,"atk":110,"def":70,"spa":60,"spd":60,"spe":100},"pve":{"tier":"B","score":44.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Drill Peck","Peck","Agility","Fury Attack"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.533 abates/h, 1.083.633 XP/h); Nv. 150 em Jumpluff · Rota 43 (1.384 abates/h, 1.296.692 XP/h); Nv. 300 em Salamence · Meteor Falls (779 abates/h, 1.613.540 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.384 abates/h, 5.345.912 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"B","score":55.8,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Naughty","Careful"],"moves":["Drill Peck","Peck","Fury Attack","Agility"],"note":"Duelo de referência: 58,9/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 1/4 golpes por nível (faltam Return, Quick Attack, Hidden Power Ground / Hidden Power Fighting).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"A","score":50.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Drill Peck","Peck","Fury Attack","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 124,4, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":50.4}},
      "87": {"id":87,"name":"Dewgong","types":["water","ice"],"stats":{"hp":90,"atk":70,"def":80,"spa":70,"spd":95,"spe":70},"pve":{"tier":"S","score":67.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Aurora Beam","Ice Beam","Surf","Icy Wind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.719 abates/h, 1.117.461 XP/h); Nv. 150 em Pupitar · Ice Path (2.241 abates/h, 1.727.781 XP/h); Nv. 300 em Salamence · Meteor Falls (2.035 abates/h, 4.214.934 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.623 abates/h, 6.270.523 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["ground","rock"]}]},"pvp":{"tier":"B","score":58.5,"role":"mixed","priority":["spa","atk","spe","hp"],"natures":["Hasty","Naive","Lax"],"moves":["Surf","Waterfall","Headbutt","Ice Beam"],"note":"Duelo de referência: 62,5/100 (perfil misto). Gen 3: NU; set \"Specially Defensive\" com 3/4 golpes por nível (faltam Sleep Talk).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"B","score":36.3,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Aurora Beam","Waterfall","Ice Beam"],"note":"Dano estimado por segundo contra um alvo só (boss): 89,3."},"general":{"tier":"A","score":54.2}},
      "89": {"id":89,"name":"Muk","types":["poison"],"stats":{"hp":105,"atk":105,"def":75,"spa":65,"spd":100,"spe":50},"pve":{"tier":"D","score":17.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Pound","Strength","Harden","Poison Gas"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.694 abates/h, 696.228 XP/h); Nv. 150 em Houndoom · Rota 43 (420 abates/h, 440.538 XP/h); Nv. 300 em Salamence · Meteor Falls (300 abates/h, 621.284 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (540 abates/h, 1.594.202 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":48.8,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Adamant","Impish","Jolly"],"moves":["Pound","Strength","Acid Armor","Screech"],"note":"Duelo de referência: 52,1/100 (perfil físico). Gen 3: UU; set \"Standard\" com 1/4 golpes por nível (faltam Ice Punch, Explosion, Hidden Power Ghost / Hidden Power Grass).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"D","score":19.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Pound","Strength","Harden","Poison Gas"],"note":"Dano estimado por segundo contra um alvo só (boss): 48,8."},"general":{"tier":"D","score":28.7}},
      "91": {"id":91,"name":"Cloyster","types":["water","ice"],"stats":{"hp":50,"atk":95,"def":180,"spa":85,"spd":45,"spe":70},"pve":{"tier":"A","score":62.3,"role":"special","priority":["spa","spe"],"natures":["Quiet","Mild","Modest"],"moves":["Aurora Beam","Ice Beam","Surf","Spike Cannon"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.704 abates/h, 1.111.229 XP/h); Nv. 150 em Donphan · Rota 43 (1.694 abates/h, 1.670.268 XP/h); Nv. 300 em Salamence · Meteor Falls (1.746 abates/h, 3.615.942 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.533 abates/h, 5.920.899 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":62.3,"role":"special","priority":["spa","hp","spd"],"natures":["Calm","Sassy","Modest"],"moves":["Surf","Protect","Aurora Beam","Ice Beam"],"note":"Duelo de referência: 61,3/100 (perfil especial). Gen 3: OU; set \"Spiker\" com 3/4 golpes por nível (faltam Explosion).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":38.7,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Surf","Aurora Beam","Spike Cannon","Ice Beam"],"note":"Dano estimado por segundo contra um alvo só (boss): 95,3."},"general":{"tier":"A","score":54.4}},
      "94": {"id":94,"name":"Gengar","types":["ghost","poison"],"stats":{"hp":60,"atk":65,"def":60,"spa":130,"spd":75,"spe":110},"pve":{"tier":"B","score":41.1,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Shadow Ball","Sludge Bomb","Dark Pulse","Curse"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Sunkern · National Park (2.203 abates/h, 905.272 XP/h); Nv. 150 em Xatu · Rota 43 (1.365 abates/h, 1.199.810 XP/h); Nv. 300 em Salamence · Meteor Falls (839 abates/h, 1.736.977 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.192 abates/h, 4.606.398 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"A","score":72.8,"role":"special","priority":["spa","spe","hp"],"natures":["Timid","Modest","Rash"],"moves":["Shadow Ball","Dream Eater","Hypnosis","Sludge Bomb"],"note":"Duelo de referência: 71,9/100 (perfil especial). Gen 3: OU; set \"Utility\" com 3/4 golpes por nível (faltam Ice Punch / Taunt / Explosion / Focus Punch).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":46.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Quiet"],"moves":["Shadow Ball","Sludge Bomb","Dark Pulse","Hypnosis"],"note":"Dano estimado por segundo contra um alvo só (boss): 114,2."},"general":{"tier":"B","score":53.4}},
      "97": {"id":97,"name":"Hypno","types":["psychic"],"stats":{"hp":85,"atk":73,"def":70,"spa":73,"spd":115,"spe":67},"pve":{"tier":"C","score":36.6,"role":"special","priority":["spa","atk"],"natures":["Mild","Rash","Modest"],"moves":["Psychic","Pound","Confusion","Headbutt"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (2.719 abates/h, 1.117.461 XP/h); Nv. 150 em Qwilfish · Rota 27 (1.477 abates/h, 833.275 XP/h); Nv. 300 em Salamence · Meteor Falls (719 abates/h, 1.489.886 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.308 abates/h, 3.862.267 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["poison","water"]}]},"pvp":{"tier":"C","score":35.3,"role":"mixed","priority":["atk","spa","hp"],"natures":["Lonely","Mild","Gentle"],"moves":["Pound","Headbutt","Psychic","Hypnosis"],"note":"Duelo de referência: 36,8/100 (perfil misto). Gen 3: RU; set \"Support\" com 1/4 golpes por nível (faltam Thunder Wave / Toxic, Wish, Reflect / Protect / Counter).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"C","score":25.2,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Pound","Headbutt","Psychic","Meditate"],"note":"Dano estimado por segundo contra um alvo só (boss): 62,1, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":32.4}},
      "99": {"id":99,"name":"Kingler","types":["water"],"stats":{"hp":55,"atk":130,"def":115,"spa":50,"spd":50,"spe":75},"pve":{"tier":"B","score":42.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Stomp","ViceGrip","Dive","Crabhammer"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.811 abates/h, 1.155.141 XP/h); Nv. 150 em Houndoom · Rota 43 (1.514 abates/h, 1.588.573 XP/h); Nv. 300 em Salamence · Meteor Falls (799 abates/h, 1.654.712 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.403 abates/h, 4.142.230 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":51.1,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Adamant","Careful"],"moves":["Crabhammer","Strength","Protect","Dive"],"note":"Duelo de referência: 58,3/100 (perfil físico). Gen 3: PU; set \"Swords Dance\" com 1/4 golpes por nível (faltam Swords Dance, Double-Edge / Return, Hidden Power Ghost / Substitute).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"B","score":43.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Crabhammer","Strength","Stomp","Dive"],"note":"Dano estimado por segundo contra um alvo só (boss): 106,4."},"general":{"tier":"B","score":45.7}},
      "101": {"id":101,"name":"Electrode","types":["electric"],"stats":{"hp":60,"atk":50,"def":70,"spa":80,"spd":80,"spe":140},"pve":{"tier":"D","score":5.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Swift","SonicBoom","Screech","Light Screen"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (540 abates/h, 221.882 XP/h); Nv. 150 em Granbull · Victory Road (180 abates/h, 161.279 XP/h); Nv. 300 em Salamence · Meteor Falls (120 abates/h, 248.520 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (120 abates/h, 463.560 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"D","score":19.2,"role":"special","priority":["spa","spe","hp","spd"],"natures":["Mild","Modest","Quiet"],"moves":["Swift","SonicBoom","Light Screen","Screech"],"note":"Duelo de referência: 14,6/100 (perfil especial). Gen 3: UU; set \"Substitute\" com 1/4 golpes por nível (faltam Thunderbolt, Substitute, Hidden Power Ice / Toxic).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"D","score":9.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Swift","SonicBoom","Screech","Light Screen"],"note":"Dano estimado por segundo contra um alvo só (boss): 22,9."},"general":{"tier":"D","score":11.5}},
      "103": {"id":103,"name":"Exeggutor","types":["grass","psychic"],"stats":{"hp":95,"atk":95,"def":85,"spa":125,"spd":65,"spe":55},"pve":{"tier":"B","score":45.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["SolarBeam","Energy Ball","Leaf Storm","Confusion"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.411 abates/h, 991.053 XP/h); Nv. 150 em Pupitar · Ice Path (2.035 abates/h, 1.569.152 XP/h); Nv. 300 em Nightmare Steelix (898 abates/h, 1.854.755 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.289 abates/h, 5.026.267 XP/h).","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"B","score":56.4,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Mild","Rash"],"moves":["Energy Ball","Confusion","Stun Spore","Reflect"],"note":"Duelo de referência: 55,5/100 (perfil especial). Gen 3: UUBL; set \"Double Powder\" com 3/4 golpes por nível (faltam Explosion).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"A","score":47.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","SolarBeam","Confusion","Uproar"],"note":"Dano estimado por segundo contra um alvo só (boss): 117,6."},"general":{"tier":"B","score":50}},
      "105": {"id":105,"name":"Marowak","types":["ground"],"stats":{"hp":60,"atk":80,"def":110,"spa":50,"spd":80,"spe":45},"pve":{"tier":"D","score":25.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Double-Edge","Bone Club","Bonemerang"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.093 abates/h, 860.408 XP/h); Nv. 150 em Houndoom · Rota 43 (839 abates/h, 879.811 XP/h); Nv. 300 em Metagross · Victory Road (520 abates/h, 1.033.527 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (699 abates/h, 2.065.571 XP/h).","targets":[{"types":["bug","poison"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":48.8,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Brave","Lonely"],"moves":["Growl","Bonemerang","Tail Whip","Strength"],"note":"Duelo de referência: 51,5/100 (perfil físico). Gen 3: NU (sem Thick Club (itens equipados não existem no jogo)); set \"Swords Dance\" com 2/4 golpes por nível (faltam Swords Dance, Rock Slide).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":34.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Bonemerang","False Swipe","Bone Rush"],"note":"Dano estimado por segundo contra um alvo só (boss): 85,2."},"general":{"tier":"C","score":36.3}},
      "106": {"id":106,"name":"Hitmonlee","types":["fighting"],"stats":{"hp":50,"atk":120,"def":53,"spa":35,"spd":110,"spe":87},"pve":{"tier":"A","score":58,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double Kick","Hi Jump Kick","Brick Break","Meditate"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Caça do Castelo de Fuchsia (2.020 abates/h, 1.189.952 XP/h); Nv. 150 em Houndoom · Rota 43 (2.411 abates/h, 2.529.475 XP/h); Nv. 300 em Nightmare Steelix (918 abates/h, 1.895.622 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (2.020 abates/h, 6.565.947 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dark","water"]},{"types":["ground","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":55,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Brick Break","Rolling Kick","Mega Kick","Tackle"],"note":"Duelo de referência: 57,4/100 (perfil físico). Gen 3: UU; set \"Reversal\" com 2/4 golpes por nível (faltam Bulk Up / Focus Punch, Hidden Power Ghost).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"S","score":77.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Meditate","Jump Kick","Hi Jump Kick","Brick Break"],"note":"Dano estimado por segundo contra um alvo só (boss): 190,3, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":63.5}},
      "107": {"id":107,"name":"Hitmonchan","types":["fighting"],"stats":{"hp":50,"atk":105,"def":79,"spa":35,"spd":110,"spe":76},"pve":{"tier":"B","score":48.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mach Punch","Sky Uppercut","Ice Punch","ThunderPunch"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.755 abates/h, 1.132.463 XP/h); Nv. 150 em Houndoom · Rota 43 (1.830 abates/h, 1.920.133 XP/h); Nv. 300 em Salamence · Meteor Falls (898 abates/h, 1.860.145 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.477 abates/h, 4.801.671 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":59,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Impish","Relaxed","Careful"],"moves":["Mach Punch","Sky Uppercut","Agility","Detect"],"note":"Duelo de referência: 65,1/100 (perfil físico). Gen 3: NU; set \"All-out Attacker\" com 2/4 golpes por nível (faltam Hidden Power Ghost / Hidden Power Flying / Rock Slide, Rock Slide / Earthquake / Bulk Up).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"A","score":51.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mach Punch","Sky Uppercut","Comet Punch","Pursuit"],"note":"Dano estimado por segundo contra um alvo só (boss): 126,6."},"general":{"tier":"B","score":52.9}},
      "108": {"id":108,"name":"Lickitung","types":["normal"],"stats":{"hp":90,"atk":55,"def":75,"spa":60,"spd":75,"spe":30},"pve":{"tier":"C","score":29.7,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Mild","Naughty"],"moves":["Surf","Stomp","Slam","Power Whip"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.441 abates/h, 1.003.322 XP/h); Nv. 150 em Pupitar · Ice Path (1.365 abates/h, 1.052.393 XP/h); Nv. 300 em Nightmare Steelix (540 abates/h, 1.114.808 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (859 abates/h, 2.535.310 XP/h). Usa dano físico e especial.","targets":[{"types":["bug","poison"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"C","score":36.2,"role":"physical","priority":["atk","hp","spe"],"natures":["Jolly","Adamant","Brave"],"moves":["Screech","Strength","Power Whip","Defense Curl"],"note":"Duelo de referência: 40,4/100 (perfil físico). Gen 3: PU; set \"Bulky Support\" com 1/4 golpes por nível (faltam Wish, Protect, Seismic Toss).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"D","score":20.7,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Adamant"],"moves":["Lick","Strength","Stomp","Power Whip"],"note":"Dano estimado por segundo contra um alvo só (boss): 50,9."},"general":{"tier":"D","score":28.9}},
      "110": {"id":110,"name":"Weezing","types":["poison"],"stats":{"hp":65,"atk":90,"def":120,"spa":85,"spd":70,"spe":60},"pve":{"tier":"D","score":22.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Quiet"],"moves":["Sludge","Tackle","Smog","Poison Gas"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.746 abates/h, 717.601 XP/h); Nv. 150 em Granbull · Victory Road (779 abates/h, 698.084 XP/h); Nv. 300 em Salamence · Meteor Falls (360 abates/h, 745.521 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (600 abates/h, 2.316.874 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"D","score":26.5,"role":"physical","priority":["atk","hp","spe"],"natures":["Jolly","Naive","Adamant"],"moves":["Tackle","Poison Gas","Smog","Smokescreen"],"note":"Duelo de referência: 20,3/100 (perfil físico). Gen 3: UUBL; set \"Offensive\" com 2/4 golpes por nível (faltam Sludge Bomb, Flamethrower / Fire Blast).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"D","score":19,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Sludge","Tackle","Smog","Poison Gas"],"note":"Dano estimado por segundo contra um alvo só (boss): 46,8."},"general":{"tier":"D","score":22.6}},
      "112": {"id":112,"name":"Rhydon","types":["ground","rock"],"stats":{"hp":105,"atk":130,"def":120,"spa":45,"spd":45,"spe":40},"pve":{"tier":"A","score":66.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Stomp","Horn Attack","Megahorn"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Houndour · Rota 34 (2.719 abates/h, 1.174.558 XP/h); Nv. 150 em Houndoom · Rota 43 (2.698 abates/h, 2.830.698 XP/h); Nv. 300 em Metagross · Victory Road (1.477 abates/h, 2.937.145 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.203 abates/h, 6.504.302 XP/h).","targets":[{"types":["bug","poison"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":58.7,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Relaxed","Jolly","Brave"],"moves":["Stomp","Earthquake","Rock Blast","Tail Whip"],"note":"Duelo de referência: 58,4/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 3/4 golpes por nível (faltam Focus Punch / Double-Edge).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"B","score":41.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Earthquake","Rock Blast","Megahorn"],"note":"Dano estimado por segundo contra um alvo só (boss): 103."},"general":{"tier":"A","score":55.6}},
      "114": {"id":114,"name":"Tangela","types":["grass"],"stats":{"hp":65,"atk":55,"def":115,"spa":100,"spd":40,"spe":60},"pve":{"tier":"C","score":32.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Absorb","Mega Drain","Growth"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (1.421 abates/h, 584.236 XP/h); Nv. 150 em Pupitar · Ice Path (1.421 abates/h, 1.095.976 XP/h); Nv. 300 em Nightmare Steelix (600 abates/h, 1.238.505 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.017 abates/h, 3.964.820 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"C","score":39.9,"role":"special","priority":["spa","hp","def"],"natures":["Quiet","Calm","Modest"],"moves":["Energy Ball","Tickle","Mega Drain","Stun Spore"],"note":"Duelo de referência: 43,9/100 (perfil especial). Gen 3: PU; set \"Physically Defensive\" com 2/4 golpes por nível (faltam Giga Drain / Hidden Power Grass, Leech Seed / Morning Sun).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"C","score":34.6,"role":"special","priority":["spa","spe"],"natures":["Quiet","Mild","Modest"],"moves":["Energy Ball","Absorb","Mega Drain","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 85,1, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":35.6}},
      "115": {"id":115,"name":"Kangaskhan","types":["normal"],"stats":{"hp":105,"atk":95,"def":80,"spa":40,"spd":80,"spe":90},"pve":{"tier":"C","score":35.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mega Punch","Strength","Dizzy Punch","Comet Punch"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.563 abates/h, 1.053.398 XP/h); Nv. 150 em Houndoom · Rota 43 (1.017 abates/h, 1.066.435 XP/h); Nv. 300 em Salamence · Meteor Falls (739 abates/h, 1.531.125 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.076 abates/h, 3.175.987 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":66.1,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Brave"],"moves":["Mega Punch","Strength","Leer","Dizzy Punch"],"note":"Duelo de referência: 70,2/100 (perfil físico). Gen 3: UU; set \"Reversal\" com 2/4 golpes por nível (faltam Return, Shadow Ball).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":45.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mega Punch","Strength","Dizzy Punch","Comet Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 111,6."},"general":{"tier":"B","score":48.9}},
      "119": {"id":119,"name":"Seaking","types":["water"],"stats":{"hp":80,"atk":92,"def":65,"spa":65,"spd":80,"spe":68},"pve":{"tier":"C","score":27.5,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Horn Attack","Peck","Waterfall","Agility"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.163 abates/h, 888.926 XP/h); Nv. 150 em Houndoom · Rota 43 (779 abates/h, 817.288 XP/h); Nv. 300 em Salamence · Meteor Falls (420 abates/h, 869.736 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.017 abates/h, 3.002.080 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":52,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Adamant","Brave","Lonely"],"moves":["Horn Attack","Waterfall","Agility","Tail Whip"],"note":"Duelo de referência: 57,1/100 (perfil físico). Gen 3: ZU; set \"Flail\" com 3/4 golpes por nível (faltam Substitute / Endure).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"C","score":30.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Horn Attack","Waterfall","Agility","Peck"],"note":"Dano estimado por segundo contra um alvo só (boss): 75,6, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":36.7}},
      "121": {"id":121,"name":"Starmie","types":["water","psychic"],"stats":{"hp":60,"atk":75,"def":85,"spa":100,"spd":85,"spe":115},"pve":{"tier":"S","score":66.7,"role":"special","priority":["spa","spe"],"natures":["Quiet","Mild","Modest"],"moves":["Surf","BubbleBeam","Water Gun","Hydro Pump"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.906 abates/h, 1.194.311 XP/h); Nv. 150 em Houndoom · Rota 43 (2.176 abates/h, 2.282.887 XP/h); Nv. 300 em Nightmare Steelix (2.278 abates/h, 4.703.834 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (1.076 abates/h, 3.994.452 XP/h).","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":73.4,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Calm","Modest"],"moves":["Surf","BubbleBeam","Water Gun","Recover"],"note":"Duelo de referência: 72,9/100 (perfil especial). Gen 3: OU; set \"Defensive\" com 3/4 golpes por nível (faltam Thunder Wave / Psychic / Thunderbolt / Ice Beam).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":43.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","Water Gun","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 107,2."},"general":{"tier":"A","score":61.2}},
      "122": {"id":122,"name":"Mr. Mime","types":["psychic","fairy"],"stats":{"hp":40,"atk":45,"def":65,"spa":100,"spd":120,"spe":90},"pve":{"tier":"S","score":76.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Dazzling Gleam","Psychic","Psybeam","Confusion"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (2.470 abates/h, 1.746.053 XP/h); Nv. 150 em Granbull · Victory Road (1.944 abates/h, 1.741.407 XP/h); Nv. 300 em Salamence · Meteor Falls (2.079 abates/h, 4.305.846 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.847 abates/h, 7.134.876 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"B","score":55.3,"role":"special","priority":["spa","spe","hp","spd"],"natures":["Timid","Naive","Calm"],"moves":["Psybeam","Light Screen","Dazzling Gleam","Reflect"],"note":"Duelo de referência: 54,5/100 (perfil especial). Gen 3: RU; set \"Encore + Baton Pass\" com 4/4 golpes por nível.","smogon":{"tier":"RU","covered":4,"slots":4}},"boss":{"tier":"B","score":41.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Psychic","Dazzling Gleam","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 101,7."},"general":{"tier":"A","score":57.7}},
      "124": {"id":124,"name":"Jynx","types":["ice","psychic"],"stats":{"hp":65,"atk":50,"def":35,"spa":115,"spd":95,"spe":95},"pve":{"tier":"S","score":75.7,"role":"special","priority":["spa","spe"],"natures":["Quiet","Mild","Modest"],"moves":["Powder Snow","Blizzard","Psychic","Perish Song"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (2.266 abates/h, 1.237.092 XP/h); Nv. 150 em Jumpluff · Rota 43 (1.928 abates/h, 1.806.319 XP/h); Nv. 300 em Salamence · Meteor Falls (2.203 abates/h, 4.561.602 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.928 abates/h, 7.446.971 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"B","score":59.1,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Psychic","Lovely Kiss","Blizzard","Fake Tears"],"note":"Duelo de referência: 57,7/100 (perfil especial). Gen 3: UUBL; set \"Fake Tears\" com 3/4 golpes por nível (faltam Ice Beam).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"B","score":36.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Powder Snow","Psychic","Confusion","Draining Kiss"],"note":"Dano estimado por segundo contra um alvo só (boss): 90,2."},"general":{"tier":"A","score":57.2}},
      "125": {"id":125,"name":"Electabuzz","types":["electric"],"stats":{"hp":65,"atk":83,"def":57,"spa":95,"spd":85,"spe":105},"pve":{"tier":"B","score":46.7,"role":"special","priority":["spa","atk"],"natures":["Mild","Quiet","Rash"],"moves":["Thunderbolt","Thunder","ThunderPunch","Swift"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Remoraid · Whirl Islands (2.682 abates/h, 1.102.358 XP/h); Nv. 150 em Xatu · Rota 43 (1.659 abates/h, 1.458.085 XP/h); Nv. 300 em Salamence · Meteor Falls (839 abates/h, 1.736.977 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.659 abates/h, 5.391.099 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"B","score":60.8,"role":"mixed","priority":["atk","spa","spe","hp"],"natures":["Naive","Hasty","Sassy"],"moves":["Thunderbolt","ThunderPunch","Strength","Light Screen"],"note":"Duelo de referência: 64,3/100 (perfil misto). Gen 3: UU; set \"Support\" com 2/4 golpes por nível (faltam Counter, Toxic / Ice Punch).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":43.9,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Thunderbolt","Quick Attack","ThunderPunch","Thunder"],"note":"Dano estimado por segundo contra um alvo só (boss): 107,9."},"general":{"tier":"B","score":50.5}},
      "126": {"id":126,"name":"Magmar","types":["fire"],"stats":{"hp":65,"atk":95,"def":57,"spa":100,"spd":85,"spe":93},"pve":{"tier":"S","score":87.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Fire Blast","Sunny Day"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (2.627 abates/h, 1.434.541 XP/h); Nv. 150 em Forretress · Rota 43 (2.868 abates/h, 1.823.924 XP/h); Nv. 300 em Nightmare Steelix (2.290 abates/h, 4.728.593 XP/h); Nv. 520 em Mega Scizor · Relic Forest (2.676 abates/h, 9.940.467 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["bug","flying"]}]},"pvp":{"tier":"B","score":53.7,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Relaxed","Lax","Quiet"],"moves":["Ember","Flamethrower","Fire Punch","Confuse Ray"],"note":"Duelo de referência: 59,3/100 (perfil misto). Gen 3: RU; set \"Mixed Attacker\" com 1/4 golpes por nível (faltam Thunder Punch, Hidden Power Grass, Focus Punch).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"A","score":46.9,"role":"mixed","priority":["atk","spa"],"natures":["Hasty","Naive","Lonely"],"moves":["Flamethrower","Fire Punch","Strength","Sunny Day"],"note":"Dano estimado por segundo contra um alvo só (boss): 115,4, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":62.6}},
      "127": {"id":127,"name":"Pinsir","types":["bug"],"stats":{"hp":65,"atk":125,"def":100,"spa":55,"spd":70,"spe":85},"pve":{"tier":"B","score":48.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Brick Break","Swords Dance","ViceGrip"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.653 abates/h, 1.090.308 XP/h); Nv. 150 em Houndoom · Rota 43 (1.847 abates/h, 1.937.480 XP/h); Nv. 300 em Salamence · Meteor Falls (779 abates/h, 1.613.540 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.676 abates/h, 5.448.436 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":61.5,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["ViceGrip","Brick Break","Strength","Swords Dance"],"note":"Duelo de referência: 67,5/100 (perfil físico). Gen 3: UU; set \"Swords Dance\" com 1/4 golpes por nível (faltam Earthquake, Hidden Power Bug, Rock Slide).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"S","score":69.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Swords Dance","Brick Break","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 170,1, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":59.7}},
      "128": {"id":128,"name":"Tauros","types":["normal"],"stats":{"hp":75,"atk":100,"def":95,"spa":40,"spd":70,"spe":110},"pve":{"tier":"C","score":34.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Horn Attack","Take Down","Pursuit","Strength"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (1.115 abates/h, 608.586 XP/h); Nv. 150 em Houndoom · Rota 43 (1.115 abates/h, 1.169.242 XP/h); Nv. 300 em Salamence · Meteor Falls (839 abates/h, 1.736.977 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.192 abates/h, 3.521.277 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":65.6,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Thrash","Horn Attack","Take Down","Pursuit"],"note":"Duelo de referência: 73,9/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 0/4 golpes por nível (faltam Return, Earthquake, Hidden Power Ghost, Double-Edge).","smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"S","score":64.1,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Thrash","Horn Attack","Take Down","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 157,7."},"general":{"tier":"A","score":54.8}},
      "130": {"id":130,"name":"Gyarados","types":["water","flying"],"stats":{"hp":95,"atk":125,"def":79,"spa":60,"spd":100,"spe":81},"pve":{"tier":"C","score":37.9,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Bite","Waterfall","Dragon Dance","Dive"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Houndour · Rota 34 (1.641 abates/h, 708.938 XP/h); Nv. 150 em Houndoom · Rota 43 (1.533 abates/h, 1.607.824 XP/h); Nv. 300 em Metagross · Victory Road (660 abates/h, 1.311.313 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.477 abates/h, 4.362.872 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":73.4,"role":"physical","priority":["atk","spe","hp","def"],"natures":["Jolly","Naive","Hasty"],"moves":["Dragon Dance","Bite","Waterfall","Tackle"],"note":"Duelo de referência: 79,6/100 (perfil físico). Gen 3: OU; set \"Standard\" com 1/4 golpes por nível (faltam Hidden Power Flying / Hidden Power Rock, Earthquake, Double-Edge / Taunt / Thunder Wave).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"A","score":61.3,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Thrash","Bite","Dragon Dance","Tackle"],"note":"Dano estimado por segundo contra um alvo só (boss): 150,8, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":57.5}},
      "131": {"id":131,"name":"Lapras","types":["water","ice"],"stats":{"hp":130,"atk":85,"def":80,"spa":85,"spd":95,"spe":60},"pve":{"tier":"A","score":55.6,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Surf","Ice Beam","Water Gun","Rain Dance"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.840 abates/h, 1.167.046 XP/h); Nv. 150 em Pupitar · Ice Path (2.497 abates/h, 1.925.052 XP/h); Nv. 300 em Nightmare Steelix (1.797 abates/h, 3.710.820 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (898 abates/h, 3.335.865 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"A","score":70.8,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Gentle","Lax"],"moves":["Surf","Body Slam","Ice Beam","Growl"],"note":"Duelo de referência: 75,8/100 (perfil especial). Gen 3: UU; set \"Offensive Utility\" com 2/4 golpes por nível (faltam Thunderbolt, Heal Bell / Roar).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":41.8,"role":"mixed","priority":["spa","atk"],"natures":["Brave","Quiet","Lonely"],"moves":["Surf","Waterfall","Rain Dance","Ice Beam"],"note":"Dano estimado por segundo contra um alvo só (boss): 102,8, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":56.1}},
      "132": {"id":132,"name":"Ditto","types":["normal"],"stats":{"hp":48,"atk":48,"def":48,"spa":48,"spd":48,"spe":48},"pve":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"pvp":{"tier":"D","score":4.8,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero.","smogon":{"tier":"ZU","covered":1,"slots":1}},"boss":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"general":{"tier":"D","score":1.6}},
      "134": {"id":134,"name":"Vaporeon","types":["water"],"stats":{"hp":130,"atk":65,"def":60,"spa":110,"spd":95,"spe":65},"pve":{"tier":"A","score":61.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Aurora Beam","Water Gun","Hydro Pump"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.801 abates/h, 1.151.107 XP/h); Nv. 150 em Donphan · Rota 43 (2.136 abates/h, 2.105.645 XP/h); Nv. 300 em Nightmare Steelix (1.975 abates/h, 4.077.665 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (1.095 abates/h, 4.067.145 XP/h).","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":67.4,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Sassy"],"moves":["Surf","Acid Armor","Aurora Beam","Hydro Pump"],"note":"Duelo de referência: 70,9/100 (perfil especial). Gen 3: UUBL; set \"Substitute + WishPass\" com 2/4 golpes por nível (faltam Substitute, Wish).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":39.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Aurora Beam","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 96,6."},"general":{"tier":"A","score":56}},
      "135": {"id":135,"name":"Jolteon","types":["electric"],"stats":{"hp":65,"atk":65,"def":60,"spa":110,"spd":95,"spe":130},"pve":{"tier":"C","score":33.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["ThunderShock","Thunder","Tail Whip","Sand-Attack"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Remoraid · Whirl Islands (1.814 abates/h, 745.465 XP/h); Nv. 150 em Feraligatr · Slowpoke Well (938 abates/h, 1.076.535 XP/h); Nv. 300 em Salamence · Meteor Falls (600 abates/h, 1.242.103 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.192 abates/h, 3.875.432 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["water"]}]},"pvp":{"tier":"A","score":64.7,"role":"special","priority":["spa","hp","spd"],"natures":["Modest","Rash","Calm"],"moves":["ThunderShock","Thunder","Thunder Wave","Agility"],"note":"Duelo de referência: 66,1/100 (perfil especial). Gen 3: OU; set \"Standard\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Ice / Hidden Power Grass).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"C","score":32.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["ThunderShock","Thunder","Tail Whip","Sand-Attack"],"note":"Dano estimado por segundo contra um alvo só (boss): 79,5."},"general":{"tier":"C","score":43.4}},
      "136": {"id":136,"name":"Flareon","types":["fire"],"stats":{"hp":65,"atk":130,"def":60,"spa":95,"spd":110,"spe":65},"pve":{"tier":"C","score":27.9,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Bite","Quick Attack","Tackle","Take Down"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.401 abates/h, 986.837 XP/h); Nv. 150 em Houndoom · Rota 43 (799 abates/h, 838.142 XP/h); Nv. 300 em Salamence · Meteor Falls (500 abates/h, 1.035.300 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (859 abates/h, 2.535.310 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":50.1,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Naughty","Sassy"],"moves":["Bite","Tail Whip","Quick Attack","Sand-Attack"],"note":"Duelo de referência: 56,1/100 (perfil físico). Gen 3: NU; set \"Mixed Attacker\" com 1/4 golpes por nível (faltam Double-Edge, Fire Blast / Overheat, Hidden Power Grass / Hidden Power Electric).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"C","score":33.9,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Bite","Quick Attack","Take Down","Tackle"],"note":"Dano estimado por segundo contra um alvo só (boss): 83,3."},"general":{"tier":"C","score":37.3}},
      "139": {"id":139,"name":"Omastar","types":["rock","water"],"stats":{"hp":70,"atk":60,"def":125,"spa":115,"spd":70,"spe":55},"pve":{"tier":"A","score":57.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Hydro Pump","Mud Shot"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.729 abates/h, 1.121.426 XP/h); Nv. 150 em Houndoom · Rota 43 (1.896 abates/h, 1.988.735 XP/h); Nv. 300 em Nightmare Steelix (1.896 abates/h, 3.914.908 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (957 abates/h, 3.556.154 XP/h).","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":61.4,"role":"special","priority":["spa","hp"],"natures":["Modest","Mild","Quiet"],"moves":["Surf","Water Gun","Protect","AncientPower"],"note":"Duelo de referência: 65,5/100 (perfil especial). Gen 3: UU; set \"Defensive Spikes\" com 2/4 golpes por nível (faltam Spikes, Toxic / Ice Beam).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":42,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Hydro Pump","AncientPower"],"note":"Dano estimado por segundo contra um alvo só (boss): 103,4."},"general":{"tier":"A","score":53.7}},
      "141": {"id":141,"name":"Kabutops","types":["rock","water"],"stats":{"hp":60,"atk":115,"def":105,"spa":65,"spd":70,"spe":80},"pve":{"tier":"C","score":31.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Scratch","Waterfall","Dive"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.441 abates/h, 1.003.322 XP/h); Nv. 150 em Houndoom · Rota 43 (1.250 abates/h, 1.311.653 XP/h); Nv. 300 em Salamence · Meteor Falls (480 abates/h, 993.917 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.017 abates/h, 3.002.080 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":48,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Waterfall","Leer","Dive"],"note":"Duelo de referência: 51,9/100 (perfil físico). Gen 3: RU; set \"Swords Dance + Flail\" com 1/4 golpes por nível (faltam Flail, Swords Dance, Rock Slide).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"B","score":37.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Scratch","Waterfall","Dive"],"note":"Dano estimado por segundo contra um alvo só (boss): 92,6."},"general":{"tier":"C","score":39.1}},
      "142": {"id":142,"name":"Aerodactyl","types":["rock","flying"],"stats":{"hp":80,"atk":105,"def":65,"spa":60,"spd":75,"spe":130},"pve":{"tier":"B","score":42.3,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Wing Attack","Bite","Take Down","Fly"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.605 abates/h, 1.134.947 XP/h); Nv. 150 em Xatu · Rota 43 (1.056 abates/h, 928.144 XP/h); Nv. 300 em Salamence · Meteor Falls (799 abates/h, 1.654.712 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.694 abates/h, 5.002.335 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"B","score":60.7,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Bite","Agility","Wing Attack","Rock Smash"],"note":"Duelo de referência: 63,5/100 (perfil físico). Gen 3: OU; set \"Choice Band\" com 1/4 golpes por nível (faltam Earthquake, Hidden Power Rock, Double-Edge).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"A","score":46.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Bite","Take Down","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 113,9, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":49.8}},
      "143": {"id":143,"name":"Snorlax","types":["normal"],"stats":{"hp":160,"atk":110,"def":65,"spa":65,"spd":110,"spe":30},"pve":{"tier":"B","score":40.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Body Slam","Belly Drum","Headbutt","Rollout"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.990 abates/h, 817.894 XP/h); Nv. 150 em Houndoom · Rota 43 (1.134 abates/h, 1.189.706 XP/h); Nv. 300 em Salamence · Meteor Falls (1.017 abates/h, 2.105.421 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.365 abates/h, 4.030.759 XP/h). Com golpe de reforço mantido ativo.","warn":["Belly Drum gasta 50% da vida a cada uso (recarga de 30 s; o Ataque fica no máximo por 10 s). Na caça, conte com poções a cada uso."],"targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":80.5,"role":"physical","priority":["atk","hp","spe","def"],"natures":["Jolly","Naive","Impish"],"moves":["Body Slam","Strength","Amnesia","Defense Curl"],"note":"Duelo de referência: 80,9/100 (perfil físico). Gen 3: OU; set \"Amnesia CurseLax\" com 3/4 golpes por nível (faltam Curse).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":40.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Body Slam","Strength","Tackle","Rollout"],"note":"Dano estimado por segundo contra um alvo só (boss): 99,6."},"general":{"tier":"A","score":53.9}},
      "144": {"id":144,"name":"Articuno","types":["ice","flying"],"stats":{"hp":90,"atk":85,"def":100,"spa":95,"spd":125,"spe":85},"pve":{"tier":"S","score":81,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Powder Snow","Ice Beam","Blizzard","Fly"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (1.763 abates/h, 962.657 XP/h); Nv. 150 em Jumpluff · Rota 43 (2.176 abates/h, 2.039.147 XP/h); Nv. 300 em Salamence · Meteor Falls (2.411 abates/h, 4.993.844 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (2.176 abates/h, 8.406.857 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"A","score":68.7,"role":"special","priority":["spa","hp","spd"],"natures":["Modest","Mild","Calm"],"moves":["Gust","Powder Snow","Agility","Reflect"],"note":"Duelo de referência: 72,6/100 (perfil especial). Gen 3: UUBL; set \"Heal Bell\" com 2/4 golpes por nível (faltam Rest, Heal Bell).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":33,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Powder Snow","Ice Beam","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 81,1, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":60.9}},
      "145": {"id":145,"name":"Zapdos","types":["electric","flying"],"stats":{"hp":90,"atk":90,"def":85,"spa":125,"spd":90,"spe":100},"pve":{"tier":"C","score":33.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Thunder","Thunder Wave","Agility"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (1.763 abates/h, 962.657 XP/h); Nv. 150 em Xatu · Rota 43 (1.154 abates/h, 1.014.020 XP/h); Nv. 300 em Salamence · Meteor Falls (580 abates/h, 1.200.761 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.154 abates/h, 3.749.221 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"A","score":72.4,"role":"special","priority":["spa","hp","spd"],"natures":["Modest","Mild","Quiet"],"moves":["ThunderShock","Thunder","Thunder Wave","Light Screen"],"note":"Duelo de referência: 74,7/100 (perfil especial). Gen 3: OU; set \"Mixed\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Grass / Hidden Power Fighting).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"C","score":35.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Thunder","Thunder Wave","Detect"],"note":"Dano estimado por segundo contra um alvo só (boss): 87,9."},"general":{"tier":"B","score":47.3}},
      "146": {"id":146,"name":"Moltres","types":["fire","flying"],"stats":{"hp":90,"atk":100,"def":90,"spa":125,"spd":85,"spe":90},"pve":{"tier":"S","score":86,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Heat Wave","Ember","Fire Spin"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (2.578 abates/h, 1.407.698 XP/h); Nv. 150 em Jumpluff · Rota 43 (2.020 abates/h, 1.893.013 XP/h); Nv. 300 em Nightmare Steelix (2.266 abates/h, 4.678.746 XP/h); Nv. 520 em Mega Scizor · Relic Forest (2.600 abates/h, 9.656.462 XP/h).","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["flying","grass"]}]},"pvp":{"tier":"A","score":68.2,"role":"special","priority":["spa","hp","spd","def"],"natures":["Quiet","Sassy","Relaxed"],"moves":["Ember","Flamethrower","Heat Wave","Agility"],"note":"Duelo de referência: 73,8/100 (perfil especial). Gen 3: OU; set \"Standard\" com 1/4 golpes por nível (faltam Hidden Power Grass, Will-O-Wisp, Roar / Overheat).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"A","score":48.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Heat Wave","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 119,1, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":67.5}},
      "149": {"id":149,"name":"Dragonite","types":["dragon","flying"],"stats":{"hp":91,"atk":134,"def":95,"spa":100,"spd":100,"spe":80},"pve":{"tier":"B","score":41.3,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Wing Attack","Fly","Strength","Slam"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.327 abates/h, 938.180 XP/h); Nv. 150 em Houndoom · Rota 43 (1.134 abates/h, 1.189.706 XP/h); Nv. 300 em Salamence · Meteor Falls (819 abates/h, 1.695.858 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.212 abates/h, 4.681.176 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":86.5,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Careful"],"moves":["Outrage","Slam","Waterfall","Fly"],"note":"Duelo de referência: 100/100 (perfil físico). Gen 3: UUBL; set \"Standard Dragon Dance\" com 0/4 golpes por nível (faltam Hidden Power Flying, Earthquake, Dragon Dance, Thunder / Thunderbolt / Ice Beam).","smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"S","score":68.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Outrage","Wing Attack","Slam","Wrap"],"note":"Dano estimado por segundo contra um alvo só (boss): 169,2."},"general":{"tier":"S","score":65.5}},
      "150": {"id":150,"name":"Mewtwo","types":["psychic"],"stats":{"hp":106,"atk":110,"def":90,"spa":154,"spd":90,"spe":130},"pve":{"tier":"A","score":55.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","Confusion","Swift","Barrier"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.746 abates/h, 1.234.414 XP/h); Nv. 150 em Donphan · Rota 43 (1.477 abates/h, 1.456.753 XP/h); Nv. 300 em Salamence · Meteor Falls (1.308 abates/h, 2.708.688 XP/h); Nv. 520 em Mega Venusaur · Relic Forest (1.477 abates/h, 5.707.340 XP/h).","targets":[{"types":["grass","poison"]},{"types":["dragon","flying"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":81,"role":"special","priority":["spa","def"],"natures":["Bold","Relaxed","Lax"],"moves":["Psychic","Amnesia","Confusion","Recover"],"note":"Duelo de referência: 83,8/100 (perfil especial). Gen 3: Uber; set \"Calm Mind MonoAttacker\" com 2/4 golpes por nível (faltam Taunt, Calm Mind).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"B","score":40.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","Swift","Confusion","Barrier"],"note":"Dano estimado por segundo contra um alvo só (boss): 100,5."},"general":{"tier":"A","score":59.1}},
      "151": {"id":151,"name":"Mew","types":["psychic"],"stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"pve":{"tier":"A","score":58.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Psychic","Waterfall","Mega Punch"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (2.880 abates/h, 1.183.575 XP/h); Nv. 150 em Pupitar · Ice Path (2.523 abates/h, 1.944.993 XP/h); Nv. 300 em Nightmare Steelix (1.250 abates/h, 2.582.044 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.149 abates/h, 6.346.787 XP/h).","targets":[{"types":["bug","poison"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"B","score":54.5,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Sassy","Relaxed","Quiet"],"moves":["Pound","Mega Punch","Surf","Psychic"],"note":"Duelo de referência: 58,4/100 (perfil misto). Gen 3: Uber; set \"Lum Berry Explosion Lead\" com 0/4 golpes por nível (faltam Thunder Wave, Thunder, Fire Blast / Taunt, Explosion).","smogon":{"tier":"Uber","covered":0,"slots":4}},"boss":{"tier":"B","score":41.1,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Mega Punch","AncientPower","Surf","Psychic"],"note":"Dano estimado por segundo contra um alvo só (boss): 101,1."},"general":{"tier":"B","score":51.5}},
      "154": {"id":154,"name":"Meganium","types":["grass"],"stats":{"hp":80,"atk":82,"def":100,"spa":83,"spd":100,"spe":80},"pve":{"tier":"B","score":46.4,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Razor Leaf","SolarBeam","Leaf Storm","Body Slam"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.647 abates/h, 1.087.763 XP/h); Nv. 150 em Pupitar · Ice Path (2.313 abates/h, 1.783.614 XP/h); Nv. 300 em Nightmare Steelix (580 abates/h, 1.197.282 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.514 abates/h, 5.906.040 XP/h). Usa dano físico e especial.","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"A","score":64.3,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Adamant","Lonely","Brave"],"moves":["Reflect","Razor Leaf","Body Slam","Synthesis"],"note":"Duelo de referência: 68,2/100 (perfil físico). Gen 3: RU; set \"Standard\" com 3/4 golpes por nível (faltam Leech Seed).","smogon":{"tier":"RU","covered":3,"slots":4}},"boss":{"tier":"B","score":36.7,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Energy Ball","Razor Leaf","Body Slam","SolarBeam"],"note":"Dano estimado por segundo contra um alvo só (boss): 90,2."},"general":{"tier":"B","score":49.1}},
      "157": {"id":157,"name":"Typhlosion","types":["fire"],"stats":{"hp":78,"atk":84,"def":78,"spa":109,"spd":85,"spe":100},"pve":{"tier":"S","score":73.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Swift","Leer"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (2.313 abates/h, 1.263.104 XP/h); Nv. 150 em Forretress · Rota 43 (2.704 abates/h, 1.719.565 XP/h); Nv. 300 em Nightmare Steelix (2.035 abates/h, 4.202.723 XP/h); Nv. 520 em Mega Scizor · Relic Forest (2.035 abates/h, 7.558.796 XP/h).","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["bug","flying"]}]},"pvp":{"tier":"B","score":58.4,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Quiet","Mild"],"moves":["Ember","Flamethrower","Swift","Smokescreen"],"note":"Duelo de referência: 62,6/100 (perfil especial). Gen 3: UUBL; set \"Special Sweeper\" com 1/4 golpes por nível (faltam Substitute, Sunny Day, Hidden Power Grass / Thunder Punch).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"B","score":40.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Swift","Leer"],"note":"Dano estimado por segundo contra um alvo só (boss): 100,7."},"general":{"tier":"A","score":57.6}},
      "160": {"id":160,"name":"Feraligatr","types":["water"],"stats":{"hp":85,"atk":105,"def":100,"spa":79,"spd":83,"spe":78},"pve":{"tier":"C","score":30.4,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Bite","Waterfall","Slash","Dive"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.704 abates/h, 1.111.229 XP/h); Nv. 150 em Houndoom · Rota 43 (957 abates/h, 1.004.417 XP/h); Nv. 300 em Salamence · Meteor Falls (480 abates/h, 993.917 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (957 abates/h, 2.827.497 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":65.2,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Slash","Waterfall","Strength","Screech"],"note":"Duelo de referência: 72,4/100 (perfil físico). Gen 3: UU; set \"Physical Sweeper\" com 1/4 golpes por nível (faltam Earthquake, Hidden Power Flying / Rock Slide, Swords Dance).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"B","score":36.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Slash","Waterfall","Dive"],"note":"Dano estimado por segundo contra um alvo só (boss): 89,9."},"general":{"tier":"B","score":44}},
      "162": {"id":162,"name":"Furret","types":["normal"],"stats":{"hp":85,"atk":76,"def":64,"spa":45,"spd":55,"spe":90},"pve":{"tier":"C","score":30.8,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Quick Attack","Strength","Fury Swipes","Slam"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.358 abates/h, 969.335 XP/h); Nv. 150 em Houndoom · Rota 43 (878 abates/h, 921.419 XP/h); Nv. 300 em Salamence · Meteor Falls (600 abates/h, 1.242.103 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (977 abates/h, 2.885.760 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":39.7,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Amnesia","Quick Attack","Slam","Scratch"],"note":"Duelo de referência: 43,3/100 (perfil físico). Gen 3: PU; set \"Wallbreaker\" com 1/4 golpes por nível (faltam Double-Edge / Return, Shadow Ball, Brick Break).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"B","score":38.3,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Quick Attack","Strength","Fury Swipes","Slam"],"note":"Dano estimado por segundo contra um alvo só (boss): 94,2."},"general":{"tier":"C","score":36.3}},
      "164": {"id":164,"name":"Noctowl","types":["normal","flying"],"stats":{"hp":100,"atk":50,"def":50,"spa":76,"spd":96,"spe":70},"pve":{"tier":"D","score":15.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Moonblast","Confusion","Growl","Hypnosis"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (1.192 abates/h, 490.093 XP/h); Nv. 150 em Donphan · Rota 43 (300 abates/h, 295.793 XP/h); Nv. 300 em Salamence · Meteor Falls (360 abates/h, 745.521 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (360 abates/h, 1.390.608 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["ground"]}]},"pvp":{"tier":"C","score":34.2,"role":"special","priority":["spa","spe","hp","spd"],"natures":["Mild","Modest","Timid"],"moves":["Dream Eater","Moonblast","Confusion","Hypnosis"],"note":"Duelo de referência: 37,1/100 (perfil especial). Gen 3: ZU; set \"Specially Defensive\" com 2/4 golpes por nível (faltam Psychic, Whirlwind).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"C","score":27.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Moonblast","Confusion","Dream Eater","Growl"],"note":"Dano estimado por segundo contra um alvo só (boss): 67."},"general":{"tier":"D","score":25.6}},
      "166": {"id":166,"name":"Ledian","types":["bug","flying"],"stats":{"hp":55,"atk":35,"def":50,"spa":55,"spd":110,"spe":85},"pve":{"tier":"D","score":4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Swift","Supersonic","Light Screen","Reflect"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (360 abates/h, 147.952 XP/h); Nv. 150 em Donphan · Rota 43 (120 abates/h, 118.320 XP/h); Nv. 300 em Salamence · Meteor Falls (60 abates/h, 124.260 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (120 abates/h, 390.000 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["ground"]}]},"pvp":{"tier":"D","score":14.6,"role":"special","priority":["spa","hp","spd"],"natures":["Quiet","Modest","Sassy"],"moves":["Swift","Supersonic","Light Screen","Agility"],"note":"Duelo de referência: 13,2/100 (perfil especial). Gen 3: ZU; set \"Dual Screens\" com 3/4 golpes por nível (faltam Substitute).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"D","score":6.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Swift","Supersonic","Light Screen","Reflect"],"note":"Dano estimado por segundo contra um alvo só (boss): 15,1."},"general":{"tier":"D","score":8.2}},
      "168": {"id":168,"name":"Ariados","types":["bug","poison"],"stats":{"hp":70,"atk":90,"def":70,"spa":60,"spd":60,"spe":40},"pve":{"tier":"D","score":10.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Poison Sting","Fury Swipes","Agility","Leech Life"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (957 abates/h, 393.532 XP/h); Nv. 150 em Houndoom · Rota 43 (280 abates/h, 293.714 XP/h); Nv. 300 em Salamence · Meteor Falls (120 abates/h, 248.520 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (300 abates/h, 1.158.871 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"D","score":20.4,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Hasty","Naive","Relaxed"],"moves":["Scary Face","Poison Sting","Night Shade","Agility"],"note":"Duelo de referência: 20,8/100 (perfil misto). Gen 3: ZU; set \"Baton Pass\" com 2/4 golpes por nível (faltam Sludge Bomb, Baton Pass).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":12.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Fury Swipes","Poison Sting","Leech Life","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 30, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":14.3}},
      "169": {"id":169,"name":"Crobat","types":["poison","flying"],"stats":{"hp":85,"atk":90,"def":80,"spa":70,"spd":80,"spe":130},"pve":{"tier":"B","score":39,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Bite","Fly","Poison Fang"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.250 abates/h, 884.022 XP/h); Nv. 150 em Jumpluff · Rota 43 (1.250 abates/h, 1.171.610 XP/h); Nv. 300 em Salamence · Meteor Falls (660 abates/h, 1.366.061 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.250 abates/h, 4.830.235 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"B","score":60.9,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Brave","Naughty"],"moves":["Confuse Ray","Wing Attack","Poison Fang","Screech"],"note":"Duelo de referência: 68,4/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 0/4 golpes por nível (faltam Sludge Bomb, Aerial Ace, Hidden Power Ground / Hidden Power Fighting, Shadow Ball).","smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"B","score":38.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Bite","Poison Fang","Fly"],"note":"Dano estimado por segundo contra um alvo só (boss): 94,3."},"general":{"tier":"B","score":46.1}},
      "171": {"id":171,"name":"Lanturn","types":["water","electric"],"stats":{"hp":125,"atk":58,"def":58,"spa":76,"spd":76,"spe":67},"pve":{"tier":"B","score":44.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Bubble","Hydro Pump","Water Gun"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.698 abates/h, 1.109.072 XP/h); Nv. 150 em Pupitar · Ice Path (2.253 abates/h, 1.737.393 XP/h); Nv. 300 em Nightmare Steelix (1.403 abates/h, 2.896.615 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (600 abates/h, 2.227.510 XP/h).","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"B","score":61.7,"role":"special","priority":["spa","hp","def","spd"],"natures":["Quiet","Sassy","Bold"],"moves":["Surf","Water Gun","Thunder Wave","Hydro Pump"],"note":"Duelo de referência: 62,9/100 (perfil especial). Gen 3: UU; set \"Parafusion\" com 3/4 golpes por nível (faltam Thunderbolt).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"C","score":26.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Bubble","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 65,1."},"general":{"tier":"B","score":44.4}},
      "176": {"id":176,"name":"Togetic","types":["fairy","flying"],"stats":{"hp":55,"atk":40,"def":85,"spa":80,"spd":105,"spe":40},"pve":{"tier":"D","score":23.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Fairy Wind","Wish","Growl","Charm"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (1.641 abates/h, 674.476 XP/h); Nv. 150 em Donphan · Rota 43 (360 abates/h, 354.942 XP/h); Nv. 300 em Salamence · Meteor Falls (600 abates/h, 1.242.103 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (719 abates/h, 2.338.063 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["ground"]}]},"pvp":{"tier":"D","score":24.8,"role":"special","priority":["spa","hp","spd","def"],"natures":["Quiet","Modest","Calm"],"moves":["Fairy Wind","Charm","Wish","Sweet Kiss"],"note":"Duelo de referência: 26,6/100 (perfil especial). Gen 3: PU; set \"Baton Pass\" com 1/4 golpes por nível (faltam Ancient Power, Baton Pass, Fire Blast / Flamethrower).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"D","score":12,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Fairy Wind","Wish","Growl","Charm"],"note":"Dano estimado por segundo contra um alvo só (boss): 29,5."},"general":{"tier":"D","score":20.1}},
      "178": {"id":178,"name":"Xatu","types":["psychic","flying"],"stats":{"hp":65,"atk":75,"def":70,"spa":95,"spd":70,"spe":95},"pve":{"tier":"C","score":37.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","Leer","Night Shade","Wish"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (2.523 abates/h, 1.036.825 XP/h); Nv. 150 em Qwilfish · Rota 27 (1.746 abates/h, 984.737 XP/h); Nv. 300 em Salamence · Meteor Falls (779 abates/h, 1.613.540 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.308 abates/h, 3.862.267 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["poison","water"]}]},"pvp":{"tier":"D","score":33.8,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Gentle","Bold"],"moves":["Psychic","Night Shade","Confuse Ray","Wish"],"note":"Duelo de referência: 32,3/100 (perfil especial). Gen 3: RU; set \"Baton Pass\" com 2/4 golpes por nível (faltam Baton Pass, Calm Mind).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"D","score":18.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","Leer","Night Shade","Wish"],"note":"Dano estimado por segundo contra um alvo só (boss): 45,9."},"general":{"tier":"C","score":30}},
      "181": {"id":181,"name":"Ampharos","types":["electric"],"stats":{"hp":90,"atk":75,"def":75,"spa":115,"spd":90,"spe":55},"pve":{"tier":"B","score":49,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["ThunderShock","Dazzling Gleam","Thunder","Growl"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (1.711 abates/h, 934.438 XP/h); Nv. 150 em Feraligatr · Slowpoke Well (839 abates/h, 962.844 XP/h); Nv. 300 em Salamence · Meteor Falls (1.270 abates/h, 2.629.361 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.676 abates/h, 5.448.436 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["water"]}]},"pvp":{"tier":"A","score":65,"role":"special","priority":["spa","spe","hp"],"natures":["Timid","Hasty","Naive"],"moves":["ThunderShock","Dazzling Gleam","Light Screen","Thunder Wave"],"note":"Duelo de referência: 69,5/100 (perfil especial). Gen 3: UU; set \"Focus Punch\" com 2/4 golpes por nível (faltam Focus Punch, Thunderbolt).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":32.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Thunder","Dazzling Gleam","Growl"],"note":"Dano estimado por segundo contra um alvo só (boss): 80,2."},"general":{"tier":"B","score":48.9}},
      "182": {"id":182,"name":"Bellossom","types":["grass"],"stats":{"hp":75,"atk":80,"def":85,"spa":90,"spd":100,"spe":50},"pve":{"tier":"B","score":42.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["SolarBeam","Energy Ball","Magical Leaf","Moonblast"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.347 abates/h, 964.798 XP/h); Nv. 150 em Donphan · Rota 43 (1.308 abates/h, 1.289.602 XP/h); Nv. 300 em Nightmare Steelix (779 abates/h, 1.608.865 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.308 abates/h, 5.100.861 XP/h).","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":67.6,"role":"special","priority":["spa","spd"],"natures":["Rash","Naughty","Naive"],"moves":["Petal Dance","Moonblast","Energy Ball","Moonlight"],"note":"Duelo de referência: 75,9/100 (perfil especial). Gen 3: NU; set \"Specially Defensive\" com 3/4 golpes por nível (faltam Giga Drain / Hidden Power Grass).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"A","score":44.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Moonblast","Acid","SolarBeam"],"note":"Dano estimado por segundo contra um alvo só (boss): 108,4."},"general":{"tier":"B","score":51.5}},
      "184": {"id":184,"name":"Azumarill","types":["water","fairy"],"stats":{"hp":100,"atk":50,"def":80,"spa":50,"spd":80,"spe":50},"pve":{"tier":"B","score":48.6,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","Water Gun","Rain Dance"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.831 abates/h, 1.163.708 XP/h); Nv. 150 em Pupitar · Ice Path (2.241 abates/h, 1.727.781 XP/h); Nv. 300 em Nightmare Steelix (1.587 abates/h, 3.277.741 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (660 abates/h, 2.449.807 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"B","score":53.9,"role":"mixed","priority":["atk","spa","hp","spe"],"natures":["Brave","Quiet","Naughty"],"moves":["Surf","Charm","Play Rough","Waterfall"],"note":"Duelo de referência: 59,9/100 (perfil misto). Gen 3: NU (sem Huge Power no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Focus Punch, Return, Hidden Power Ghost).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"C","score":29.6,"role":"mixed","priority":["atk","spa","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Surf","Play Rough","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 72,8, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":44}},
      "185": {"id":185,"name":"Sudowoodo","types":["rock"],"stats":{"hp":70,"atk":100,"def":115,"spa":30,"spd":65,"spe":30},"pve":{"tier":"C","score":38.2,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Rock Throw","Rock Slide","Double-Edge","Faint Attack"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (1.928 abates/h, 1.052.562 XP/h); Nv. 150 em Houndoom · Rota 43 (1.076 abates/h, 1.128.212 XP/h); Nv. 300 em Salamence · Meteor Falls (819 abates/h, 1.695.858 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.231 abates/h, 3.635.478 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"D","score":31.9,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Naughty","Brave"],"moves":["Double-Edge","Faint Attack","Low Kick","Rock Slide"],"note":"Duelo de referência: 32,4/100 (perfil físico). Gen 3: NU; set \"Choice Band\" com 2/4 golpes por nível (faltam Earthquake, Focus Punch / Brick Break).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":30.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Low Kick","Rock Throw","Rock Slide"],"note":"Dano estimado por segundo contra um alvo só (boss): 76."},"general":{"tier":"C","score":33.7}},
      "186": {"id":186,"name":"Politoed","types":["water"],"stats":{"hp":90,"atk":75,"def":75,"spa":90,"spd":100,"spe":70},"pve":{"tier":"A","score":58.3,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Surf","Water Gun","Hydro Pump","Rain Dance"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.861 abates/h, 1.176.002 XP/h); Nv. 150 em Pupitar · Ice Path (2.571 abates/h, 1.981.988 XP/h); Nv. 300 em Nightmare Steelix (2.035 abates/h, 4.202.723 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (819 abates/h, 3.041.245 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"C","score":52.1,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Mild","Rash"],"moves":["Surf","Hypnosis","Rain Dance","Hydro Pump"],"note":"Duelo de referência: 54,9/100 (perfil especial). Gen 3: RU; set \"Special Attacker + Hypnosis\" com 2/4 golpes por nível (faltam Ice Beam, Hidden Power Grass / Counter).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"C","score":35.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Rain Dance","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 86,7, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":48.5}},
      "189": {"id":189,"name":"Jumpluff","types":["grass","flying"],"stats":{"hp":75,"atk":55,"def":70,"spa":55,"spd":85,"spe":110},"pve":{"tier":"D","score":21,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Fairy Wind","Mega Drain","Tackle"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.308 abates/h, 537.552 XP/h); Nv. 150 em Pupitar · Ice Path (898 abates/h, 692.502 XP/h); Nv. 300 em Salamence · Meteor Falls (360 abates/h, 745.521 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (719 abates/h, 2.338.063 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["ground","rock"]}]},"pvp":{"tier":"C","score":44.4,"role":"special","priority":["spa","spd","hp","def"],"natures":["Calm","Gentle","Quiet"],"moves":["Energy Ball","Leech Seed","Stun Spore","Synthesis"],"note":"Duelo de referência: 46/100 (perfil especial). Gen 3: RUBL; set \"SubSeed\" com 2/4 golpes por nível (faltam Substitute, Encore).","smogon":{"tier":"RUBL","covered":2,"slots":4}},"boss":{"tier":"D","score":20.7,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Energy Ball","Tackle","Fairy Wind","Mega Drain"],"note":"Dano estimado por segundo contra um alvo só (boss): 50,8."},"general":{"tier":"D","score":28.7}},
      "190": {"id":190,"name":"Aipom","types":["normal"],"stats":{"hp":55,"atk":70,"def":55,"spa":40,"spd":55,"spe":85},"pve":{"tier":"C","score":26.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Scratch","Agility","Strength","Fury Swipes"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.944 abates/h, 798.792 XP/h); Nv. 150 em Houndoom · Rota 43 (759 abates/h, 796.421 XP/h); Nv. 300 em Salamence · Meteor Falls (480 abates/h, 993.917 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (898 abates/h, 2.652.345 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":39.5,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Adamant","Naughty","Jolly"],"moves":["Cut","Scratch","Tickle","Agility"],"note":"Duelo de referência: 43,6/100 (perfil físico). Gen 3: ZU; set \"Annoyer\" com 2/4 golpes por nível (faltam Thunder Wave, Thief).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"C","score":34.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Cut","Strength","Fury Swipes","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 84,4, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":33.4}},
      "192": {"id":192,"name":"Sunflora","types":["grass"],"stats":{"hp":75,"atk":75,"def":55,"spa":105,"spd":85,"spe":30},"pve":{"tier":"A","score":55.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["SolarBeam","Energy Ball","Growth","Giga Drain"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.122 abates/h, 872.004 XP/h); Nv. 150 em Donphan · Rota 43 (1.746 abates/h, 1.721.544 XP/h); Nv. 300 em Nightmare Steelix (1.134 abates/h, 2.341.986 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.746 abates/h, 6.809.354 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"B","score":55.7,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Petal Dance","Energy Ball","SolarBeam","Mega Drain"],"note":"Duelo de referência: 64,2/100 (perfil especial). Gen 3: ZU; set \"Sunny Beam\" com 3/4 golpes por nível (faltam Hidden Power Fire).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"A","score":59.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","SolarBeam","Growth","Mega Drain"],"note":"Dano estimado por segundo contra um alvo só (boss): 145,6, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":56.7}},
      "193": {"id":193,"name":"Yanma","types":["bug","flying"],"stats":{"hp":65,"atk":65,"def":45,"spa":75,"spd":45,"spe":95},"pve":{"tier":"D","score":3.2,"role":"special","priority":["spa"],"natures":["Bold","Brave","Calm"],"moves":["Uproar","Double Team","SonicBoom","Detect"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (360 abates/h, 147.952 XP/h); Nv. 150 em Granbull · Victory Road (120 abates/h, 107.520 XP/h); Nv. 300 em Salamence · Meteor Falls (60 abates/h, 124.260 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (60 abates/h, 195.000 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"D","score":11.1,"role":"special","priority":["spa"],"natures":["Modest","Bold","Calm"],"moves":["Uproar","SonicBoom","Supersonic","Screech"],"note":"Duelo de referência: 9,3/100 (perfil especial). Gen 3: ZU; set \"Reversal Sweeper\" com 1/4 golpes por nível (faltam Substitute / Endure, Reversal, Aerial Ace).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":5.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Uproar","Double Team","SonicBoom","Detect"],"note":"Dano estimado por segundo contra um alvo só (boss): 13,1."},"general":{"tier":"D","score":6.5}},
      "195": {"id":195,"name":"Quagsire","types":["water","ground"],"stats":{"hp":95,"atk":85,"def":85,"spa":65,"spd":65,"spe":35},"pve":{"tier":"B","score":48.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Slam","Strength","Dive"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Houndour · Rota 34 (2.747 abates/h, 1.186.604 XP/h); Nv. 150 em Houndoom · Rota 43 (1.990 abates/h, 2.087.520 XP/h); Nv. 300 em Metagross · Victory Road (957 abates/h, 1.903.510 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.533 abates/h, 4.526.123 XP/h).","targets":[{"types":["bug","poison"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":57.3,"role":"physical","priority":["atk","spe","hp","def"],"natures":["Jolly","Hasty","Impish"],"moves":["Waterfall","Amnesia","Earthquake","Dive"],"note":"Duelo de referência: 57,9/100 (perfil físico). Gen 3: UU; set \"Counter\" com 3/4 golpes por nível (faltam Counter).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"C","score":31.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Waterfall","Strength","Earthquake","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 77,3, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":45.8}},
      "196": {"id":196,"name":"Espeon","types":["psychic"],"stats":{"hp":65,"atk":65,"def":60,"spa":130,"spd":95,"spe":110},"pve":{"tier":"A","score":64.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","Psybeam","Confusion","Swift"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.797 abates/h, 1.270.484 XP/h); Nv. 150 em Granbull · Victory Road (1.746 abates/h, 1.564.406 XP/h); Nv. 300 em Salamence · Meteor Falls (1.477 abates/h, 3.059.772 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.470 abates/h, 7.292.918 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"A","score":63.7,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Mild","Rash"],"moves":["Psybeam","Psychic","Growl","Morning Sun"],"note":"Duelo de referência: 65,6/100 (perfil especial). Gen 3: UUBL; set \"EspyJump\" com 2/4 golpes por nível (faltam Calm Mind, Substitute).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"A","score":48.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Psychic","Swift","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 119,6."},"general":{"tier":"A","score":58.8}},
      "197": {"id":197,"name":"Umbreon","types":["dark"],"stats":{"hp":95,"atk":65,"def":110,"spa":60,"spd":130,"spe":65},"pve":{"tier":"C","score":26.1,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Gentle"],"moves":["Bite","Faint Attack","Dark Pulse","Take Down"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.035 abates/h, 836.474 XP/h); Nv. 150 em Xatu · Rota 43 (1.192 abates/h, 1.048.155 XP/h); Nv. 300 em Salamence · Meteor Falls (480 abates/h, 993.917 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (719 abates/h, 2.124.400 XP/h). Usa dano físico e especial.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"S","score":78.2,"role":"physical","priority":["atk","spd","spe"],"natures":["Careful","Jolly","Naive"],"moves":["Bite","Quick Attack","Screech","Moonlight"],"note":"Duelo de referência: 84,2/100 (perfil físico). Gen 3: UUBL; set \"Mean Look + Baton Pass\" com 3/4 golpes por nível (faltam Taunt).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"C","score":27,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Bite","Quick Attack","Dark Pulse","Faint Attack"],"note":"Dano estimado por segundo contra um alvo só (boss): 66,3."},"general":{"tier":"C","score":43.8}},
      "198": {"id":198,"name":"Murkrow","types":["dark","flying"],"stats":{"hp":60,"atk":85,"def":42,"spa":85,"spd":42,"spe":91},"pve":{"tier":"C","score":35.3,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Peck","Faint Attack","Pursuit","Fly"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.653 abates/h, 1.090.308 XP/h); Nv. 150 em Xatu · Rota 43 (1.076 abates/h, 945.375 XP/h); Nv. 300 em Salamence · Meteor Falls (540 abates/h, 1.118.047 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.384 abates/h, 4.086.585 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"D","score":25.2,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Impish"],"moves":["Faint Attack","Astonish","Fly","Pursuit"],"note":"Duelo de referência: 26,9/100 (perfil físico). Gen 3: NU; set \"Choice Band\" com 0/4 golpes por nível (faltam Drill Peck, Hidden Power Ground / Hidden Power Fighting, Shadow Ball, Double-Edge).","smogon":{"tier":"NU","covered":0,"slots":4}},"boss":{"tier":"C","score":31.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Astonish","Faint Attack","Pursuit","Fly"],"note":"Dano estimado por segundo contra um alvo só (boss): 78,4."},"general":{"tier":"C","score":30.8}},
      "199": {"id":199,"name":"Slowking","types":["water","psychic"],"stats":{"hp":95,"atk":75,"def":80,"spa":100,"spd":110,"spe":30},"pve":{"tier":"A","score":55.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Psychic","Water Gun","Confusion"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.671 abates/h, 1.097.670 XP/h); Nv. 150 em Donphan · Rota 43 (1.944 abates/h, 1.916.325 XP/h); Nv. 300 em Nightmare Steelix (1.421 abates/h, 2.935.397 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.641 abates/h, 4.846.052 XP/h).","targets":[{"types":["bug","poison"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":65.7,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Calm","Modest"],"moves":["Surf","Water Gun","Psychic","Yawn"],"note":"Duelo de referência: 70,4/100 (perfil especial). Gen 3: UU; set \"Calm Mind\" com 2/4 golpes por nível (faltam Calm Mind, Rest).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":32.8,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Psychic","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 80,6."},"general":{"tier":"B","score":51.2}},
      "200": {"id":200,"name":"Misdreavus","types":["ghost"],"stats":{"hp":60,"atk":60,"def":60,"spa":85,"spd":85,"spe":85},"pve":{"tier":"D","score":16.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psybeam","Perish Song","Growl","Confuse Ray"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (1.421 abates/h, 584.236 XP/h); Nv. 150 em Qwilfish · Rota 27 (719 abates/h, 405.744 XP/h); Nv. 300 em Salamence · Meteor Falls (300 abates/h, 621.284 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (540 abates/h, 1.594.202 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["poison","water"]}]},"pvp":{"tier":"D","score":23.6,"role":"special","priority":["spa","spe"],"natures":["Modest","Timid","Quiet"],"moves":["Psybeam","Perish Song","Confuse Ray","Growl"],"note":"Duelo de referência: 18,5/100 (perfil especial). Gen 3: UU; set \"Perish Trapper\" com 2/4 golpes por nível (faltam Taunt / Destiny Bond, Protect).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"D","score":11,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psybeam","Perish Song","Growl","Confuse Ray"],"note":"Dano estimado por segundo contra um alvo só (boss): 27,1."},"general":{"tier":"D","score":17}},
      "201": {"id":201,"name":"Unown","types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"pve":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Hidden Power"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"pvp":{"tier":"D","score":1.9,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Hidden Power"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero.","smogon":{"tier":"ZU","covered":0,"slots":1}},"boss":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Hidden Power"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"general":{"tier":"D","score":0.6}},
      "202": {"id":202,"name":"Wobbuffet","types":["psychic"],"stats":{"hp":190,"atk":33,"def":58,"spa":33,"spd":58,"spe":33},"pve":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Safeguard","Charm","Encore"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"pvp":{"tier":"D","score":14.4,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Safeguard","Charm","Encore"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero.","smogon":{"tier":"UU","covered":4,"slots":4}},"boss":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Safeguard","Charm","Encore"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"general":{"tier":"D","score":4.8}},
      "203": {"id":203,"name":"Girafarig","types":["normal","psychic"],"stats":{"hp":70,"atk":80,"def":65,"spa":90,"spd":65,"spe":85},"pve":{"tier":"B","score":44.7,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Brave"],"moves":["Stomp","Psybeam","Tackle","Strength"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.847 abates/h, 1.170.201 XP/h); Nv. 150 em Houndoom · Rota 43 (1.017 abates/h, 1.066.435 XP/h); Nv. 300 em Salamence · Meteor Falls (1.017 abates/h, 2.105.421 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.533 abates/h, 4.526.123 XP/h). Usa dano físico e especial.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":53.6,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Relaxed","Sassy","Brave"],"moves":["Agility","Psybeam","Crunch","Strength"],"note":"Duelo de referência: 56,2/100 (perfil misto). Gen 3: UU; set \"WishPasser\" com 2/4 golpes por nível (faltam Wish, Substitute).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":39.8,"role":"mixed","priority":["atk","spa"],"natures":["Brave","Lonely","Naughty"],"moves":["Agility","Strength","Psybeam","Stomp"],"note":"Dano estimado por segundo contra um alvo só (boss): 97,9, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":46}},
      "205": {"id":205,"name":"Forretress","types":["bug","steel"],"stats":{"hp":75,"atk":90,"def":140,"spa":60,"spd":60,"spe":40},"pve":{"tier":"D","score":25,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Take Down","Strength","Rapid Spin"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.190 abates/h, 899.888 XP/h); Nv. 150 em Houndoom · Rota 43 (600 abates/h, 629.148 XP/h); Nv. 300 em Salamence · Meteor Falls (480 abates/h, 993.917 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (779 abates/h, 2.300.716 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":47.1,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Naughty","Impish"],"moves":["Double-Edge","Strength","Protect","Take Down"],"note":"Duelo de referência: 38,7/100 (perfil físico). Gen 3: OU; set \"Standard\" com 4/4 golpes por nível.","smogon":{"tier":"OU","covered":4,"slots":4}},"boss":{"tier":"C","score":27.8,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Double-Edge","Take Down","Strength","Rapid Spin"],"note":"Dano estimado por segundo contra um alvo só (boss): 68,5."},"general":{"tier":"C","score":33.3}},
      "206": {"id":206,"name":"Dunsparce","types":["normal"],"stats":{"hp":100,"atk":70,"def":70,"spa":65,"spd":65,"spe":45},"pve":{"tier":"D","score":18.4,"role":"physical","priority":["atk","spe"],"natures":["Brave","Quiet","Relaxed"],"moves":["Take Down","Strength","Pursuit","Rage"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.514 abates/h, 622.406 XP/h); Nv. 150 em Houndoom · Rota 43 (500 abates/h, 524.399 XP/h); Nv. 300 em Salamence · Meteor Falls (360 abates/h, 745.521 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (560 abates/h, 1.653.178 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":38.2,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Relaxed","Brave","Sassy"],"moves":["Glare","Strength","Pursuit","Screech"],"note":"Duelo de referência: 43,1/100 (perfil físico). Gen 3: PUBL; set \"Paraflinch\" com 0/4 golpes por nível (faltam Headbutt, Thunder Wave / Body Slam, Shadow Ball, Rock Slide).","smogon":{"tier":"PUBL","covered":0,"slots":4}},"boss":{"tier":"D","score":23.5,"role":"physical","priority":["atk","spe"],"natures":["Brave","Quiet","Relaxed"],"moves":["Take Down","Strength","Pursuit","Rage"],"note":"Dano estimado por segundo contra um alvo só (boss): 57,9."},"general":{"tier":"D","score":26.7}},
      "207": {"id":207,"name":"Gligar","types":["ground","flying"],"stats":{"hp":65,"atk":75,"def":105,"spa":35,"spd":65,"spe":85},"pve":{"tier":"D","score":22.3,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Slash","Quick Attack","Strength","Faint Attack"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.035 abates/h, 836.474 XP/h); Nv. 150 em Houndoom · Rota 43 (600 abates/h, 629.148 XP/h); Nv. 300 em Salamence · Meteor Falls (360 abates/h, 745.521 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (719 abates/h, 2.124.400 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":41.9,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Impish","Lonely"],"moves":["Slash","Faint Attack","Screech","Harden"],"note":"Duelo de referência: 43,3/100 (perfil físico). Gen 3: UU; set \"Swords Dance\" com 1/4 golpes por nível (faltam Swords Dance, Earthquake, Hidden Power Flying).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"C","score":24.3,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Slash","Quick Attack","Strength","Faint Attack"],"note":"Dano estimado por segundo contra um alvo só (boss): 59,7."},"general":{"tier":"C","score":29.5}},
      "208": {"id":208,"name":"Steelix","types":["steel","ground"],"stats":{"hp":75,"atk":85,"def":200,"spa":55,"spd":65,"spe":30},"pve":{"tier":"D","score":24.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Iron Tail","Double-Edge","Rock Throw","Crunch"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.079 abates/h, 854.516 XP/h); Nv. 150 em Houndoom · Rota 43 (680 abates/h, 712.850 XP/h); Nv. 300 em Salamence · Meteor Falls (440 abates/h, 911.135 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (779 abates/h, 2.300.716 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":60.8,"role":"physical","priority":["atk","spe","hp","spd"],"natures":["Jolly","Adamant","Brave"],"moves":["Iron Tail","Screech","Crunch","Slam"],"note":"Duelo de referência: 63,4/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 2/4 golpes por nível (faltam Earthquake, Explosion).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":30.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Iron Tail","Double-Edge","Rock Throw","Tackle"],"note":"Dano estimado por segundo contra um alvo só (boss): 75,2."},"general":{"tier":"C","score":38.7}},
      "210": {"id":210,"name":"Granbull","types":["fairy"],"stats":{"hp":90,"atk":120,"def":75,"spa":60,"spd":60,"spe":45},"pve":{"tier":"C","score":32.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Play Rough","Bite","Crunch","Take Down"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.216 abates/h, 910.591 XP/h); Nv. 150 em Misdreavus · Burned Tower (1.173 abates/h, 899.724 XP/h); Nv. 300 em Salamence · Meteor Falls (759 abates/h, 1.572.343 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (759 abates/h, 2.932.865 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["ghost"]}]},"pvp":{"tier":"C","score":48.9,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Adamant","Brave"],"moves":["Bite","Play Rough","Tail Whip","Charm"],"note":"Duelo de referência: 54,5/100 (perfil físico). Gen 3: UU; set \"Offensive Utility\" com 0/4 golpes por nível (faltam Return / Body Slam, Focus Punch / Earthquake, Shadow Ball, Heal Bell / Rest).","smogon":{"tier":"UU","covered":0,"slots":4}},"boss":{"tier":"B","score":37.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Take Down","Play Rough","Crunch","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 92,3."},"general":{"tier":"C","score":39.7}},
      "211": {"id":211,"name":"Qwilfish","types":["water","poison"],"stats":{"hp":65,"atk":95,"def":75,"spa":55,"spd":55,"spe":85},"pve":{"tier":"C","score":28.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Pin Missile","Take Down","Waterfall","Dive"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.647 abates/h, 1.087.763 XP/h); Nv. 150 em Houndoom · Rota 43 (1.192 abates/h, 1.250.870 XP/h); Nv. 300 em Salamence · Meteor Falls (400 abates/h, 828.335 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (699 abates/h, 2.273.317 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":44.4,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Naughty","Lonely"],"moves":["Take Down","Waterfall","Harden","Dive"],"note":"Duelo de referência: 43,7/100 (perfil físico). Gen 3: UU; set \"Spiker\" com 2/4 golpes por nível (faltam Sludge Bomb, Destiny Bond / Self-Destruct).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":33.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Take Down","Waterfall","Pin Missile","Dive"],"note":"Dano estimado por segundo contra um alvo só (boss): 82,2."},"general":{"tier":"C","score":35.4}},
      "212": {"id":212,"name":"Scizor","types":["bug","steel"],"stats":{"hp":70,"atk":130,"def":100,"spa":55,"spd":80,"spe":65},"pve":{"tier":"A","score":60.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Quick Attack","Fury Cutter","Swords Dance"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.852 abates/h, 1.172.207 XP/h); Nv. 150 em Granbull · Victory Road (2.035 abates/h, 1.823.554 XP/h); Nv. 300 em Salamence · Meteor Falls (1.459 abates/h, 3.021.301 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.079 abates/h, 6.139.624 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"S","score":76.5,"role":"physical","priority":["atk","hp","spe","spd"],"natures":["Jolly","Hasty","Naive"],"moves":["Metal Claw","Agility","Swords Dance","Wing Attack"],"note":"Duelo de referência: 82,8/100 (perfil físico). Gen 3: UUBL; set \"Swords Dance\" com 2/4 golpes por nível (faltam Silver Wind, Hidden Power Rock).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"S","score":100,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Swords Dance","Quick Attack","Pursuit"],"note":"Dano estimado por segundo contra um alvo só (boss): 246, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":78.9}},
      "213": {"id":213,"name":"Shuckle","types":["bug","rock"],"stats":{"hp":20,"atk":10,"def":230,"spa":10,"spd":230,"spe":5},"pve":{"tier":"D","score":1.9,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Careful"],"moves":["Strength","Wrap","Constrict","Withdraw"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (300 abates/h, 123.297 XP/h); Nv. 150 em Houndoom · Rota 43 (60 abates/h, 62.940 XP/h); Nv. 300 em Salamence · Meteor Falls (0 abates/h, 0 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (60 abates/h, 177.180 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"D","score":11.3,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Sassy","Impish"],"moves":["Strength","Rock Smash","Rest","Withdraw"],"note":"Duelo de referência: 7,7/100 (perfil físico). Gen 3: PU; set \"Mixed Wall\" com 3/4 golpes por nível (faltam Toxic).","smogon":{"tier":"PU","covered":3,"slots":4}},"boss":{"tier":"D","score":3.1,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Strength","Rock Smash","Wrap","Constrict"],"note":"Dano estimado por segundo contra um alvo só (boss): 7,7."},"general":{"tier":"D","score":5.4}},
      "214": {"id":214,"name":"Heracross","types":["bug","fighting"],"stats":{"hp":80,"atk":125,"def":75,"spa":40,"spd":95,"spe":85},"pve":{"tier":"C","score":36.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Brick Break","Horn Attack","Megahorn","Leer"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.460 abates/h, 1.011.190 XP/h); Nv. 150 em Houndoom · Rota 43 (1.676 abates/h, 1.758.588 XP/h); Nv. 300 em Salamence · Meteor Falls (540 abates/h, 1.118.047 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.095 abates/h, 3.559.025 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":63.3,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Brave","Lonely"],"moves":["Brick Break","Take Down","Leer","Strength"],"note":"Duelo de referência: 61,1/100 (perfil físico). Gen 3: OU; set \"Standard\" com 3/4 golpes por nível (faltam Rock Slide).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":53.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Brick Break","Horn Attack","Strength","Megahorn"],"note":"Dano estimado por segundo contra um alvo só (boss): 130,7."},"general":{"tier":"B","score":51.1}},
      "215": {"id":215,"name":"Sneasel","types":["dark","ice"],"stats":{"hp":55,"atk":95,"def":55,"spa":35,"spd":75,"spe":115},"pve":{"tier":"C","score":38,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Metal Claw","Quick Attack","Fury Swipes"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.627 abates/h, 1.079.846 XP/h); Nv. 150 em Xatu · Rota 43 (1.289 abates/h, 1.132.843 XP/h); Nv. 300 em Salamence · Meteor Falls (759 abates/h, 1.572.343 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.270 abates/h, 3.749.157 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"C","score":45.1,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Naughty","Impish"],"moves":["Faint Attack","Slash","Agility","Metal Claw"],"note":"Duelo de referência: 51,1/100 (perfil físico). Gen 3: RU; set \"Physical Attacker\" com 0/4 golpes por nível (faltam Shadow Ball, Brick Break, Double-Edge, Swords Dance).","smogon":{"tier":"RU","covered":0,"slots":4}},"boss":{"tier":"A","score":47.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Agility","Metal Claw","Quick Attack","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 116,3, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":43.5}},
      "217": {"id":217,"name":"Ursaring","types":["normal"],"stats":{"hp":90,"atk":130,"def":75,"spa":75,"spd":75,"spe":55},"pve":{"tier":"B","score":42.5,"role":"physical","priority":["atk"],"natures":["Brave","Quiet","Relaxed"],"moves":["Thrash","Slash","Faint Attack","Fury Swipes"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.076 abates/h, 760.387 XP/h); Nv. 150 em Houndoom · Rota 43 (1.115 abates/h, 1.169.242 XP/h); Nv. 300 em Salamence · Meteor Falls (1.115 abates/h, 2.308.390 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.115 abates/h, 4.305.799 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":78.9,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Careful","Impish","Relaxed"],"moves":["Thrash","Leer","Slash","Play Rough"],"note":"Duelo de referência: 91,3/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 0/4 golpes por nível (faltam Return, Earthquake, Hidden Power Ghost, Focus Punch / Sleep Talk).","smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"S","score":77.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Slash","Play Rough","Faint Attack"],"note":"Dano estimado por segundo contra um alvo só (boss): 191."},"general":{"tier":"S","score":66.3}},
      "219": {"id":219,"name":"Magcargo","types":["fire","rock"],"stats":{"hp":50,"atk":50,"def":120,"spa":80,"spd":80,"spe":30},"pve":{"tier":"A","score":55.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Smog","Yawn"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Sunkern · National Park (2.547 abates/h, 1.046.937 XP/h); Nv. 150 em Forretress · Rota 43 (2.547 abates/h, 1.620.078 XP/h); Nv. 300 em Nightmare Steelix (1.192 abates/h, 2.462.390 XP/h); Nv. 520 em Mega Scizor · Relic Forest (1.746 abates/h, 6.484.601 XP/h).","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["grass"]}]},"pvp":{"tier":"C","score":36.2,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Bold","Mild"],"moves":["Ember","Flamethrower","Harden","Amnesia"],"note":"Duelo de referência: 41/100 (perfil especial). Gen 3: ZU; set \"Specially Defensive\" com 2/4 golpes por nível (faltam Rest, Sleep Talk).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":22.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Smog","Yawn"],"note":"Dano estimado por segundo contra um alvo só (boss): 54,6."},"general":{"tier":"C","score":38.1}},
      "221": {"id":221,"name":"Piloswine","types":["ice","ground"],"stats":{"hp":100,"atk":100,"def":80,"spa":60,"spd":60,"spe":50},"pve":{"tier":"D","score":24.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Horn Attack","Take Down","Strength","Fury Attack"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.266 abates/h, 931.218 XP/h); Nv. 150 em Houndoom · Rota 43 (600 abates/h, 629.148 XP/h); Nv. 300 em Salamence · Meteor Falls (380 abates/h, 786.929 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (799 abates/h, 2.359.423 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"D","score":30,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Jolly","Impish"],"moves":["Horn Attack","Rock Smash","Strength","Amnesia"],"note":"Duelo de referência: 31/100 (perfil físico). Gen 3: PUBL; set \"Choice Band\" com 1/4 golpes por nível (faltam Earthquake, Rock Slide, Double-Edge).","smogon":{"tier":"PUBL","covered":1,"slots":4}},"boss":{"tier":"C","score":26.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Horn Attack","Take Down","Strength","Fury Attack"],"note":"Dano estimado por segundo contra um alvo só (boss): 64,5."},"general":{"tier":"D","score":26.8}},
      "222": {"id":222,"name":"Corsola","types":["water","rock"],"stats":{"hp":55,"atk":55,"def":85,"spa":65,"spd":85,"spe":35},"pve":{"tier":"B","score":41.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","AncientPower","Bubble"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.783 abates/h, 1.143.851 XP/h); Nv. 150 em Pupitar · Ice Path (1.847 abates/h, 1.424.020 XP/h); Nv. 300 em Nightmare Steelix (1.250 abates/h, 2.582.044 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (600 abates/h, 2.227.510 XP/h).","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"D","score":31.9,"role":"special","priority":["spa","hp"],"natures":["Modest","Bold","Calm"],"moves":["Recover","BubbleBeam","AncientPower","Bubble"],"note":"Duelo de referência: 34,2/100 (perfil especial). Gen 3: ZU; set \"Calm Mind\" com 3/4 golpes por nível (faltam Calm Mind).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"C","score":24.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","AncientPower","Bubble"],"note":"Dano estimado por segundo contra um alvo só (boss): 61."},"general":{"tier":"C","score":32.7}},
      "224": {"id":224,"name":"Octillery","types":["water"],"stats":{"hp":75,"atk":105,"def":75,"spa":105,"spd":75,"spe":45},"pve":{"tier":"A","score":65.1,"role":"special","priority":["spa","spe"],"natures":["Quiet","Hasty","Naive"],"moves":["Surf","BubbleBeam","Aurora Beam","Ice Beam"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.831 abates/h, 1.163.708 XP/h); Nv. 150 em Donphan · Rota 43 (2.278 abates/h, 2.245.995 XP/h); Nv. 300 em Nightmare Steelix (1.990 abates/h, 4.109.369 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.250 abates/h, 4.830.235 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"B","score":53.6,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Sassy","Gentle","Relaxed"],"moves":["Surf","BubbleBeam","Waterfall","Ice Beam"],"note":"Duelo de referência: 58,3/100 (perfil misto). Gen 3: NU; set \"Baton Pass Receiver\" com 2/4 golpes por nível (faltam Hidden Power Electric, Substitute).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"B","score":42.8,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Surf","BubbleBeam","Waterfall","Ice Beam"],"note":"Dano estimado por segundo contra um alvo só (boss): 105,4."},"general":{"tier":"A","score":53.8}},
      "225": {"id":225,"name":"Delibird","types":["ice","flying"],"stats":{"hp":45,"atk":55,"def":45,"spa":65,"spd":45,"spe":75},"pve":{"tier":"D","score":4.6,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Fly"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (240 abates/h, 169.678 XP/h); Nv. 150 em Jumpluff · Rota 43 (160 abates/h, 149.920 XP/h); Nv. 300 em Salamence · Meteor Falls (0 abates/h, 0 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (240 abates/h, 708.713 XP/h).","warn":["Só 1 golpe: a espécie não tem outros golpes por nível (HMs e TMs só entram quando rendem)."],"targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"D","score":4,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Fly"],"note":"Duelo de referência: 2,3/100 (perfil físico). Gen 3: ZU; set \"Substitute + 3 Attacks\" com 0/4 golpes por nível (faltam Substitute, Aerial Ace, Ice Beam, Hidden Power Ground).","warn":["Só 1 golpe: a espécie não tem outros golpes por nível (HMs e TMs só entram quando rendem)."],"smogon":{"tier":"ZU","covered":0,"slots":4}},"boss":{"tier":"D","score":3.8,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Fly"],"note":"Dano estimado por segundo contra um alvo só (boss): 9,4.","warn":["Só 1 golpe: a espécie não tem outros golpes por nível (HMs e TMs só entram quando rendem)."]},"general":{"tier":"D","score":4.1}},
      "226": {"id":226,"name":"Mantine","types":["water","flying"],"stats":{"hp":65,"atk":40,"def":70,"spa":80,"spd":140,"spe":70},"pve":{"tier":"A","score":53,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","BubbleBeam","Water Pulse","Bubble"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.930 abates/h, 1.204.074 XP/h); Nv. 150 em Pupitar · Ice Path (2.523 abates/h, 1.944.993 XP/h); Nv. 300 em Nightmare Steelix (1.746 abates/h, 3.605.466 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (719 abates/h, 2.671.867 XP/h).","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"C","score":50.8,"role":"special","priority":["spa","hp","spd","def"],"natures":["Sassy","Relaxed","Quiet"],"moves":["Surf","BubbleBeam","Water Pulse","Agility"],"note":"Duelo de referência: 56/100 (perfil especial). Gen 3: RU; set \"Hazer\" com 1/4 golpes por nível (faltam Ice Beam, Haze, Toxic).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"C","score":30.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","BubbleBeam","Water Pulse","Bubble"],"note":"Dano estimado por segundo contra um alvo só (boss): 75,3."},"general":{"tier":"B","score":44.8}},
      "227": {"id":227,"name":"Skarmory","types":["steel","flying"],"stats":{"hp":65,"atk":80,"def":140,"spa":40,"spd":70,"spe":70},"pve":{"tier":"C","score":31.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Peck","Steel Wing","Fly","Agility"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.231 abates/h, 870.397 XP/h); Nv. 150 em Jumpluff · Rota 43 (878 abates/h, 823.041 XP/h); Nv. 300 em Salamence · Meteor Falls (540 abates/h, 1.118.047 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.250 abates/h, 3.692.385 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"S","score":74.9,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Careful","Lonely"],"moves":["Steel Wing","Peck","Agility","Leer"],"note":"Duelo de referência: 80,9/100 (perfil físico). Gen 3: OU; set \"Defensive Spikes\" com 1/4 golpes por nível (faltam Whirlwind / Roar, Toxic / Taunt, Pursuit / Protect / Drill Peck).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"C","score":31.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Steel Wing","Peck","Agility","Fly"],"note":"Dano estimado por segundo contra um alvo só (boss): 77, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":45.9}},
      "229": {"id":229,"name":"Houndoom","types":["dark","fire"],"stats":{"hp":75,"atk":90,"def":50,"spa":110,"spd":80,"spe":95},"pve":{"tier":"S","score":69.9,"role":"special","priority":["spa"],"natures":["Bold","Brave","Calm"],"moves":["Flamethrower","Ember","Smog","Leer"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (1.990 abates/h, 1.086.545 XP/h); Nv. 150 em Jumpluff · Rota 43 (1.641 abates/h, 1.537.674 XP/h); Nv. 300 em Nightmare Steelix (1.990 abates/h, 4.109.369 XP/h); Nv. 520 em Mega Scizor · Relic Forest (1.990 abates/h, 7.390.895 XP/h).","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["flying","grass"]}]},"pvp":{"tier":"C","score":51.4,"role":"special","priority":["spa","hp","def"],"natures":["Bold","Relaxed","Modest"],"moves":["Ember","Flamethrower","Smog","Leer"],"note":"Duelo de referência: 51/100 (perfil especial). Gen 3: UUBL; set \"Pursuit\" com 2/4 golpes por nível (faltam Pursuit, Will-O-Wisp / Toxic).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":35,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Smog","Leer"],"note":"Dano estimado por segundo contra um alvo só (boss): 86,2."},"general":{"tier":"B","score":52.1}},
      "230": {"id":230,"name":"Kingdra","types":["water","dragon"],"stats":{"hp":75,"atk":95,"def":95,"spa":95,"spd":95,"spe":85},"pve":{"tier":"A","score":58.5,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Surf","Water Gun","Waterfall","Hydro Pump"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.801 abates/h, 1.151.107 XP/h); Nv. 150 em Pupitar · Ice Path (2.790 abates/h, 2.151.364 XP/h); Nv. 300 em Nightmare Steelix (1.896 abates/h, 3.914.908 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (938 abates/h, 3.482.798 XP/h).","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"A","score":70.7,"role":"mixed","priority":["atk","spa","hp","spd"],"natures":["Sassy","Gentle","Relaxed"],"moves":["Surf","Waterfall","Dragon Dance","Smokescreen"],"note":"Duelo de referência: 75,5/100 (perfil misto). Gen 3: UUBL; set \"Rain Dance Sweeper\" com 2/4 golpes por nível (faltam Rain Dance, Ice Beam).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":42.5,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Surf","Waterfall","Water Gun","Dragon Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 104,5, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":57.2}},
      "232": {"id":232,"name":"Donphan","types":["ground"],"stats":{"hp":90,"atk":120,"def":120,"spa":60,"spd":60,"spe":50},"pve":{"tier":"A","score":57.2,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Earthquake","Double-Edge","Take Down","Rapid Spin"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.829 abates/h, 1.162.552 XP/h); Nv. 150 em Houndoom · Rota 43 (2.325 abates/h, 2.438.810 XP/h); Nv. 300 em Metagross · Victory Road (1.173 abates/h, 2.332.009 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.928 abates/h, 5.692.701 XP/h).","targets":[{"types":["bug","poison"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":57,"role":"physical","priority":["atk","hp","def"],"natures":["Brave","Relaxed","Impish"],"moves":["Horn Attack","Growl","Defense Curl","Earthquake"],"note":"Duelo de referência: 58,9/100 (perfil físico). Gen 3: UUBL; set \"Tank\" com 2/4 golpes por nível (faltam Hidden Power Rock, Rest).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":43.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Strength","Earthquake","Take Down"],"note":"Dano estimado por segundo contra um alvo só (boss): 107,6."},"general":{"tier":"B","score":52.6}},
      "233": {"id":233,"name":"Porygon2","types":["normal"],"stats":{"hp":85,"atk":80,"def":90,"spa":105,"spd":95,"spe":60},"pve":{"tier":"C","score":26.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psybeam","Tri Attack","Zap Cannon","Sharpen"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (1.944 abates/h, 798.792 XP/h); Nv. 150 em Granbull · Victory Road (819 abates/h, 733.698 XP/h); Nv. 300 em Salamence · Meteor Falls (620 abates/h, 1.283.435 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (779 abates/h, 2.300.716 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"A","score":64.5,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Modest"],"moves":["Psybeam","Tri Attack","Zap Cannon","Recover"],"note":"Duelo de referência: 74,1/100 (perfil especial). Gen 3: (OU); set \"Standard\" com 1/4 golpes por nível (faltam Ice Beam, Thunderbolt / Thunder / Toxic, Thunder Wave / Toxic).","smogon":{"tier":"(OU)","covered":1,"slots":4}},"boss":{"tier":"D","score":23,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Quiet"],"moves":["Psybeam","Tri Attack","Zap Cannon","Recover"],"note":"Dano estimado por segundo contra um alvo só (boss): 56,5."},"general":{"tier":"C","score":38.1}},
      "234": {"id":234,"name":"Stantler","types":["normal"],"stats":{"hp":73,"atk":95,"def":62,"spa":85,"spd":65,"spe":85},"pve":{"tier":"B","score":39.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Stomp","Take Down","Tackle","Astonish"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.820 abates/h, 1.158.952 XP/h); Nv. 150 em Houndoom · Rota 43 (1.017 abates/h, 1.066.435 XP/h); Nv. 300 em Salamence · Meteor Falls (799 abates/h, 1.654.712 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.327 abates/h, 3.918.594 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":46.7,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Careful","Impish"],"moves":["Take Down","Sand-Attack","Stomp","Leer"],"note":"Duelo de referência: 47,7/100 (perfil físico). Gen 3: RU; set \"Calm Mind\" com 2/4 golpes por nível (faltam Thunderbolt, Psychic / Hidden Power Ice).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"B","score":36.8,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Take Down","Tackle","Stomp","Astonish"],"note":"Dano estimado por segundo contra um alvo só (boss): 90,6."},"general":{"tier":"C","score":41}},
      "235": {"id":235,"name":"Smeargle","types":["normal"],"stats":{"hp":55,"atk":20,"def":35,"spa":20,"spd":45,"spe":75},"pve":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"pvp":{"tier":"D","score":5,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero.","smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"general":{"tier":"D","score":1.7}},
      "237": {"id":237,"name":"Hitmontop","types":["fighting"],"stats":{"hp":50,"atk":95,"def":95,"spa":35,"spd":110,"spe":70},"pve":{"tier":"C","score":29.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Quick Attack","Tackle","Pursuit","Rolling Kick"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.627 abates/h, 1.079.846 XP/h); Nv. 150 em Houndoom · Rota 43 (1.076 abates/h, 1.128.212 XP/h); Nv. 300 em Salamence · Meteor Falls (480 abates/h, 993.917 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (739 abates/h, 2.402.779 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":57,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Brave","Sassy","Relaxed"],"moves":["Rock Smash","Detect","Agility","Rolling Kick"],"note":"Duelo de referência: 60,6/100 (perfil físico). Gen 3: UU; set \"Counter\" com 2/4 golpes por nível (faltam Brick Break / High Jump Kick, Hidden Power Ghost).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":32.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Quick Attack","Strength","Pursuit","Rolling Kick"],"note":"Dano estimado por segundo contra um alvo só (boss): 79,9."},"general":{"tier":"C","score":39.6}},
      "241": {"id":241,"name":"Miltank","types":["normal"],"stats":{"hp":95,"atk":80,"def":105,"spa":40,"spd":70,"spe":100},"pve":{"tier":"B","score":43.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Stomp","Body Slam","Play Rough","Strength"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.947 abates/h, 1.211.306 XP/h); Nv. 150 em Houndoom · Rota 43 (1.365 abates/h, 1.431.855 XP/h); Nv. 300 em Salamence · Meteor Falls (898 abates/h, 1.860.145 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.365 abates/h, 4.030.759 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":75.4,"role":"physical","priority":["atk","spd","spe","hp"],"natures":["Naughty","Adamant","Naive"],"moves":["Body Slam","Strength","Milk Drink","Play Rough"],"note":"Duelo de referência: 77,5/100 (perfil físico). Gen 3: UUBL; set \"Curse\" com 3/4 golpes por nível (faltam Curse).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"A","score":45,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Body Slam","Play Rough","Strength","Stomp"],"note":"Dano estimado por segundo contra um alvo só (boss): 110,7."},"general":{"tier":"A","score":54.6}},
      "242": {"id":242,"name":"Blissey","types":["normal"],"stats":{"hp":255,"atk":10,"def":10,"spa":75,"spd":135,"spe":55},"pve":{"tier":"D","score":5.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Disarming Voice","Growl","Tail Whip","Softboiled"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (600 abates/h, 246.501 XP/h); Nv. 150 em Granbull · Victory Road (120 abates/h, 107.520 XP/h); Nv. 300 em Salamence · Meteor Falls (120 abates/h, 248.520 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (120 abates/h, 463.560 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"D","score":31.6,"role":"special","priority":["spa","hp","spd","spe"],"natures":["Calm","Sassy","Timid"],"moves":["Disarming Voice","Softboiled","Minimize","Light Screen"],"note":"Duelo de referência: 24/100 (perfil especial). Gen 3: OU; set \"Blissey\" com 2/4 golpes por nível (faltam Toxic, Heal Bell).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"D","score":3.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Disarming Voice","Growl","Tail Whip","Softboiled"],"note":"Dano estimado por segundo contra um alvo só (boss): 9,7."},"general":{"tier":"D","score":13.8}},
      "243": {"id":243,"name":"Raikou","types":["electric"],"stats":{"hp":90,"atk":85,"def":75,"spa":115,"spd":100,"spe":115},"pve":{"tier":"B","score":49.4,"role":"special","priority":["spa"],"natures":["Bold","Brave","Calm"],"moves":["ThunderShock","Thunder","Calm Mind","Leer"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Remoraid · Whirl Islands (2.514 abates/h, 1.033.340 XP/h); Nv. 150 em Xatu · Rota 43 (1.797 abates/h, 1.579.569 XP/h); Nv. 300 em Salamence · Meteor Falls (918 abates/h, 1.901.130 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.797 abates/h, 5.840.274 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"A","score":67.4,"role":"special","priority":["spa","hp","spe","spd"],"natures":["Relaxed","Sassy","Timid"],"moves":["ThunderShock","Thunder","Calm Mind","Reflect"],"note":"Duelo de referência: 68,5/100 (perfil especial). Gen 3: OU; set \"Calm Mind Sweeper\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Grass / Hidden Power Ice).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"A","score":45.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Thunder","Calm Mind","Leer"],"note":"Dano estimado por segundo contra um alvo só (boss): 112,9, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":54.2}},
      "244": {"id":244,"name":"Entei","types":["fire"],"stats":{"hp":115,"atk":115,"def":85,"spa":90,"spd":75,"spe":100},"pve":{"tier":"B","score":38.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Stomp","Bite","Strength","Leer"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.470 abates/h, 1.015.032 XP/h); Nv. 150 em Houndoom · Rota 43 (1.076 abates/h, 1.128.212 XP/h); Nv. 300 em Salamence · Meteor Falls (779 abates/h, 1.613.540 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.365 abates/h, 4.030.759 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":61.6,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Sassy","Naughty"],"moves":["Bite","Leer","Calm Mind","Stomp"],"note":"Duelo de referência: 63,2/100 (perfil físico). Gen 3: UUBL; set \"SubCM\" com 2/4 golpes por nível (faltam Substitute, Hidden Power Grass).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":36.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Strength","Stomp","Leer"],"note":"Dano estimado por segundo contra um alvo só (boss): 89,1."},"general":{"tier":"B","score":45.5}},
      "245": {"id":245,"name":"Suicune","types":["water"],"stats":{"hp":100,"atk":75,"def":115,"spa":90,"spd":115,"spe":85},"pve":{"tier":"A","score":63.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","Aurora Beam","Hydro Pump"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.894 abates/h, 1.189.331 XP/h); Nv. 150 em Donphan · Rota 43 (2.136 abates/h, 2.105.645 XP/h); Nv. 300 em Nightmare Steelix (2.136 abates/h, 4.409.896 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (1.056 abates/h, 3.921.648 XP/h).","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":78.6,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Rash","Relaxed"],"moves":["Surf","BubbleBeam","Calm Mind","Hydro Pump"],"note":"Duelo de referência: 79,4/100 (perfil especial). Gen 3: OU; set \"Substitute\" com 3/4 golpes por nível (faltam Substitute).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":48.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","BubbleBeam","Rain Dance","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 119,6, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":63.6}},
      "248": {"id":248,"name":"Tyranitar","types":["rock","dark"],"stats":{"hp":100,"atk":134,"def":110,"spa":95,"spd":100,"spe":61},"pve":{"tier":"A","score":54.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Rock Slide","Crunch","Earthquake"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (1.711 abates/h, 934.438 XP/h); Nv. 150 em Houndoom · Rota 43 (1.990 abates/h, 2.087.520 XP/h); Nv. 300 em Metagross · Victory Road (1.192 abates/h, 2.370.572 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.959 abates/h, 5.785.411 XP/h).","targets":[{"types":["bug","poison"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":76.3,"role":"physical","priority":["atk","spe","hp","def"],"natures":["Jolly","Naive","Hasty"],"moves":["Thrash","Bite","Screech","Earthquake"],"note":"Duelo de referência: 79,9/100 (perfil físico). Gen 3: OU; set \"Fast Dragon Dance\" com 2/4 golpes por nível (faltam Dragon Dance, Hidden Power Bug / Hidden Power Grass / Ice Beam).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"A","score":50.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Bite","Crunch","Rock Slide"],"note":"Dano estimado por segundo contra um alvo só (boss): 123,5."},"general":{"tier":"A","score":60.2}},
      "249": {"id":249,"name":"Lugia","types":["psychic","flying"],"stats":{"hp":106,"atk":90,"def":130,"spa":90,"spd":154,"spe":110},"pve":{"tier":"B","score":47.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Gust","Rain Dance","Hydro Pump"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.555 abates/h, 1.050.195 XP/h); Nv. 150 em Pupitar · Ice Path (2.176 abates/h, 1.677.889 XP/h); Nv. 300 em Nightmare Steelix (1.289 abates/h, 2.661.344 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (997 abates/h, 3.702.625 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"S","score":84.1,"role":"mixed","priority":["atk","spa","spe","def"],"natures":["Naive","Lonely","Mild"],"moves":["Gust","Strength","Recover","Waterfall"],"note":"Duelo de referência: 87,6/100 (perfil misto). Gen 3: Uber; set \"Great Wall\" com 2/4 golpes por nível (faltam Reflect, Toxic).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"C","score":35.6,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Gust","Surf","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 87,6, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":55.8}},
      "250": {"id":250,"name":"Ho-Oh","types":["fire","flying"],"stats":{"hp":106,"atk":130,"def":90,"spa":110,"spd":154,"spe":90},"pve":{"tier":"C","score":36.3,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Strength","Fly","Sacred Fire","Whirlwind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.203 abates/h, 905.272 XP/h); Nv. 150 em Houndoom · Rota 43 (997 abates/h, 1.045.787 XP/h); Nv. 300 em Salamence · Meteor Falls (660 abates/h, 1.366.061 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.421 abates/h, 4.197.688 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":82.5,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Naive","Lax","Naughty"],"moves":["Strength","Sacred Fire","Recover","Fly"],"note":"Duelo de referência: 85,6/100 (perfil físico). Gen 3: Uber; set \"Special Attacker\" com 2/4 golpes por nível (faltam Calm Mind, Thunderbolt / Thunder).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"C","score":33.7,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Strength","Sacred Fire","Fly","Sunny Day"],"note":"Dano estimado por segundo contra um alvo só (boss): 82,9, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":50.8}},
      "251": {"id":251,"name":"Celebi","types":["psychic","grass"],"stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"pve":{"tier":"C","score":32.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Leaf Storm","Cut","Confusion"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (1.694 abates/h, 696.228 XP/h); Nv. 150 em Pupitar · Ice Path (1.514 abates/h, 1.167.579 XP/h); Nv. 300 em Nightmare Steelix (540 abates/h, 1.114.808 XP/h); Nv. 520 em Mega Swampert · Gateon Port (997 abates/h, 3.888.055 XP/h).","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"A","score":73.3,"role":"special","priority":["spa","hp"],"natures":["Modest","Quiet","Mild"],"moves":["Energy Ball","Leech Seed","Confusion","Recover"],"note":"Duelo de referência: 69,4/100 (perfil especial). Gen 3: OU; set \"Utility\" com 4/4 golpes por nível.","smogon":{"tier":"OU","covered":4,"slots":4}},"boss":{"tier":"B","score":40.4,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Energy Ball","Cut","Confusion","AncientPower"],"note":"Dano estimado por segundo contra um alvo só (boss): 99,4."},"general":{"tier":"B","score":48.8}},
      "254": {"id":254,"name":"Sceptile","types":["grass"],"stats":{"hp":70,"atk":85,"def":65,"spa":105,"spd":85,"spe":120},"pve":{"tier":"B","score":41.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Giga Drain","Absorb","Mega Drain"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.079 abates/h, 854.516 XP/h); Nv. 150 em Pupitar · Ice Path (2.079 abates/h, 1.602.997 XP/h); Nv. 300 em Nightmare Steelix (660 abates/h, 1.362.103 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.250 abates/h, 4.876.499 XP/h).","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"A","score":69,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Modest","Bold"],"moves":["Energy Ball","Giga Drain","Absorb","Agility"],"note":"Duelo de referência: 76,3/100 (perfil especial). Gen 3: UUBL; set \"SubSeed\" com 1/4 golpes por nível (faltam Leech Seed, Substitute, Hidden Power Ice / Hidden Power Fire).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"B","score":38.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Giga Drain","Absorb","Mega Drain"],"note":"Dano estimado por segundo contra um alvo só (boss): 95,4."},"general":{"tier":"B","score":49.6}},
      "257": {"id":257,"name":"Blaziken","types":["fire","fighting"],"stats":{"hp":80,"atk":120,"def":70,"spa":110,"spd":70,"spe":80},"pve":{"tier":"S","score":71.9,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Flamethrower","Double Kick","Ember","Slash"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (2.163 abates/h, 1.180.909 XP/h); Nv. 150 em Houndoom · Rota 43 (1.533 abates/h, 1.607.824 XP/h); Nv. 300 em Nightmare Steelix (1.896 abates/h, 3.914.908 XP/h); Nv. 520 em Mega Scizor · Relic Forest (2.163 abates/h, 8.032.777 XP/h).","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":70.5,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Double Kick","Sky Uppercut","Bulk Up","Blaze Kick"],"note":"Duelo de referência: 78/100 (perfil físico). Gen 3: UUBL; set \"Mixed Sweeper\" com 1/4 golpes por nível (faltam Swords Dance / Focus Punch, Rock Slide, Fire Blast / Overheat).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"S","score":70,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double Kick","Sky Uppercut","Bulk Up","Blaze Kick"],"note":"Dano estimado por segundo contra um alvo só (boss): 172,3, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":70.8}},
      "260": {"id":260,"name":"Swampert","types":["water","ground"],"stats":{"hp":100,"atk":110,"def":90,"spa":85,"spd":90,"spe":60},"pve":{"tier":"A","score":60,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Waterfall","Take Down","Dive"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Houndour · Rota 34 (2.842 abates/h, 1.227.802 XP/h); Nv. 150 em Houndoom · Rota 43 (2.325 abates/h, 2.438.810 XP/h); Nv. 300 em Metagross · Victory Road (1.308 abates/h, 2.600.131 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.975 abates/h, 5.831.160 XP/h).","targets":[{"types":["bug","poison"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":72.4,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Protect","Waterfall","Strength","Earthquake"],"note":"Duelo de referência: 72,8/100 (perfil físico). Gen 3: OU; set \"Standard Defensive\" com 3/4 golpes por nível (faltam Ice Beam).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":42.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Take Down","Waterfall","Strength","Earthquake"],"note":"Dano estimado por segundo contra um alvo só (boss): 105,3."},"general":{"tier":"A","score":58.4}},
      "262": {"id":262,"name":"Mightyena","types":["dark"],"stats":{"hp":70,"atk":90,"def":70,"spa":60,"spd":60,"spe":70},"pve":{"tier":"C","score":38,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Take Down","Howl"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.325 abates/h, 955.530 XP/h); Nv. 150 em Xatu · Rota 43 (1.270 abates/h, 1.115.987 XP/h); Nv. 300 em Salamence · Meteor Falls (839 abates/h, 1.736.977 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.270 abates/h, 3.749.157 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"C","score":51.7,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Careful","Adamant"],"moves":["Bite","Howl","Strength","Play Rough"],"note":"Duelo de referência: 58,2/100 (perfil físico). Gen 3: PU; set \"Bulky Heal Bell\" com 2/4 golpes por nível (faltam Heal Bell, Rest / Protect).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"A","score":48.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Take Down","Howl"],"note":"Dano estimado por segundo contra um alvo só (boss): 118,4, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":45.9}},
      "264": {"id":264,"name":"Linoone","types":["normal"],"stats":{"hp":78,"atk":70,"def":61,"spa":50,"spd":61,"spe":100},"pve":{"tier":"B","score":47.3,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Slash","Strength","Headbutt","Belly Drum"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.653 abates/h, 1.090.308 XP/h); Nv. 150 em Houndoom · Rota 43 (1.533 abates/h, 1.607.824 XP/h); Nv. 300 em Salamence · Meteor Falls (898 abates/h, 1.860.145 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.746 abates/h, 5.155.904 XP/h). Com golpe de reforço mantido ativo.","warn":["Belly Drum gasta 50% da vida a cada uso (recarga de 30 s; o Ataque fica no máximo por 10 s). Na caça, conte com poções a cada uso."],"targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":47.9,"role":"physical","priority":["atk","hp"],"natures":["Brave","Adamant","Lonely"],"moves":["Slash","Sand-Attack","Headbutt","Play Rough"],"note":"Duelo de referência: 47,3/100 (perfil físico). Gen 3: UUBL; set \"Substitute + Flail\" com 2/4 golpes por nível (faltam Substitute / Endure, Shadow Ball).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":38.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Play Rough","Slash","Strength","Headbutt"],"note":"Dano estimado por segundo contra um alvo só (boss): 95,3."},"general":{"tier":"B","score":44.6}},
      "267": {"id":267,"name":"Beautifly","types":["bug","flying"],"stats":{"hp":60,"atk":70,"def":50,"spa":90,"spd":50,"spe":65},"pve":{"tier":"D","score":22.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Gust","Silver Wind","Giga Drain","Mega Drain"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (1.746 abates/h, 717.601 XP/h); Nv. 150 em Meganium · National Park (520 abates/h, 606.183 XP/h); Nv. 300 em Salamence · Meteor Falls (340 abates/h, 704.111 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (660 abates/h, 2.548.089 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["grass"]}]},"pvp":{"tier":"D","score":30.2,"role":"special","priority":["spa"],"natures":["Modest","Rash","Mild"],"moves":["Gust","Giga Drain","Morning Sun","Silver Wind"],"note":"Duelo de referência: 32,7/100 (perfil especial). Gen 3: ZU; set \"Paralyzer\" com 3/4 golpes por nível (faltam Substitute).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"C","score":24.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Giga Drain","Mega Drain","Silver Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 59,4."},"general":{"tier":"D","score":25.6}},
      "269": {"id":269,"name":"Dustox","types":["bug","poison"],"stats":{"hp":60,"atk":50,"def":70,"spa":50,"spd":90,"spe":65},"pve":{"tier":"D","score":15,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Psybeam","Whirlwind","Silver Wind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (1.421 abates/h, 584.236 XP/h); Nv. 150 em Meganium · National Park (320 abates/h, 373.108 XP/h); Nv. 300 em Salamence · Meteor Falls (240 abates/h, 497.035 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (380 abates/h, 1.467.846 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["grass"]}]},"pvp":{"tier":"D","score":26.4,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Gentle","Relaxed","Naive"],"moves":["Psybeam","Poison Sting","Protect","Silver Wind"],"note":"Duelo de referência: 26,8/100 (perfil misto). Gen 3: ZU; set \"Specially Defensive\" com 3/4 golpes por nível (faltam Sludge Bomb / Psychic).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"D","score":13.5,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Psybeam","Confusion","Silver Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 33,1."},"general":{"tier":"D","score":18.3}},
      "272": {"id":272,"name":"Ludicolo","types":["water","grass"],"stats":{"hp":80,"atk":70,"def":70,"spa":90,"spd":100,"spe":70},"pve":{"tier":"A","score":56.8,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Surf","Energy Ball","Mega Drain","Hydro Pump"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.878 abates/h, 1.182.794 XP/h); Nv. 150 em Pupitar · Ice Path (2.755 abates/h, 2.124.401 XP/h); Nv. 300 em Nightmare Steelix (1.814 abates/h, 3.745.463 XP/h); Nv. 520 em Mega Swampert · Gateon Port (839 abates/h, 3.270.985 XP/h).","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"B","score":60,"role":"special","priority":["spa","hp","spe","def"],"natures":["Timid","Bold","Calm"],"moves":["Surf","Energy Ball","Mega Drain","Growl"],"note":"Duelo de referência: 62,9/100 (perfil especial). Gen 3: UUBL; set \"Rain Dance Sweeper\" com 2/4 golpes por nível (faltam Ice Beam, Leech Seed / Hidden Power Grass).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":41,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Energy Ball","Rain Dance","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 100,8, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":52.6}},
      "275": {"id":275,"name":"Shiftry","types":["grass","dark"],"stats":{"hp":90,"atk":100,"def":60,"spa":90,"spd":60,"spe":80},"pve":{"tier":"C","score":36,"role":"mixed","priority":["spa","atk","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Faint Attack","Extrasensory","Growth","Energy Ball"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.441 abates/h, 1.003.322 XP/h); Nv. 150 em Xatu · Rota 43 (1.076 abates/h, 945.375 XP/h); Nv. 300 em Salamence · Meteor Falls (660 abates/h, 1.366.061 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.365 abates/h, 4.030.759 XP/h). Com golpe de reforço mantido ativo. Usa dano físico e especial.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"B","score":53.2,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Rash","Mild","Relaxed"],"moves":["Faint Attack","Growth","Energy Ball","Synthesis"],"note":"Duelo de referência: 57,9/100 (perfil misto). Gen 3: RU; set \"Choice Band\" com 2/4 golpes por nível (faltam Brick Break, Shadow Ball).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"A","score":53.7,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Lonely"],"moves":["Faint Attack","Growth","Energy Ball","Extrasensory"],"note":"Dano estimado por segundo contra um alvo só (boss): 132, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":47.6}},
      "277": {"id":277,"name":"Swellow","types":["normal","flying"],"stats":{"hp":60,"atk":85,"def":60,"spa":50,"spd":50,"spe":125},"pve":{"tier":"B","score":48.9,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Peck","Aerial Ace","Wing Attack","Agility"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (2.035 abates/h, 1.438.898 XP/h); Nv. 150 em Jumpluff · Rota 43 (1.365 abates/h, 1.278.978 XP/h); Nv. 300 em Salamence · Meteor Falls (719 abates/h, 1.489.886 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.035 abates/h, 6.009.996 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"B","score":54.5,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Relaxed","Lax"],"moves":["Peck","Quick Attack","Agility","Growl"],"note":"Duelo de referência: 55,1/100 (perfil físico). Gen 3: UUBL; set \"Endeavor\" com 2/4 golpes por nível (faltam Substitute, Baton Pass).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":41.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Quick Attack","Aerial Ace","Wing Attack","Peck"],"note":"Dano estimado por segundo contra um alvo só (boss): 101,6."},"general":{"tier":"B","score":48.2}},
      "279": {"id":279,"name":"Pelipper","types":["water","flying"],"stats":{"hp":60,"atk":50,"def":100,"spa":85,"spd":70,"spe":65},"pve":{"tier":"B","score":48.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Hydro Pump","Agility"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.719 abates/h, 1.117.461 XP/h); Nv. 150 em Pupitar · Ice Path (2.391 abates/h, 1.843.192 XP/h); Nv. 300 em Nightmare Steelix (1.533 abates/h, 3.165.067 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (680 abates/h, 2.523.856 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"C","score":45.8,"role":"special","priority":["spa","spe"],"natures":["Timid","Hasty","Modest"],"moves":["Surf","Water Gun","Hydro Pump","Agility"],"note":"Duelo de referência: 50,6/100 (perfil especial). Gen 3: NU; set \"Defensive\" com 1/4 golpes por nível (faltam Ice Beam / Toxic, Rest, Sleep Talk).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"C","score":27.7,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Hydro Pump","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 68,2, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":40.6}},
      "282": {"id":282,"name":"Gardevoir","types":["psychic","fairy"],"stats":{"hp":68,"atk":65,"def":65,"spa":125,"spd":115,"spe":80},"pve":{"tier":"S","score":100,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Moonblast","Dazzling Gleam","Psychic","Calm Mind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (2.634 abates/h, 1.862.168 XP/h); Nv. 150 em Granbull · Victory Road (2.634 abates/h, 2.359.975 XP/h); Nv. 300 em Salamence · Meteor Falls (2.671 abates/h, 5.531.082 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (2.671 abates/h, 10.317.031 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"S","score":83.3,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Calm","Lax"],"moves":["Calm Mind","Moonblast","Psychic","Hypnosis"],"note":"Duelo de referência: 88/100 (perfil especial). Gen 3: UUBL; set \"Trapper\" com 3/4 golpes por nível (faltam Mean Look).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"S","score":76.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Moonblast","Psychic","Dazzling Gleam","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 188,5, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":86.6}},
      "284": {"id":284,"name":"Masquerain","types":["bug","flying"],"stats":{"hp":70,"atk":60,"def":62,"spa":80,"spd":82,"spe":60},"pve":{"tier":"C","score":28.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Gust","BubbleBeam","Agility","Silver Wind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (2.093 abates/h, 860.408 XP/h); Nv. 150 em Pupitar · Ice Path (1.076 abates/h, 829.220 XP/h); Nv. 300 em Nightmare Steelix (600 abates/h, 1.238.505 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (719 abates/h, 2.671.867 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"D","score":27.5,"role":"special","priority":["spa","spe","hp","def"],"natures":["Quiet","Relaxed","Brave"],"moves":["Gust","BubbleBeam","Stun Spore","Silver Wind"],"note":"Duelo de referência: 30,4/100 (perfil especial). Gen 3: ZU; set \"Defensive\" com 1/4 golpes por nível (faltam Toxic, Hydro Pump, Ice Beam).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":23,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Gust","BubbleBeam","Agility","Silver Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 56,7, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":26.4}},
      "286": {"id":286,"name":"Breloom","types":["grass","fighting"],"stats":{"hp":60,"atk":130,"def":80,"spa":60,"spd":60,"spe":70},"pve":{"tier":"A","score":60.9,"role":"physical","priority":["atk"],"natures":["Adamant","Careful","Gentle"],"moves":["Mach Punch","Sky Uppercut","Seed Bomb","Growth"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Caça do Castelo de Fuchsia (2.358 abates/h, 1.389.144 XP/h); Nv. 150 em Houndoom · Rota 43 (2.358 abates/h, 2.474.044 XP/h); Nv. 300 em Nightmare Steelix (1.095 abates/h, 2.261.350 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.944 abates/h, 6.316.486 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dark","water"]},{"types":["ground","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":65.7,"role":"physical","priority":["atk","spe","hp"],"natures":["Jolly","Hasty","Naive"],"moves":["Growth","Sky Uppercut","Spore","Seed Bomb"],"note":"Duelo de referência: 66,1/100 (perfil físico). Gen 3: OU; set \"Spore\" com 3/4 golpes por nível (faltam Focus Punch).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"S","score":78.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mach Punch","Sky Uppercut","Cut","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 192,8, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":68.3}},
      "289": {"id":289,"name":"Slaking","types":["normal"],"stats":{"hp":110,"atk":130,"def":100,"spa":95,"spd":65,"spe":70},"pve":{"tier":"B","score":39.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Strength","Focus Punch","Play Rough"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.488 abates/h, 1.022.534 XP/h); Nv. 150 em Houndoom · Rota 43 (1.192 abates/h, 1.250.870 XP/h); Nv. 300 em Salamence · Meteor Falls (839 abates/h, 1.736.977 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (997 abates/h, 3.851.168 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":77.3,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Jolly","Naive","Impish"],"moves":["Amnesia","Slack Off","Scratch","Focus Punch"],"note":"Duelo de referência: 84,3/100 (perfil físico). Gen 3: OU (sem Truant no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Double-Edge, Shadow Ball, Hyper Beam / Earthquake).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"A","score":57.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Play Rough","Strength","Focus Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 141,6."},"general":{"tier":"A","score":58.2}},
      "291": {"id":291,"name":"Ninjask","types":["bug","flying"],"stats":{"hp":61,"atk":90,"def":45,"spa":50,"spd":50,"spe":160},"pve":{"tier":"B","score":43.6,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Swords Dance","False Swipe","Metal Claw","Dig"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.640 abates/h, 1.085.172 XP/h); Nv. 150 em Houndoom · Rota 43 (1.514 abates/h, 1.588.573 XP/h); Nv. 300 em Salamence · Meteor Falls (759 abates/h, 1.572.343 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.587 abates/h, 4.687.248 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":39.7,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Relaxed","Adamant"],"moves":["Slash","Metal Claw","Agility","Swords Dance"],"note":"Duelo de referência: 41,3/100 (perfil físico). Gen 3: RUBL; set \"Swords Dance\" com 1/4 golpes por nível (faltam Silver Wind, Aerial Ace, Hidden Power Ground).","smogon":{"tier":"RUBL","covered":1,"slots":4}},"boss":{"tier":"A","score":58.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Swords Dance","Metal Claw","Scratch","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 144,1, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":47.3}},
      "292": {"id":292,"name":"Shedinja","types":["bug","ghost"],"stats":{"hp":1,"atk":90,"def":45,"spa":30,"spd":30,"spe":40},"pve":{"tier":"D","score":20.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Scratch","Leech Life","Dig"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.241 abates/h, 921.035 XP/h); Nv. 150 em Houndoom · Rota 43 (600 abates/h, 629.148 XP/h); Nv. 300 em Salamence · Meteor Falls (300 abates/h, 621.284 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (540 abates/h, 1.594.202 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"D","score":11.3,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Gentle","Sassy"],"moves":["Metal Claw","Confuse Ray","Fury Swipes","Dig"],"note":"Duelo de referência: 8,6/100 (perfil físico). Gen 3: ZU (sem Wonder Guard no jogo); set \"The Shed\" com 1/4 golpes por nível (faltam Swords Dance / Baton Pass, Hidden Power Fighting, Protect / Toxic / Silver Wind).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":18.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Fury Swipes","Leech Life","Dig"],"note":"Dano estimado por segundo contra um alvo só (boss): 45,1."},"general":{"tier":"D","score":16.6}},
      "295": {"id":295,"name":"Exploud","types":["normal"],"stats":{"hp":104,"atk":91,"def":63,"spa":91,"spd":63,"spe":68},"pve":{"tier":"B","score":48.3,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Hasty"],"moves":["Stomp","Hyper Voice","Howl","Uproar"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.614 abates/h, 1.074.327 XP/h); Nv. 150 em Houndoom · Rota 43 (1.421 abates/h, 1.491.153 XP/h); Nv. 300 em Salamence · Meteor Falls (1.134 abates/h, 2.348.791 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.587 abates/h, 4.687.248 XP/h). Com golpe de reforço mantido ativo. Usa dano físico e especial.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":54.8,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Brave","Careful","Impish"],"moves":["Strength","Pound","Screech","Rest"],"note":"Duelo de referência: 63,1/100 (perfil físico). Gen 3: RU; set \"Mixed Attacker\" com 0/4 golpes por nível (faltam Return, Shadow Ball / Earthquake, Substitute / Earthquake, Flamethrower / Fire Blast / Overheat).","smogon":{"tier":"RU","covered":0,"slots":4}},"boss":{"tier":"A","score":48.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Stomp","Hyper Voice","Howl"],"note":"Dano estimado por segundo contra um alvo só (boss): 118,3, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":50.4}},
      "297": {"id":297,"name":"Hariyama","types":["fighting"],"stats":{"hp":144,"atk":120,"def":60,"spa":40,"spd":60,"spe":50},"pve":{"tier":"B","score":38.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Arm Thrust","Vital Throw","Belly Drum","Whirlwind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.380 abates/h, 978.214 XP/h); Nv. 150 em Houndoom · Rota 43 (1.533 abates/h, 1.607.824 XP/h); Nv. 300 em Salamence · Meteor Falls (660 abates/h, 1.366.061 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.192 abates/h, 3.875.432 XP/h). Com golpe de reforço mantido ativo.","warn":["Belly Drum gasta 50% da vida a cada uso (recarga de 30 s; o Ataque fica no máximo por 10 s). Na caça, conte com poções a cada uso."],"targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":54.9,"role":"physical","priority":["atk","spe","hp"],"natures":["Jolly","Hasty","Naive"],"moves":["Seismic Toss","Strength","Vital Throw","Sand-Attack"],"note":"Duelo de referência: 58,9/100 (perfil físico). Gen 3: UUBL; set \"Offensive\" com 1/4 golpes por nível (faltam Cross Chop / Focus Punch, Brick Break / Rock Slide, Hidden Power Bug / Hidden Power Ghost / Rock Slide).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"C","score":35.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Arm Thrust","Strength","Vital Throw","Knock Off"],"note":"Dano estimado por segundo contra um alvo só (boss): 86,9."},"general":{"tier":"C","score":43}},
      "299": {"id":299,"name":"Nosepass","types":["rock"],"stats":{"hp":30,"atk":45,"def":135,"spa":45,"spd":90,"spe":30},"pve":{"tier":"D","score":21.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Rock Throw","Rock Slide","Tackle","Zap Cannon"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Ledyba · Rota 30 (1.928 abates/h, 792.313 XP/h); Nv. 150 em Houndoom · Rota 43 (560 abates/h, 587.262 XP/h); Nv. 300 em Salamence · Meteor Falls (380 abates/h, 786.929 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (640 abates/h, 1.888.943 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"D","score":23.8,"role":"physical","priority":["atk","hp","def"],"natures":["Lax","Naughty","Impish"],"moves":["Harden","Rock Throw","Thunder Wave","Zap Cannon"],"note":"Duelo de referência: 26,5/100 (perfil físico). Gen 3: ZU; set \"Wall\" com 1/4 golpes por nível (faltam Earthquake, Protect, Explosion).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":13.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Rock Throw","Zap Cannon","Rock Slide"],"note":"Dano estimado por segundo contra um alvo só (boss): 33,1."},"general":{"tier":"D","score":19.5}},
      "301": {"id":301,"name":"Delcatty","types":["normal"],"stats":{"hp":70,"atk":65,"def":65,"spa":55,"spd":55,"spe":70},"pve":{"tier":"C","score":30.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Covet","Strength","Play Rough"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.253 abates/h, 926.159 XP/h); Nv. 150 em Houndoom · Rota 43 (799 abates/h, 838.142 XP/h); Nv. 300 em Salamence · Meteor Falls (620 abates/h, 1.283.435 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (957 abates/h, 2.827.497 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"D","score":30.3,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Adamant","Naughty"],"moves":["Double-Edge","Strength","Charm","Tail Whip"],"note":"Duelo de referência: 33,8/100 (perfil físico). Gen 3: ZU; set \"Special Wall\" com 1/4 golpes por nível (faltam Body Slam / Hidden Power Grass, Wish, Protect).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"C","score":35.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Covet","Strength","Play Rough"],"note":"Dano estimado por segundo contra um alvo só (boss): 86,7."},"general":{"tier":"C","score":31.9}},
      "302": {"id":302,"name":"Sableye","types":["dark","ghost"],"stats":{"hp":50,"atk":75,"def":75,"spa":65,"spd":65,"spe":50},"pve":{"tier":"D","score":16.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Fury Swipes","Astonish","Knock Off"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (1.308 abates/h, 537.552 XP/h); Nv. 150 em Xatu · Rota 43 (660 abates/h, 579.801 XP/h); Nv. 300 em Salamence · Meteor Falls (300 abates/h, 621.284 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (480 abates/h, 1.417.208 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"D","score":29.9,"role":"physical","priority":["atk","spe","hp","def"],"natures":["Impish","Relaxed","Brave"],"moves":["Faint Attack","Detect","Leer","Confuse Ray"],"note":"Duelo de referência: 29,8/100 (perfil físico). Gen 3: NU; set \"Wall\" com 2/4 golpes por nível (faltam Toxic, Recover).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"D","score":19.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Fury Swipes","Astonish","Knock Off"],"note":"Dano estimado por segundo contra um alvo só (boss): 47,4."},"general":{"tier":"D","score":21.8}},
      "303": {"id":303,"name":"Mawile","types":["steel","fairy"],"stats":{"hp":50,"atk":85,"def":85,"spa":55,"spd":55,"spe":50},"pve":{"tier":"C","score":27,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Play Rough","Faint Attack"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.290 abates/h, 941.139 XP/h); Nv. 150 em Xatu · Rota 43 (819 abates/h, 719.778 XP/h); Nv. 300 em Salamence · Meteor Falls (580 abates/h, 1.200.761 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (580 abates/h, 2.239.758 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"C","score":41.8,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Adamant","Gentle"],"moves":["Iron Defense","Play Rough","Faint Attack","Strength"],"note":"Duelo de referência: 47,7/100 (perfil físico). Gen 3: PU; set \"Defensive\" com 1/4 golpes por nível (faltam Seismic Toss / Hidden Power Steel, Toxic, Protect).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"C","score":29.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Play Rough","Crunch","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 71,6."},"general":{"tier":"C","score":32.6}},
      "306": {"id":306,"name":"Aggron","types":["steel","rock"],"stats":{"hp":70,"atk":110,"def":180,"spa":60,"spd":60,"spe":50},"pve":{"tier":"C","score":31.4,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Metal Claw","Headbutt","Tackle","Iron Tail"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.108 abates/h, 866.237 XP/h); Nv. 150 em Granbull · Victory Road (1.036 abates/h, 928.505 XP/h); Nv. 300 em Salamence · Meteor Falls (660 abates/h, 1.366.061 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.036 abates/h, 3.060.130 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"A","score":63,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Metal Claw","Iron Tail","Protect","Roar"],"note":"Duelo de referência: 68,8/100 (perfil físico). Gen 3: RU; set \"Choice Band\" com 2/4 golpes por nível (faltam Earthquake, Rock Slide).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"B","score":42.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Iron Tail","Double-Edge","Headbutt"],"note":"Dano estimado por segundo contra um alvo só (boss): 105,4."},"general":{"tier":"B","score":45.7}},
      "308": {"id":308,"name":"Medicham","types":["fighting","psychic"],"stats":{"hp":60,"atk":60,"def":75,"spa":60,"spd":75,"spe":80},"pve":{"tier":"C","score":36.2,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Hi Jump Kick","Ice Punch","Meditate","ThunderPunch"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.944 abates/h, 798.792 XP/h); Nv. 150 em Houndoom · Rota 43 (1.289 abates/h, 1.351.937 XP/h); Nv. 300 em Salamence · Meteor Falls (839 abates/h, 1.736.977 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (997 abates/h, 3.240.046 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":37.9,"role":"mixed","priority":["atk","spa","hp","spd"],"natures":["Gentle","Lax","Brave"],"moves":["Confusion","ThunderPunch","Ice Punch","Recover"],"note":"Duelo de referência: 39,9/100 (perfil misto). Gen 3: NU (sem Pure Power no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Shadow Ball, Rock Slide, Fake Out / Focus Punch).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"B","score":35.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Hi Jump Kick","Meditate","Fire Punch","Ice Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 88, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":36.6}},
      "310": {"id":310,"name":"Manectric","types":["electric"],"stats":{"hp":70,"atk":75,"def":60,"spa":105,"spd":60,"spe":105},"pve":{"tier":"D","score":16.3,"role":"special","priority":["spa"],"natures":["Bold","Brave","Calm"],"moves":["Thunder","Leer","Thunder Wave","Howl"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (957 abates/h, 522.795 XP/h); Nv. 150 em Feraligatr · Slowpoke Well (440 abates/h, 505.062 XP/h); Nv. 300 em Salamence · Meteor Falls (280 abates/h, 579.869 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (440 abates/h, 1.633.971 XP/h).","targets":[{"types":["bug","flying"]},{"types":["dragon","flying"]},{"types":["water"]}]},"pvp":{"tier":"D","score":15.1,"role":"special","priority":["spa"],"natures":["Modest","Rash","Bold"],"moves":["Thunder","Thunder Wave","Leer","Howl"],"note":"Duelo de referência: 12,5/100 (perfil especial). Gen 3: RUBL; set \"Special Sweeper\" com 0/4 golpes por nível (faltam Thunderbolt, Substitute, Crunch, Hidden Power Ice / Hidden Power Grass).","smogon":{"tier":"RUBL","covered":0,"slots":4}},"boss":{"tier":"D","score":10.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Thunder","Leer","Thunder Wave","Howl"],"note":"Dano estimado por segundo contra um alvo só (boss): 26,2."},"general":{"tier":"D","score":14}},
      "311": {"id":311,"name":"Plusle","types":["electric"],"stats":{"hp":60,"atk":50,"def":40,"spa":85,"spd":75,"spe":95},"pve":{"tier":"D","score":13.6,"role":"special","priority":["spa"],"natures":["Bold","Brave","Calm"],"moves":["Thunder","Growl","Thunder Wave","Fake Tears"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Remoraid · Whirl Islands (957 abates/h, 393.532 XP/h); Nv. 150 em Xatu · Rota 43 (440 abates/h, 386.715 XP/h); Nv. 300 em Salamence · Meteor Falls (200 abates/h, 414.198 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (440 abates/h, 1.633.971 XP/h).","targets":[{"types":["bug","flying"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"D","score":18.9,"role":"special","priority":["spa","hp"],"natures":["Modest","Mild","Rash"],"moves":["Thunder","Thunder Wave","Fake Tears","Agility"],"note":"Duelo de referência: 15,2/100 (perfil especial). Gen 3: NU; set \"Special Attacker\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Ice / Hidden Power Grass).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"D","score":8.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Thunder","Growl","Thunder Wave","Fake Tears"],"note":"Dano estimado por segundo contra um alvo só (boss): 22."},"general":{"tier":"D","score":13.8}},
      "312": {"id":312,"name":"Minun","types":["electric"],"stats":{"hp":60,"atk":40,"def":50,"spa":75,"spd":85,"spe":95},"pve":{"tier":"D","score":12.9,"role":"special","priority":["spa"],"natures":["Bold","Brave","Calm"],"moves":["Thunder","Growl","Thunder Wave","Charm"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Remoraid · Whirl Islands (957 abates/h, 393.532 XP/h); Nv. 150 em Xatu · Rota 43 (440 abates/h, 386.715 XP/h); Nv. 300 em Salamence · Meteor Falls (200 abates/h, 414.198 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (440 abates/h, 1.429.835 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"D","score":14.7,"role":"special","priority":["spa","hp","spd"],"natures":["Calm","Gentle","Modest"],"moves":["Thunder","Thunder Wave","Charm","Growl"],"note":"Duelo de referência: 11/100 (perfil especial). Gen 3: PU; set \"Support\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Grass / Seismic Toss / Hidden Power Ice).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"D","score":8.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Thunder","Growl","Thunder Wave","Charm"],"note":"Dano estimado por segundo contra um alvo só (boss): 19,9."},"general":{"tier":"D","score":11.9}},
      "313": {"id":313,"name":"Volbeat","types":["bug"],"stats":{"hp":65,"atk":73,"def":55,"spa":47,"spd":75,"spe":85},"pve":{"tier":"C","score":26,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Quick Attack","Tail Glow","Play Rough"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.266 abates/h, 931.218 XP/h); Nv. 150 em Houndoom · Rota 43 (620 abates/h, 650.084 XP/h); Nv. 300 em Salamence · Meteor Falls (560 abates/h, 1.159.408 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (560 abates/h, 2.162.624 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"D","score":31.1,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Adamant","Relaxed"],"moves":["Confuse Ray","Quick Attack","Moonlight","Play Rough"],"note":"Duelo de referência: 31,5/100 (perfil físico). Gen 3: ZU; set \"Wallbreaker\" com 3/4 golpes por nível (faltam Brick Break).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"C","score":28.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Quick Attack","Tackle","Play Rough"],"note":"Dano estimado por segundo contra um alvo só (boss): 70,8."},"general":{"tier":"D","score":28.6}},
      "314": {"id":314,"name":"Illumise","types":["bug"],"stats":{"hp":65,"atk":47,"def":55,"spa":73,"spd":75,"spe":85},"pve":{"tier":"D","score":16.5,"role":"physical","priority":["atk"],"natures":["Brave","Quiet","Relaxed"],"moves":["Quick Attack","Tackle","Play Rough","Covet"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.676 abates/h, 689.018 XP/h); Nv. 150 em Houndoom · Rota 43 (420 abates/h, 440.538 XP/h); Nv. 300 em Salamence · Meteor Falls (320 abates/h, 662.699 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (420 abates/h, 1.240.141 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"D","score":22.7,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Impish","Adamant","Lonely"],"moves":["Charm","Quick Attack","Moonlight","Play Rough"],"note":"Duelo de referência: 23,6/100 (perfil físico). Gen 3: ZU; set \"Support\" com 1/4 golpes por nível (faltam Thunderbolt, Ice Punch, Thunder Wave / Light Screen).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":17.6,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Quick Attack","Tackle","Play Rough","Covet"],"note":"Dano estimado por segundo contra um alvo só (boss): 43,3."},"general":{"tier":"D","score":18.9}},
      "315": {"id":315,"name":"Roselia","types":["grass","poison"],"stats":{"hp":50,"atk":60,"def":45,"spa":100,"spd":80,"spe":65},"pve":{"tier":"B","score":47.6,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Energy Ball","Magical Leaf","Growth","Mega Drain"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.203 abates/h, 905.272 XP/h); Nv. 150 em Donphan · Rota 43 (1.587 abates/h, 1.565.062 XP/h); Nv. 300 em Nightmare Steelix (779 abates/h, 1.608.865 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.587 abates/h, 6.190.406 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":62.3,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Sassy","Bold"],"moves":["Petal Dance","Stun Spore","Synthesis","Giga Drain"],"note":"Duelo de referência: 70,2/100 (perfil especial). Gen 3: NU; set \"Defensive Spikes\" com 3/4 golpes por nível (faltam Spikes).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"A","score":60.8,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Petal Dance","Magical Leaf","Growth","Mega Drain"],"note":"Dano estimado por segundo contra um alvo só (boss): 149,6, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":56.9}},
      "317": {"id":317,"name":"Swalot","types":["poison"],"stats":{"hp":100,"atk":73,"def":83,"spa":73,"spd":83,"spe":55},"pve":{"tier":"C","score":29.8,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Sludge","Sludge Bomb","Body Slam","Pound"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Sunkern · National Park (2.122 abates/h, 872.004 XP/h); Nv. 150 em Granbull · Victory Road (1.076 abates/h, 963.659 XP/h); Nv. 300 em Salamence · Meteor Falls (540 abates/h, 1.118.047 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (779 abates/h, 3.009.707 XP/h). Usa dano físico e especial.","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"C","score":49.1,"role":"mixed","priority":["atk","spa","hp","spd"],"natures":["Naughty","Brave","Quiet"],"moves":["Body Slam","Strength","Sludge Bomb","Amnesia"],"note":"Duelo de referência: 51,8/100 (perfil misto). Gen 3: PU; set \"Specially Defensive\" com 3/4 golpes por nível (faltam Explosion).","smogon":{"tier":"PU","covered":3,"slots":4}},"boss":{"tier":"C","score":28.2,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Sludge","Body Slam","Strength","Sludge Bomb"],"note":"Dano estimado por segundo contra um alvo só (boss): 69,4."},"general":{"tier":"C","score":35.7}},
      "319": {"id":319,"name":"Sharpedo","types":["water","dark"],"stats":{"hp":70,"atk":120,"def":40,"spa":95,"spd":40,"spe":95},"pve":{"tier":"B","score":45.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Agility","Strength"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.814 abates/h, 1.156.435 XP/h); Nv. 150 em Xatu · Rota 43 (1.477 abates/h, 1.298.667 XP/h); Nv. 300 em Salamence · Meteor Falls (1.017 abates/h, 2.105.421 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.477 abates/h, 4.362.872 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"B","score":61.1,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Bite","Crunch","Agility","Waterfall"],"note":"Duelo de referência: 68,5/100 (perfil físico). Gen 3: RU; set \"Sharknado\" com 1/4 golpes por nível (faltam Hydro Pump, Ice Beam, Endure).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"A","score":61.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Agility","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 150,6, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":55.8}},
      "321": {"id":321,"name":"Wailord","types":["water"],"stats":{"hp":170,"atk":90,"def":45,"spa":90,"spd":45,"spe":60},"pve":{"tier":"A","score":59.9,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Surf","Water Pulse","Water Gun","Hydro Pump"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.878 abates/h, 1.182.794 XP/h); Nv. 150 em Pupitar · Ice Path (2.866 abates/h, 2.209.441 XP/h); Nv. 300 em Nightmare Steelix (2.050 abates/h, 4.233.244 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (839 abates/h, 3.114.984 XP/h).","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"B","score":60.2,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Relaxed","Sassy","Quiet"],"moves":["Surf","Waterfall","Strength","Rest"],"note":"Duelo de referência: 66,6/100 (perfil misto). Gen 3: NU; set \"Offensive\" com 2/4 golpes por nível (faltam Self-Destruct, Ice Beam).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"B","score":41.5,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Waterfall","Water Pulse","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 102."},"general":{"tier":"A","score":53.9}},
      "323": {"id":323,"name":"Camerupt","types":["fire","ground"],"stats":{"hp":70,"atk":100,"def":70,"spa":105,"spd":75,"spe":40},"pve":{"tier":"S","score":68.8,"role":"mixed","priority":["atk","spa"],"natures":["Mild","Rash","Quiet"],"moves":["Flamethrower","Earthquake","Double-Edge","Rock Slide"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (1.830 abates/h, 999.421 XP/h); Nv. 150 em Houndoom · Rota 43 (2.149 abates/h, 2.254.582 XP/h); Nv. 300 em Metagross · Victory Road (1.746 abates/h, 3.471.025 XP/h); Nv. 520 em Mega Scizor · Relic Forest (2.005 abates/h, 7.447.393 XP/h). Usa dano físico e especial.","targets":[{"types":["bug","steel"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":58.3,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Quiet","Rash","Mild"],"moves":["Growl","Flamethrower","Amnesia","Earthquake"],"note":"Duelo de referência: 61,8/100 (perfil misto). Gen 3: RU; set \"Physically Defensive\" com 3/4 golpes por nível (faltam Protect / Explosion).","smogon":{"tier":"RU","covered":3,"slots":4}},"boss":{"tier":"B","score":41.6,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Double-Edge","Flamethrower","Earthquake","Take Down"],"note":"Dano estimado por segundo contra um alvo só (boss): 102,3."},"general":{"tier":"A","score":56.2}},
      "324": {"id":324,"name":"Torkoal","types":["fire"],"stats":{"hp":70,"atk":85,"def":140,"spa":85,"spd":70,"spe":20},"pve":{"tier":"A","score":64.9,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Flamethrower","Heat Wave","Ember","Fire Spin"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Sunkern · National Park (2.688 abates/h, 1.104.638 XP/h); Nv. 150 em Forretress · Rota 43 (2.688 abates/h, 1.709.366 XP/h); Nv. 300 em Nightmare Steelix (1.694 abates/h, 3.498.077 XP/h); Nv. 520 em Mega Scizor · Relic Forest (1.847 abates/h, 6.859.676 XP/h).","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["grass"]}]},"pvp":{"tier":"B","score":58.1,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Sassy","Relaxed","Quiet"],"moves":["Flamethrower","Protect","Body Slam","Amnesia"],"note":"Duelo de referência: 64,6/100 (perfil misto). Gen 3: NU; set \"Tank\" com 2/4 golpes por nível (faltam Toxic, Hidden Power Grass / Rock Slide).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":26.3,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Flamethrower","Body Slam","Heat Wave","Ember"],"note":"Dano estimado por segundo contra um alvo só (boss): 64,6."},"general":{"tier":"B","score":49.8}},
      "326": {"id":326,"name":"Grumpig","types":["psychic"],"stats":{"hp":80,"atk":45,"def":65,"spa":90,"spd":110,"spe":80},"pve":{"tier":"B","score":45.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","Psybeam","Confuse Ray","Rest"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (2.831 abates/h, 1.163.708 XP/h); Nv. 150 em Qwilfish · Rota 27 (1.990 abates/h, 1.122.365 XP/h); Nv. 300 em Salamence · Meteor Falls (957 abates/h, 1.982.982 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.694 abates/h, 5.002.335 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["poison","water"]}]},"pvp":{"tier":"C","score":43.2,"role":"special","priority":["spa","hp","spd"],"natures":["Modest","Quiet","Calm"],"moves":["Psybeam","Psychic","Confuse Ray","Rest"],"note":"Duelo de referência: 42,5/100 (perfil especial). Gen 3: UU; set \"Special Sweeper\" com 2/4 golpes por nível (faltam Calm Mind, Hidden Power Dark / Fire Punch / Ice Punch).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":24.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psybeam","Psychic","Rest","Confuse Ray"],"note":"Dano estimado por segundo contra um alvo só (boss): 59,9."},"general":{"tier":"C","score":37.7}},
      "327": {"id":327,"name":"Spinda","types":["normal"],"stats":{"hp":60,"atk":60,"def":60,"spa":60,"spd":60,"spe":60},"pve":{"tier":"C","score":27.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Strength","Dizzy Punch","Psybeam"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.203 abates/h, 905.272 XP/h); Nv. 150 em Houndoom · Rota 43 (600 abates/h, 629.148 XP/h); Nv. 300 em Salamence · Meteor Falls (540 abates/h, 1.118.047 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (898 abates/h, 2.652.345 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":35.7,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Thrash","Psybeam","Faint Attack","Dizzy Punch"],"note":"Duelo de referência: 41,3/100 (perfil físico). Gen 3: ZU; set \"Calm Mind + Baton Pass\" com 1/4 golpes por nível (faltam Thunder Punch / Substitute / Snatch, Calm Mind, Baton Pass).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"B","score":41.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Uproar","Psybeam","Dizzy Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 101,9."},"general":{"tier":"C","score":34.7}},
      "330": {"id":330,"name":"Flygon","types":["ground","dragon"],"stats":{"hp":80,"atk":100,"def":80,"spa":80,"spd":80,"spe":100},"pve":{"tier":"C","score":36.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dig","Crunch","Strength","Fly"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.733 abates/h, 1.123.353 XP/h); Nv. 150 em Houndoom · Rota 43 (1.115 abates/h, 1.169.242 XP/h); Nv. 300 em Metagross · Victory Road (540 abates/h, 1.073.238 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.384 abates/h, 4.086.585 XP/h).","targets":[{"types":["bug","poison"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"B","score":57.6,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Screech","Crunch","Strength","Dig"],"note":"Duelo de referência: 63,7/100 (perfil físico). Gen 3: OU; set \"Offensive\" com 0/4 golpes por nível (faltam Earthquake, Rock Slide, Hidden Power Bug, Substitute / Fire Blast).","smogon":{"tier":"OU","covered":0,"slots":4}},"boss":{"tier":"B","score":36.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Strength","Dig"],"note":"Dano estimado por segundo contra um alvo só (boss): 89,8."},"general":{"tier":"C","score":43.5}},
      "332": {"id":332,"name":"Cacturne","types":["grass","dark"],"stats":{"hp":70,"atk":115,"def":60,"spa":115,"spd":60,"spe":55},"pve":{"tier":"B","score":40.3,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Energy Ball","Needle Arm","Faint Attack","Growth"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.163 abates/h, 888.926 XP/h); Nv. 150 em Pupitar · Ice Path (1.641 abates/h, 1.265.258 XP/h); Nv. 300 em Salamence · Meteor Falls (480 abates/h, 993.917 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.477 abates/h, 5.762.005 XP/h). Com golpe de reforço mantido ativo. Usa dano físico e especial.","targets":[{"types":["ground","water"]},{"types":["dragon","flying"]},{"types":["ground","rock"]}]},"pvp":{"tier":"C","score":38.7,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Needle Arm","Sand-Attack","Pin Missile"],"note":"Duelo de referência: 41,8/100 (perfil físico). Gen 3: NU; set \"Bulky Spikes\" com 2/4 golpes por nível (faltam Giga Drain, Hidden Power Dark).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"A","score":56,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Faint Attack","Energy Ball","Needle Arm","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 137,7, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":45}},
      "334": {"id":334,"name":"Altaria","types":["dragon","flying"],"stats":{"hp":75,"atk":70,"def":90,"spa":70,"spd":105,"spe":80},"pve":{"tier":"C","score":38,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Peck","Sky Attack","Dragon Dance","Fly"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.605 abates/h, 1.134.947 XP/h); Nv. 150 em Jumpluff · Rota 43 (1.154 abates/h, 1.080.929 XP/h); Nv. 300 em Salamence · Meteor Falls (500 abates/h, 1.035.300 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.605 abates/h, 4.740.451 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"B","score":59,"role":"mixed","priority":["atk","spa","hp","spd"],"natures":["Relaxed","Sassy","Quiet"],"moves":["Peck","Dragon Dance","DragonBreath","Fury Attack"],"note":"Duelo de referência: 65/100 (perfil misto). Gen 3: UU; set \"Staller\" com 1/4 golpes por nível (faltam Toxic / Hidden Power Grass, Fire Blast / Flamethrower, Rest).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"B","score":37,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dragon Dance","Take Down","Peck","Sky Attack"],"note":"Dano estimado por segundo contra um alvo só (boss): 91,1, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":44.7}},
      "335": {"id":335,"name":"Zangoose","types":["normal"],"stats":{"hp":73,"atk":115,"def":60,"spa":60,"spd":60,"spe":90},"pve":{"tier":"A","score":59.3,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Slash","Swords Dance","Strength","Crush Claw"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.431 abates/h, 999.295 XP/h); Nv. 150 em Houndoom · Rota 43 (1.365 abates/h, 1.431.855 XP/h); Nv. 300 em Salamence · Meteor Falls (1.365 abates/h, 2.826.855 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.431 abates/h, 7.179.848 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":70.7,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Quick Attack","Scratch","Detect","Swords Dance"],"note":"Duelo de referência: 74,9/100 (perfil físico). Gen 3: UUBL; set \"Swords Dance\" com 2/4 golpes por nível (faltam Return, Shadow Ball).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"S","score":97.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Swords Dance","Strength","Crush Claw"],"note":"Dano estimado por segundo contra um alvo só (boss): 239,7, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":75.8}},
      "336": {"id":336,"name":"Seviper","types":["poison"],"stats":{"hp":73,"atk":100,"def":60,"spa":100,"spd":60,"spe":65},"pve":{"tier":"C","score":28.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Poison Tail","Bite","Poison Fang","Crunch"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.497 abates/h, 1.026.195 XP/h); Nv. 150 em Xatu · Rota 43 (957 abates/h, 841.642 XP/h); Nv. 300 em Salamence · Meteor Falls (480 abates/h, 993.917 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (719 abates/h, 2.779.058 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"C","score":48.6,"role":"physical","priority":["atk","spe","hp","def"],"natures":["Adamant","Lonely","Brave"],"moves":["Crunch","Strength","Screech","Glare"],"note":"Duelo de referência: 53,1/100 (perfil físico). Gen 3: PU; set \"Mixed Breaker\" com 2/4 golpes por nível (faltam Sludge Bomb, Earthquake).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"C","score":30.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Poison Tail","Lick","Crunch","Poison Fang"],"note":"Dano estimado por segundo contra um alvo só (boss): 75."},"general":{"tier":"C","score":36}},
      "337": {"id":337,"name":"Lunatone","types":["rock","psychic"],"stats":{"hp":70,"atk":55,"def":65,"spa":95,"spd":85,"spe":70},"pve":{"tier":"B","score":43.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Moonblast","Confusion","Harden"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (2.895 abates/h, 1.189.993 XP/h); Nv. 150 em Qwilfish · Rota 27 (1.746 abates/h, 984.737 XP/h); Nv. 300 em Salamence · Meteor Falls (1.017 abates/h, 2.105.421 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.421 abates/h, 4.197.688 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["poison","water"]}]},"pvp":{"tier":"C","score":39.8,"role":"special","priority":["spa"],"natures":["Modest","Mild","Quiet"],"moves":["Moonblast","Psychic","Confusion","Hypnosis"],"note":"Duelo de referência: 38,5/100 (perfil especial). Gen 3: UU; set \"Calm Mind + Baton Pass\" com 2/4 golpes por nível (faltam Baton Pass, Calm Mind).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":31.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Moonblast","Psychic","Confusion","Harden"],"note":"Dano estimado por segundo contra um alvo só (boss): 76,9."},"general":{"tier":"C","score":38.1}},
      "338": {"id":338,"name":"Solrock","types":["rock","psychic"],"stats":{"hp":70,"atk":95,"def":85,"spa":55,"spd":65,"spe":70},"pve":{"tier":"C","score":32.6,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Careful"],"moves":["Rock Throw","Rock Slide","Tackle","Harden"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (1.746 abates/h, 953.310 XP/h); Nv. 150 em Houndoom · Rota 43 (898 abates/h, 942.198 XP/h); Nv. 300 em Salamence · Meteor Falls (640 abates/h, 1.324.755 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (878 abates/h, 3.262.298 XP/h).","targets":[{"types":["bug","flying"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"D","score":24.7,"role":"physical","priority":["atk"],"natures":["Adamant","Naughty","Careful"],"moves":["Tackle","Rock Throw","Rock Slide","Harden"],"note":"Duelo de referência: 19,6/100 (perfil físico). Gen 3: UU; set \"Reflect\" com 2/4 golpes por nível (faltam Reflect, Earthquake).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"D","score":22.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Tackle","Rock Throw","Rock Slide","Harden"],"note":"Dano estimado por segundo contra um alvo só (boss): 55."},"general":{"tier":"D","score":26.6}},
      "340": {"id":340,"name":"Whiscash","types":["water","ground"],"stats":{"hp":110,"atk":78,"def":73,"spa":76,"spd":71,"spe":60},"pve":{"tier":"A","score":64.2,"role":"mixed","priority":["atk","spa"],"natures":["Hasty","Naive","Mild"],"moves":["Surf","Earthquake","Water Gun","Dive"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Houndour · Rota 34 (2.840 abates/h, 1.226.676 XP/h); Nv. 150 em Houndoom · Rota 43 (2.523 abates/h, 2.646.301 XP/h); Nv. 300 em Nightmare Steelix (1.694 abates/h, 3.498.077 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.694 abates/h, 5.002.335 XP/h). Usa dano físico e especial.","targets":[{"types":["bug","poison"]},{"types":["ground","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":71.2,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Tickle","Waterfall","Rest","Earthquake"],"note":"Duelo de referência: 79,4/100 (perfil físico). Gen 3: NU; set \"Defensive\" com 2/4 golpes por nível (faltam Ice Beam, Protect / Sleep Talk).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"B","score":37.7,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Surf","Waterfall","Strength","Earthquake"],"note":"Dano estimado por segundo contra um alvo só (boss): 92,7."},"general":{"tier":"A","score":57.7}},
      "342": {"id":342,"name":"Crawdaunt","types":["water","dark"],"stats":{"hp":63,"atk":120,"def":85,"spa":90,"spd":55,"spe":55},"pve":{"tier":"B","score":45.1,"role":"physical","priority":["atk"],"natures":["Hasty","Jolly","Naive"],"moves":["Cut","ViceGrip","Swords Dance","Dive"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.742 abates/h, 1.127.101 XP/h); Nv. 150 em Houndoom · Rota 43 (1.711 abates/h, 1.795.284 XP/h); Nv. 300 em Salamence · Meteor Falls (859 abates/h, 1.778.066 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.459 abates/h, 4.308.016 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":64.2,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Careful","Adamant"],"moves":["Waterfall","Crabhammer","Swords Dance","ViceGrip"],"note":"Duelo de referência: 72/100 (perfil físico). Gen 3: NU; set \"Special Attacker\" com 2/4 golpes por nível (faltam Crunch, Ice Beam).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"S","score":77.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Waterfall","Crabhammer","Strength","Swords Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 191,5, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":62.4}},
      "344": {"id":344,"name":"Claydol","types":["ground","psychic"],"stats":{"hp":60,"atk":70,"def":105,"spa":70,"spd":120,"spe":75},"pve":{"tier":"C","score":25.8,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Psybeam","Confusion","Strength","Rock Tomb"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.746 abates/h, 717.601 XP/h); Nv. 150 em Qwilfish · Rota 27 (898 abates/h, 506.577 XP/h); Nv. 300 em Salamence · Meteor Falls (520 abates/h, 1.076.677 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (997 abates/h, 2.943.955 XP/h). Usa dano físico e especial.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["poison","water"]}]},"pvp":{"tier":"C","score":44.6,"role":"special","priority":["spa","hp","def","spd"],"natures":["Modest","Mild","Bold"],"moves":["Psybeam","Mud-Slap","Confusion","Cosmic Power"],"note":"Duelo de referência: 41,9/100 (perfil especial). Gen 3: OU; set \"Utility\" com 2/4 golpes por nível (faltam Earthquake, Psychic).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"C","score":24.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","AncientPower","Confusion","Hyper Beam"],"note":"Dano estimado por segundo contra um alvo só (boss): 61,3."},"general":{"tier":"C","score":31.8}},
      "346": {"id":346,"name":"Cradily","types":["rock","grass"],"stats":{"hp":86,"atk":81,"def":97,"spa":81,"spd":107,"spe":43},"pve":{"tier":"D","score":23.1,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Energy Ball","Strength","Acid","AncientPower"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.694 abates/h, 696.228 XP/h); Nv. 150 em Pupitar · Ice Path (839 abates/h, 646.649 XP/h); Nv. 300 em Salamence · Meteor Falls (420 abates/h, 869.736 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (739 abates/h, 2.402.779 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["ground","rock"]}]},"pvp":{"tier":"B","score":55.5,"role":"mixed","priority":["spa","atk","spe","hp"],"natures":["Naive","Hasty","Gentle"],"moves":["Energy Ball","Strength","Amnesia","AncientPower"],"note":"Duelo de referência: 60,7/100 (perfil misto). Gen 3: UU; set \"Staller\" com 1/4 golpes por nível (faltam Barrier, Toxic, Rest).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"C","score":29.7,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Energy Ball","Strength","Acid","AncientPower"],"note":"Dano estimado por segundo contra um alvo só (boss): 73."},"general":{"tier":"C","score":36.1}},
      "348": {"id":348,"name":"Armaldo","types":["rock","bug"],"stats":{"hp":75,"atk":125,"def":100,"spa":70,"spd":80,"spe":45},"pve":{"tier":"C","score":29.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Rock Blast","Metal Claw","Slash","Scratch"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.216 abates/h, 910.591 XP/h); Nv. 150 em Houndoom · Rota 43 (640 abates/h, 671.013 XP/h); Nv. 300 em Salamence · Meteor Falls (580 abates/h, 1.200.761 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.076 abates/h, 3.175.987 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":44.9,"role":"physical","priority":["atk","hp","spe","spd"],"natures":["Adamant","Naughty","Lonely"],"moves":["Protect","Metal Claw","Fury Cutter","Rock Blast"],"note":"Duelo de referência: 46,4/100 (perfil físico). Gen 3: UUBL; set \"Rapid Spin\" com 1/4 golpes por nível (faltam Hidden Power Bug / Earthquake, Rapid Spin, Swords Dance / Rest).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"C","score":33.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Strength","Rock Blast","Fury Cutter"],"note":"Dano estimado por segundo contra um alvo só (boss): 82,3."},"general":{"tier":"C","score":36.1}},
      "350": {"id":350,"name":"Milotic","types":["water"],"stats":{"hp":95,"atk":60,"def":79,"spa":100,"spd":125,"spe":81},"pve":{"tier":"A","score":65.8,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Water Pulse","Water Gun","Rain Dance"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.930 abates/h, 1.204.074 XP/h); Nv. 150 em Houndoom · Rota 43 (2.163 abates/h, 2.268.816 XP/h); Nv. 300 em Nightmare Steelix (2.163 abates/h, 4.466.258 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (1.134 abates/h, 4.212.172 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":79.6,"role":"special","priority":["spa","hp","def","spd"],"natures":["Modest","Bold","Calm"],"moves":["Surf","Recover","Water Gun","Rain Dance"],"note":"Duelo de referência: 81,2/100 (perfil especial). Gen 3: OU; set \"Standard\" com 3/4 golpes por nível (faltam Toxic).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":44,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Surf","Water Pulse","Water Gun","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 108,3, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":63.1}},
      "351": {"id":351,"name":"Castform","types":["normal"],"stats":{"hp":70,"atk":70,"def":70,"spa":70,"spd":70,"spe":70},"pve":{"tier":"C","score":27.7,"role":"special","priority":["spa"],"natures":["Gentle","Lax","Lonely"],"moves":["Powder Snow","Tackle","Ember","Weather Ball"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.384 abates/h, 568.773 XP/h); Nv. 150 em Jumpluff · Rota 43 (719 abates/h, 674.082 XP/h); Nv. 300 em Salamence · Meteor Falls (719 abates/h, 1.489.886 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (719 abates/h, 2.779.058 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"D","score":23.5,"role":"special","priority":["spa","spe"],"natures":["Naive","Timid","Hasty"],"moves":["Tackle","Ember","Weather Ball","Sunny Day"],"note":"Duelo de referência: 22,9/100 (perfil especial). Gen 3: ZU; set \"Sunny Day\" com 2/4 golpes por nível (faltam Thunderbolt / Ice Beam, Solar Beam).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":21.1,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Tackle","Rain Dance","Weather Ball","Sunny Day"],"note":"Dano estimado por segundo contra um alvo só (boss): 51,9, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":24.1}},
      "352": {"id":352,"name":"Kecleon","types":["normal"],"stats":{"hp":60,"atk":90,"def":70,"spa":60,"spd":120,"spe":40},"pve":{"tier":"C","score":27.9,"role":"physical","priority":["atk"],"natures":["Adamant","Careful","Gentle"],"moves":["Slash","Cut","Faint Attack","Strength"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.241 abates/h, 921.035 XP/h); Nv. 150 em Houndoom · Rota 43 (779 abates/h, 817.288 XP/h); Nv. 300 em Salamence · Meteor Falls (600 abates/h, 1.242.103 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (600 abates/h, 2.316.874 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":37.7,"role":"physical","priority":["atk","spe"],"natures":["Relaxed","Sassy","Brave"],"moves":["Slash","Strength","Screech","Faint Attack"],"note":"Duelo de referência: 42,8/100 (perfil físico). Gen 3: NU; set \"Choice Band\" com 0/4 golpes por nível (faltam Return, Shadow Ball, Focus Punch / Brick Break, Trick).","smogon":{"tier":"NU","covered":0,"slots":4}},"boss":{"tier":"C","score":30,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Slash","Cut","Faint Attack","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 73,8."},"general":{"tier":"C","score":31.9}},
      "354": {"id":354,"name":"Banette","types":["ghost"],"stats":{"hp":64,"atk":115,"def":65,"spa":83,"spd":63,"spe":65},"pve":{"tier":"D","score":16.4,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Faint Attack","Curse","Knock Off","Night Shade"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (1.134 abates/h, 466.129 XP/h); Nv. 150 em Xatu · Rota 43 (660 abates/h, 579.801 XP/h); Nv. 300 em Salamence · Meteor Falls (300 abates/h, 621.284 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (540 abates/h, 1.594.202 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"C","score":34.5,"role":"physical","priority":["atk","hp","def"],"natures":["Jolly","Hasty","Adamant"],"moves":["Faint Attack","Curse","Screech","Knock Off"],"note":"Duelo de referência: 31,8/100 (perfil físico). Gen 3: RU; set \"Support\" com 3/4 golpes por nível (faltam Hidden Power Fighting).","smogon":{"tier":"RU","covered":3,"slots":4}},"boss":{"tier":"D","score":18.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Curse","Knock Off","Night Shade"],"note":"Dano estimado por segundo contra um alvo só (boss): 46,3, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":23.2}},
      "356": {"id":356,"name":"Dusclops","types":["ghost"],"stats":{"hp":40,"atk":70,"def":130,"spa":60,"spd":130,"spe":25},"pve":{"tier":"D","score":18,"role":"physical","priority":["atk"],"natures":["Adamant","Careful","Gentle"],"moves":["Shadow Punch","Curse","Pursuit","Bind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (1.587 abates/h, 652.374 XP/h); Nv. 150 em Misdreavus · Burned Tower (779 abates/h, 597.578 XP/h); Nv. 300 em Salamence · Meteor Falls (300 abates/h, 621.284 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (540 abates/h, 1.594.202 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["ghost"]}]},"pvp":{"tier":"C","score":41.9,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Sassy","Relaxed"],"moves":["Shadow Punch","Bind","Curse","Leer"],"note":"Duelo de referência: 40,7/100 (perfil físico). Gen 3: UUBL; set \"Staller\" com 2/4 golpes por nível (faltam Focus Punch / Seismic Toss, Pain Split / Rest).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"D","score":21,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Shadow Punch","Curse","Bind","Astonish"],"note":"Dano estimado por segundo contra um alvo só (boss): 51,7, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":27}},
      "357": {"id":357,"name":"Tropius","types":["grass","flying"],"stats":{"hp":99,"atk":68,"def":83,"spa":72,"spd":87,"spe":51},"pve":{"tier":"B","score":38.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["SolarBeam","Gust","Energy Ball","Growth"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.017 abates/h, 718.751 XP/h); Nv. 150 em Pupitar · Ice Path (1.746 abates/h, 1.346.157 XP/h); Nv. 300 em Nightmare Steelix (660 abates/h, 1.362.103 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.250 abates/h, 4.876.499 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"C","score":52.9,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Synthesis","Leer","Razor Leaf","Body Slam"],"note":"Duelo de referência: 60,8/100 (perfil físico). Gen 3: ZU; set \"Bulky Disruptor\" com 2/4 golpes por nível (faltam Hidden Power Grass, Leech Seed).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"B","score":40,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Growth","Magical Leaf","SolarBeam"],"note":"Dano estimado por segundo contra um alvo só (boss): 98,4, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":43.9}},
      "358": {"id":358,"name":"Chimecho","types":["psychic"],"stats":{"hp":65,"atk":50,"def":70,"spa":95,"spd":80,"spe":65},"pve":{"tier":"B","score":40.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Confusion","Uproar","Growl"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (2.772 abates/h, 1.139.155 XP/h); Nv. 150 em Qwilfish · Rota 27 (1.746 abates/h, 984.737 XP/h); Nv. 300 em Salamence · Meteor Falls (779 abates/h, 1.613.540 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.477 abates/h, 4.362.872 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["poison","water"]}]},"pvp":{"tier":"D","score":30.3,"role":"special","priority":["spa","spe"],"natures":["Modest","Rash","Timid"],"moves":["Psychic","Confusion","Uproar","Yawn"],"note":"Duelo de referência: 27,9/100 (perfil especial). Gen 3: NU; set \"Defensive Support\" com 3/4 golpes por nível (faltam Reflect / Light Screen).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"D","score":22.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Confusion","Uproar","Growl"],"note":"Dano estimado por segundo contra um alvo só (boss): 54,9."},"general":{"tier":"C","score":30.9}},
      "359": {"id":359,"name":"Absol","types":["dark"],"stats":{"hp":65,"atk":130,"def":60,"spa":75,"spd":60,"spe":75},"pve":{"tier":"B","score":49.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Brave","Lonely"],"moves":["Bite","Swords Dance","Quick Attack","Scratch"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.719 abates/h, 1.117.461 XP/h); Nv. 150 em Xatu · Rota 43 (1.421 abates/h, 1.249.498 XP/h); Nv. 300 em Salamence · Meteor Falls (1.250 abates/h, 2.589.546 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.250 abates/h, 4.830.235 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"B","score":57.2,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Bite","Swords Dance","Slash","Leer"],"note":"Duelo de referência: 62/100 (perfil físico). Gen 3: RU; set \"Swords Dance + Baton Pass\" com 2/4 golpes por nível (faltam Shadow Ball / Substitute, Baton Pass).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"S","score":73.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Brave","Lonely"],"moves":["Bite","Quick Attack","Swords Dance","Scratch"],"note":"Dano estimado por segundo contra um alvo só (boss): 180,5, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":60}},
      "362": {"id":362,"name":"Glalie","types":["ice"],"stats":{"hp":80,"atk":80,"def":80,"spa":80,"spd":80,"spe":80},"pve":{"tier":"S","score":71.6,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Powder Snow","Ice Beam","Icy Wind","Blizzard"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.035 abates/h, 836.474 XP/h); Nv. 150 em Jumpluff · Rota 43 (2.005 abates/h, 1.878.893 XP/h); Nv. 300 em Salamence · Meteor Falls (2.035 abates/h, 4.214.934 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (2.005 abates/h, 7.746.171 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"C","score":46.9,"role":"mixed","priority":["spa","atk","hp"],"natures":["Naughty","Lonely","Lax"],"moves":["Crunch","Icy Wind","Protect","Ice Beam"],"note":"Duelo de referência: 52,8/100 (perfil misto). Gen 3: NUBL; set \"Spikes\" com 0/4 golpes por nível (faltam Spikes, Explosion, Earthquake, Hidden Power Grass).","smogon":{"tier":"NUBL","covered":0,"slots":4}},"boss":{"tier":"C","score":31.4,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Crunch","Headbutt","Ice Beam","Blizzard"],"note":"Dano estimado por segundo contra um alvo só (boss): 77,3."},"general":{"tier":"B","score":50}},
      "365": {"id":365,"name":"Walrein","types":["ice","water"],"stats":{"hp":110,"atk":80,"def":90,"spa":95,"spd":90,"spe":65},"pve":{"tier":"S","score":77.5,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Aurora Beam","Powder Snow","Surf","Blizzard"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.895 abates/h, 1.189.993 XP/h); Nv. 150 em Donphan · Rota 43 (2.190 abates/h, 2.158.855 XP/h); Nv. 300 em Salamence · Meteor Falls (2.079 abates/h, 4.305.846 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (2.079 abates/h, 8.031.618 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":62.5,"role":"special","priority":["spa","spe","hp","spd"],"natures":["Timid","Hasty","Naive"],"moves":["Surf","Aurora Beam","Powder Snow","Rest"],"note":"Duelo de referência: 63,3/100 (perfil especial). Gen 3: UU; set \"Standard\" com 3/4 golpes por nível (faltam Ice Beam).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"B","score":37.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Aurora Beam","Water Gun","Blizzard"],"note":"Dano estimado por segundo contra um alvo só (boss): 92,5."},"general":{"tier":"A","score":59.2}},
      "367": {"id":367,"name":"Huntail","types":["water"],"stats":{"hp":55,"atk":104,"def":105,"spa":94,"spd":75,"spe":52},"pve":{"tier":"A","score":60,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Pulse","Water Gun","Hydro Pump"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.914 abates/h, 1.197.606 XP/h); Nv. 150 em Houndoom · Rota 43 (1.928 abates/h, 2.022.229 XP/h); Nv. 300 em Nightmare Steelix (2.020 abates/h, 4.171.902 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (938 abates/h, 3.482.798 XP/h).","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":52.5,"role":"physical","priority":["atk","hp"],"natures":["Lonely","Naughty","Brave"],"moves":["Iron Defense","Water Pulse","Waterfall","Crunch"],"note":"Duelo de referência: 57,4/100 (perfil físico). Gen 3: NU; set \"Baton Pass\" com 2/4 golpes por nível (faltam Substitute, Barrier).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"B","score":43.8,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Surf","Waterfall","Water Pulse","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 107,7."},"general":{"tier":"B","score":52.1}},
      "368": {"id":368,"name":"Gorebyss","types":["water"],"stats":{"hp":55,"atk":84,"def":105,"spa":114,"spd":75,"spe":52},"pve":{"tier":"S","score":70.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Pulse","Psychic","Hydro Pump"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.909 abates/h, 1.195.448 XP/h); Nv. 150 em Donphan · Rota 43 (2.241 abates/h, 2.209.588 XP/h); Nv. 300 em Nightmare Steelix (2.241 abates/h, 4.627.585 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.814 abates/h, 5.356.103 XP/h).","targets":[{"types":["bug","poison"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":64.4,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Quiet","Calm"],"moves":["Surf","Water Pulse","Psychic","Amnesia"],"note":"Duelo de referência: 64,7/100 (perfil especial). Gen 3: UU; set \"Baton Pass\" com 4/4 golpes por nível.","smogon":{"tier":"UU","covered":4,"slots":4}},"boss":{"tier":"B","score":43.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Pulse","Water Gun","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 106,9."},"general":{"tier":"A","score":59.5}},
      "369": {"id":369,"name":"Relicanth","types":["water","rock"],"stats":{"hp":100,"atk":90,"def":130,"spa":45,"spd":65,"spe":55},"pve":{"tier":"C","score":32.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Waterfall","Rock Tomb","Dive"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.347 abates/h, 964.798 XP/h); Nv. 150 em Houndoom · Rota 43 (1.212 abates/h, 1.271.176 XP/h); Nv. 300 em Salamence · Meteor Falls (520 abates/h, 1.076.677 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.095 abates/h, 3.233.785 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"C","score":48.8,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Adamant","Careful"],"moves":["Double-Edge","Waterfall","Yawn","Take Down"],"note":"Duelo de referência: 54,3/100 (perfil físico). Gen 3: NU; set \"Physical Wall\" com 1/4 golpes por nível (faltam Rock Slide / Hidden Power Rock, Earthquake, Protect / Sleep Talk).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"C","score":33.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Take Down","Waterfall","Rock Tomb"],"note":"Dano estimado por segundo contra um alvo só (boss): 82,8."},"general":{"tier":"C","score":38.4}},
      "370": {"id":370,"name":"Luvdisc","types":["water"],"stats":{"hp":43,"atk":30,"def":55,"spa":40,"spd":65,"spe":97},"pve":{"tier":"C","score":31,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Water Gun","Draining Kiss","Charm"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.163 abates/h, 888.926 XP/h); Nv. 150 em Pupitar · Ice Path (1.746 abates/h, 1.346.157 XP/h); Nv. 300 em Nightmare Steelix (898 abates/h, 1.854.755 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (360 abates/h, 1.336.971 XP/h).","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground","rock"]}]},"pvp":{"tier":"D","score":21.1,"role":"special","priority":["spa","spe"],"natures":["Naive","Timid","Hasty"],"moves":["Surf","Water Gun","Sweet Kiss","Agility"],"note":"Duelo de referência: 23,1/100 (perfil especial). Gen 3: ZU; set \"Rain Dance \"Sweeper\"\" com 1/4 golpes por nível (faltam Rain Dance, Ice Beam / Blizzard, Hidden Power Grass).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":16.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Draining Kiss","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 40,8, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":22.9}},
      "373": {"id":373,"name":"Salamence","types":["dragon","flying"],"stats":{"hp":95,"atk":135,"def":80,"spa":110,"spd":80,"spe":100},"pve":{"tier":"B","score":50.6,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Dragon Claw","Double-Edge","Crunch","Fly"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.688 abates/h, 1.104.638 XP/h); Nv. 150 em Xatu · Rota 43 (1.192 abates/h, 1.048.155 XP/h); Nv. 300 em Salamence · Meteor Falls (1.192 abates/h, 2.469.544 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.477 abates/h, 5.707.340 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"A","score":70.8,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Brave","Jolly"],"moves":["Dragon Claw","Protect","Leer","Bite"],"note":"Duelo de referência: 75,9/100 (perfil físico). Gen 3: OU; set \"Wish Support\" com 1/4 golpes por nível (faltam Flamethrower, Toxic, Wish).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"S","score":66.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dragon Claw","Double-Edge","Fly","Crunch"],"note":"Dano estimado por segundo contra um alvo só (boss): 162,5."},"general":{"tier":"S","score":62.5}},
      "376": {"id":376,"name":"Metagross","types":["steel","psychic"],"stats":{"hp":80,"atk":135,"def":130,"spa":95,"spd":90,"spe":70},"pve":{"tier":"B","score":50.6,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Metal Claw","Meteor Mash","Take Down","Agility"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.523 abates/h, 1.036.825 XP/h); Nv. 150 em Granbull · Victory Road (1.514 abates/h, 1.356.875 XP/h); Nv. 300 em Salamence · Meteor Falls (1.231 abates/h, 2.549.636 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.780 abates/h, 5.256.678 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"S","score":78,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Sassy"],"moves":["Metal Claw","Meteor Mash","Agility","Pursuit"],"note":"Duelo de referência: 81,7/100 (perfil físico). Gen 3: OU; set \"Tank\" com 2/4 golpes por nível (faltam Earthquake, Explosion).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"S","score":71.2,"role":"physical","priority":["atk","spe"],"natures":["Brave","Hasty","Jolly"],"moves":["Metal Claw","Meteor Mash","Agility","Take Down"],"note":"Dano estimado por segundo contra um alvo só (boss): 175,1, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":66.6}},
      "377": {"id":377,"name":"Regirock","types":["rock"],"stats":{"hp":80,"atk":100,"def":200,"spa":50,"spd":100,"spe":50},"pve":{"tier":"D","score":25,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Rock Throw","Strength","Superpower","Curse"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.308 abates/h, 537.552 XP/h); Nv. 150 em Xatu · Rota 43 (799 abates/h, 702.314 XP/h); Nv. 300 em Salamence · Meteor Falls (580 abates/h, 1.200.761 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (878 abates/h, 2.593.852 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"C","score":50.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Rock Throw","Curse","Superpower"],"note":"Duelo de referência: 50,2/100 (perfil físico). Gen 3: UUBL; set \"Curse\" com 2/4 golpes por nível (faltam Rock Slide / Hidden Power Rock, Earthquake).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"D","score":13.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Rock Throw","Curse","Superpower"],"note":"Dano estimado por segundo contra um alvo só (boss): 34,3, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":29.8}},
      "378": {"id":378,"name":"Regice","types":["ice"],"stats":{"hp":80,"atk":50,"def":100,"spa":100,"spd":200,"spe":50},"pve":{"tier":"C","score":29.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Icy Wind","AncientPower","Zap Cannon","Hyper Beam"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (1.308 abates/h, 537.552 XP/h); Nv. 150 em Jumpluff · Rota 43 (839 abates/h, 785.875 XP/h); Nv. 300 em Salamence · Meteor Falls (859 abates/h, 1.778.066 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (719 abates/h, 2.779.058 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"B","score":55.5,"role":"special","priority":["spa","spe","hp"],"natures":["Timid","Naive","Modest"],"moves":["Icy Wind","Amnesia","AncientPower","Zap Cannon"],"note":"Duelo de referência: 62,5/100 (perfil especial). Gen 3: (OU); set \"Offensive\" com 1/4 golpes por nível (faltam Ice Beam, Thunderbolt / Thunder, Thunder Wave / Hidden Power Fire).","smogon":{"tier":"(OU)","covered":1,"slots":4}},"boss":{"tier":"D","score":21.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Icy Wind","Hyper Beam","AncientPower","Zap Cannon"],"note":"Dano estimado por segundo contra um alvo só (boss): 52,4."},"general":{"tier":"C","score":35.6}},
      "379": {"id":379,"name":"Registeel","types":["steel"],"stats":{"hp":80,"atk":75,"def":150,"spa":75,"spd":150,"spe":50},"pve":{"tier":"D","score":24.7,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Metal Claw","Superpower","Zap Cannon","AncientPower"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.278 abates/h, 936.211 XP/h); Nv. 150 em Granbull · Victory Road (839 abates/h, 751.488 XP/h); Nv. 300 em Salamence · Meteor Falls (420 abates/h, 869.736 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (739 abates/h, 2.183.202 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"A","score":70.2,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Iron Defense","Amnesia","Curse"],"note":"Duelo de referência: 73,2/100 (perfil físico). Gen 3: OU; set \"Defensive Setup\" com 2/4 golpes por nível (faltam Seismic Toss, Protect / Rest).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"D","score":19.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Zap Cannon","Hyper Beam","Superpower"],"note":"Dano estimado por segundo contra um alvo só (boss): 48,1."},"general":{"tier":"C","score":38.2}},
      "380": {"id":380,"name":"Latias","types":["dragon","psychic"],"stats":{"hp":80,"atk":80,"def":90,"spa":110,"spd":130,"spe":110},"pve":{"tier":"A","score":60.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","DragonBreath","Surf","Mist Ball"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.694 abates/h, 1.197.647 XP/h); Nv. 150 em Donphan · Rota 43 (1.944 abates/h, 1.916.325 XP/h); Nv. 300 em Salamence · Meteor Falls (1.477 abates/h, 3.059.772 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.990 abates/h, 5.876.498 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":81.4,"role":"special","priority":["spa","spd"],"natures":["Sassy","Bold","Calm"],"moves":["DragonBreath","Wish","Psychic","Charm"],"note":"Duelo de referência: 84,3/100 (perfil especial). Gen 3: Uber; set \"BoltBeam\" com 2/4 golpes por nível (faltam Thunder, Ice Beam).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"B","score":43,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["DragonBreath","Surf","Psychic","Mist Ball"],"note":"Dano estimado por segundo contra um alvo só (boss): 105,9."},"general":{"tier":"A","score":61.6}},
      "381": {"id":381,"name":"Latios","types":["dragon","psychic"],"stats":{"hp":80,"atk":90,"def":80,"spa":130,"spd":110,"spe":110},"pve":{"tier":"S","score":69.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Quiet"],"moves":["DragonBreath","Psychic","Surf","Luster Purge"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (2.313 abates/h, 1.263.104 XP/h); Nv. 150 em Donphan · Rota 43 (2.313 abates/h, 2.280.990 XP/h); Nv. 300 em Nightmare Steelix (1.694 abates/h, 3.498.077 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.347 abates/h, 6.931.992 XP/h).","targets":[{"types":["bug","poison"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":81.4,"role":"special","priority":["spa","spd","def"],"natures":["Modest","Mild","Rash"],"moves":["Recover","Surf","Dragon Dance","Luster Purge"],"note":"Duelo de referência: 84,3/100 (perfil especial). Gen 3: Uber; set \"Offensive Utility\" com 2/4 golpes por nível (faltam Thunder / Thunderbolt, Ice Beam / Dragon Claw).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"A","score":49.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["DragonBreath","Surf","Psychic","Luster Purge"],"note":"Dano estimado por segundo contra um alvo só (boss): 122,3."},"general":{"tier":"S","score":66.8}},
      "382": {"id":382,"name":"Kyogre","types":["water"],"stats":{"hp":100,"atk":100,"def":90,"spa":150,"spd":140,"spe":90},"pve":{"tier":"S","score":84.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Water Pulse","Ice Beam","Calm Mind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (2.380 abates/h, 1.299.525 XP/h); Nv. 150 em Donphan · Rota 43 (2.760 abates/h, 2.720.937 XP/h); Nv. 300 em Nightmare Steelix (2.688 abates/h, 5.550.064 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (1.797 abates/h, 6.674.085 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":89.2,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Surf","Calm Mind","Ice Beam","Water Pulse"],"note":"Duelo de referência: 90,2/100 (perfil especial). Gen 3: Uber; set \"Substitute + Calm Mind\" com 3/4 golpes por nível (faltam Substitute).","smogon":{"tier":"Uber","covered":3,"slots":4}},"boss":{"tier":"S","score":73.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Water Pulse","Ice Beam","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 180, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":82.4}},
      "383": {"id":383,"name":"Groudon","types":["ground"],"stats":{"hp":100,"atk":150,"def":140,"spa":100,"spd":90,"spe":90},"pve":{"tier":"S","score":78,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Slash","Bulk Up","Strength"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Houndour · Rota 34 (2.794 abates/h, 1.206.958 XP/h); Nv. 150 em Houndoom · Rota 43 (2.794 abates/h, 2.930.785 XP/h); Nv. 300 em Metagross · Victory Road (1.847 abates/h, 3.671.792 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.794 abates/h, 8.250.343 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":78.8,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Slash","Bulk Up","Strength","Earthquake"],"note":"Duelo de referência: 81/100 (perfil físico). Gen 3: Uber; set \"RestTalk\" com 2/4 golpes por nível (faltam Sleep Talk, Hidden Power Ghost / Toxic / Roar).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"S","score":69.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Bulk Up","Strength","Earthquake"],"note":"Dano estimado por segundo contra um alvo só (boss): 171, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":75.4}},
      "384": {"id":384,"name":"Rayquaza","types":["dragon","flying"],"stats":{"hp":105,"atk":150,"def":90,"spa":150,"spd":90,"spe":95},"pve":{"tier":"A","score":59.5,"role":"physical","priority":["atk","spa"],"natures":["Lonely","Mild","Naughty"],"moves":["Dragon Claw","Twister","Dragon Dance","Fly"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.134 abates/h, 801.832 XP/h); Nv. 150 em Houndoom · Rota 43 (1.192 abates/h, 1.250.870 XP/h); Nv. 300 em Salamence · Meteor Falls (1.587 abates/h, 3.287.264 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.830 abates/h, 7.070.995 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":94,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Careful"],"moves":["Outrage","Hyper Beam","ExtremeSpeed","Fly"],"note":"Duelo de referência: 100/100 (perfil físico). Gen 3: Uber; set \"Dragon Dance\" com 2/4 golpes por nível (faltam Hidden Power Ghost / Hidden Power Bug, Earthquake).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"S","score":111.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Outrage","Dragon Claw","Crunch","Dragon Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 273,3, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":88.2}},
      "385": {"id":385,"name":"Jirachi","types":["steel","psychic"],"stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"pve":{"tier":"B","score":48.6,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Psychic","Double-Edge","Confusion","Swift"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (2.890 abates/h, 1.187.970 XP/h); Nv. 150 em Qwilfish · Rota 27 (2.163 abates/h, 1.219.840 XP/h); Nv. 300 em Salamence · Meteor Falls (1.076 abates/h, 2.227.385 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.746 abates/h, 5.155.904 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["poison","water"]}]},"pvp":{"tier":"S","score":75.7,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Sassy","Relaxed","Quiet"],"moves":["Double-Edge","Psychic","Swift","Rest"],"note":"Duelo de referência: 78,7/100 (perfil misto). Gen 3: OU; set \"Wish + Calm Mind\" com 2/4 golpes por nível (faltam Calm Mind, Thunder / Thunderbolt / Fire Punch).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"B","score":41.5,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Double-Edge","Psychic","Swift","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 102,1."},"general":{"tier":"A","score":55.3}},
      "386": {"id":386,"name":"Deoxys","types":["psychic"],"stats":{"hp":50,"atk":150,"def":50,"spa":150,"spd":50,"spe":150},"pve":{"tier":"A","score":61.2,"role":"special","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Psychic","Strength","Swift","Pursuit"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.896 abates/h, 1.340.358 XP/h); Nv. 150 em Granbull · Victory Road (1.587 abates/h, 1.422.206 XP/h); Nv. 300 em Salamence · Meteor Falls (1.421 abates/h, 2.943.926 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.278 abates/h, 6.726.596 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"B","score":55.1,"role":"mixed","priority":["atk","spa","hp","spd"],"natures":["Brave","Quiet","Sassy"],"moves":["Cut","Psychic","Leer","ExtremeSpeed"],"note":"Duelo de referência: 55,3/100 (perfil misto). Gen 3: Uber; set \"Choice Band\" com 1/4 golpes por nível (faltam Superpower, Shadow Ball, Fire Punch / Thunder / Ice Beam).","smogon":{"tier":"Uber","covered":1,"slots":4}},"boss":{"tier":"A","score":55,"role":"mixed","priority":["spa","atk"],"natures":["Hasty","Naive","Mild"],"moves":["ExtremeSpeed","Strength","Psychic","Swift"],"note":"Dano estimado por segundo contra um alvo só (boss): 135,3."},"general":{"tier":"A","score":57.1}},
      "3-mega": {"id":"3-mega","name":"Mega Venusaur","types":["grass","poison"],"stats":{"hp":80,"atk":100,"def":123,"spa":122,"spd":120,"spe":80},"pve":{"tier":"A","score":54.7,"role":"special","priority":["spa"],"natures":["Bold","Brave","Calm"],"moves":["SolarBeam","Energy Ball","Growth","Sludge Bomb"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Remoraid · Whirl Islands (2.497 abates/h, 1.026.195 XP/h); Nv. 150 em Donphan · Rota 43 (1.896 abates/h, 1.869.297 XP/h); Nv. 300 em Nightmare Steelix (898 abates/h, 1.854.755 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.797 abates/h, 7.008.329 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":84.5,"role":"special","priority":["spa"],"natures":["Mild","Bold","Relaxed"],"moves":["Energy Ball","Growth","Synthesis","Leech Seed"],"note":"Duelo de referência: 86,9/100 (perfil especial). Gen 3: UUBL; set \"Disabler\" com 4/4 golpes por nível.","smogon":{"tier":"UUBL","covered":4,"slots":4}},"boss":{"tier":"S","score":67.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Energy Ball","SolarBeam","Sludge Bomb","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 165,3, com golpe de reforço mantido ativo."},"baseId":3,"isMega":true,"general":{"tier":"S","score":68.8}},
      "6-mega-x": {"id":"6-mega-x","name":"Mega Charizard X","types":["fire","dragon"],"stats":{"hp":78,"atk":130,"def":111,"spa":130,"spd":85,"spe":100},"pve":{"tier":"S","score":83.2,"role":"special","priority":["spa"],"natures":["Hasty","Naive","Timid"],"moves":["Flamethrower","Ember","Wing Attack","Slash"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (2.035 abates/h, 1.438.898 XP/h); Nv. 150 em Meganium · National Park (1.421 abates/h, 1.657.468 XP/h); Nv. 300 em Nightmare Steelix (2.035 abates/h, 4.202.723 XP/h); Nv. 520 em Mega Scizor · Relic Forest (2.704 abates/h, 10.041.613 XP/h).","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["grass"]}]},"pvp":{"tier":"A","score":63.4,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Gentle","Lax","Sassy"],"moves":["Scary Face","Flamethrower","Slash","Wing Attack"],"note":"Duelo de referência: 71,1/100 (perfil misto). Gen 3: OU; set \"Mixed Attacker\" com 0/4 golpes por nível (faltam Fire Blast, Hidden Power Grass, Substitute / Dragon Claw, Focus Punch / Beat Up).","smogon":{"tier":"OU","covered":0,"slots":4}},"boss":{"tier":"A","score":50.4,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Ember","Flamethrower","Slash","Wing Attack"],"note":"Dano estimado por segundo contra um alvo só (boss): 124,1."},"baseId":6,"isMega":true,"general":{"tier":"S","score":65.7}},
      "6-mega-y": {"id":"6-mega-y","name":"Mega Charizard Y","types":["fire","flying"],"stats":{"hp":78,"atk":104,"def":78,"spa":159,"spd":115,"spe":100},"pve":{"tier":"S","score":89,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Flamethrower","Ember","Fire Spin","Growl"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (2.704 abates/h, 1.476.231 XP/h); Nv. 150 em Meganium · National Park (1.641 abates/h, 1.913.477 XP/h); Nv. 300 em Nightmare Steelix (2.336 abates/h, 4.824.345 XP/h); Nv. 520 em Mega Scizor · Relic Forest (2.704 abates/h, 10.041.613 XP/h).","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["grass"]}]},"pvp":{"tier":"B","score":61.5,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Relaxed"],"moves":["Ember","Flamethrower","Scary Face","Dragon Rage"],"note":"Duelo de referência: 68,7/100 (perfil especial). Gen 3: OU; set \"Mixed Attacker\" com 0/4 golpes por nível (faltam Fire Blast, Hidden Power Grass, Substitute / Dragon Claw, Focus Punch / Beat Up).","smogon":{"tier":"OU","covered":0,"slots":4}},"boss":{"tier":"A","score":49.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Fire Spin","Growl"],"note":"Dano estimado por segundo contra um alvo só (boss): 120,7."},"baseId":6,"isMega":true,"general":{"tier":"S","score":66.5}},
      "9-mega": {"id":"9-mega","name":"Mega Blastoise","types":["water"],"stats":{"hp":79,"atk":103,"def":120,"spa":135,"spd":115,"spe":78},"pve":{"tier":"S","score":71.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Rain Dance","Hydro Pump"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.939 abates/h, 1.207.832 XP/h); Nv. 150 em Donphan · Rota 43 (2.421 abates/h, 2.387.524 XP/h); Nv. 300 em Nightmare Steelix (2.421 abates/h, 5.000.240 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (1.231 abates/h, 4.572.355 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","flying"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":80.5,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Sassy","Bold"],"moves":["Surf","Rain Dance","Protect","Hydro Pump"],"note":"Duelo de referência: 88,6/100 (perfil especial). Gen 3: UU; set \"Standard\" com 2/4 golpes por nível (faltam Ice Beam, Rest).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":50,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Rain Dance","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 123,1, com golpe de reforço mantido ativo."},"baseId":9,"isMega":true,"general":{"tier":"S","score":67.3}},
      "15-mega": {"id":"15-mega","name":"Mega Beedrill","types":["bug","poison"],"stats":{"hp":65,"atk":150,"def":40,"spa":15,"spd":80,"spe":145},"pve":{"tier":"B","score":48.8,"role":"physical","priority":["atk"],"natures":["Brave","Quiet","Relaxed"],"moves":["Pin Missile","Twineedle","Agility","Pursuit"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.957 abates/h, 1.215.151 XP/h); Nv. 150 em Girafarig · Rota 43 (1.880 abates/h, 1.499.984 XP/h); Nv. 300 em Metagross · Victory Road (699 abates/h, 1.390.571 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.641 abates/h, 6.339.417 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dragon","grass"]},{"types":["psychic","steel"]},{"types":["normal","psychic"]}]},"pvp":{"tier":"C","score":52.1,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Relaxed"],"moves":["Twineedle","Fury Attack","Pursuit","Agility"],"note":"Duelo de referência: 60,6/100 (perfil físico). Gen 3: ZU; set \"Choice Band\" com 1/4 golpes por nível (faltam Sludge Bomb, Hidden Power Bug / Hidden Power Rock, Brick Break).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"A","score":50.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Twineedle","Cut","Agility","Pin Missile"],"note":"Dano estimado por segundo contra um alvo só (boss): 124,8, com golpe de reforço mantido ativo."},"baseId":15,"isMega":true,"general":{"tier":"B","score":50.5}},
      "18-mega": {"id":"18-mega","name":"Mega Pidgeot","types":["normal","flying"],"stats":{"hp":83,"atk":80,"def":80,"spa":135,"spd":80,"spe":121},"pve":{"tier":"C","score":33.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Gust","Sand-Attack","FeatherDance","Agility"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.308 abates/h, 924.695 XP/h); Nv. 150 em Jumpluff · Rota 43 (957 abates/h, 897.177 XP/h); Nv. 300 em Salamence · Meteor Falls (600 abates/h, 1.242.103 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (957 abates/h, 3.698.822 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"C","score":51.5,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Modest","Calm"],"moves":["Gust","Agility","FeatherDance","Sand-Attack"],"note":"Duelo de referência: 57,5/100 (perfil especial). Gen 3: NU; set \"All-out Attacker\" com 1/4 golpes por nível (faltam Double-Edge, Aerial Ace / Hidden Power Flying, Hidden Power Ground / Return / Toxic / Facade).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"D","score":21.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Gust","Agility","Sand-Attack","FeatherDance"],"note":"Dano estimado por segundo contra um alvo só (boss): 52,7."},"baseId":18,"isMega":true,"general":{"tier":"C","score":35.3}},
      "65-mega": {"id":"65-mega","name":"Mega Alakazam","types":["psychic"],"stats":{"hp":55,"atk":50,"def":65,"spa":175,"spd":105,"spe":150},"pve":{"tier":"S","score":95,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","Psybeam","Confusion","Calm Mind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (2.497 abates/h, 1.765.256 XP/h); Nv. 150 em Donphan · Rota 43 (2.497 abates/h, 2.461.870 XP/h); Nv. 300 em Salamence · Meteor Falls (2.497 abates/h, 5.170.926 XP/h); Nv. 520 em Mega Venusaur · Relic Forest (2.497 abates/h, 9.645.237 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["grass","poison"]},{"types":["dragon","flying"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":79.2,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Rash","Mild"],"moves":["Psybeam","Psychic","Confusion","Calm Mind"],"note":"Duelo de referência: 82/100 (perfil especial). Gen 3: UUBL; set \"Calm Mind Sweeper\" com 3/4 golpes por nível (faltam Fire Punch).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"S","score":81.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Psychic","Confusion","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 200,8, com golpe de reforço mantido ativo."},"baseId":65,"isMega":true,"general":{"tier":"S","score":85.3}},
      "80-mega": {"id":"80-mega","name":"Mega Slowbro","types":["water","psychic"],"stats":{"hp":95,"atk":75,"def":180,"spa":130,"spd":80,"spe":30},"pve":{"tier":"S","score":68.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Psychic","Water Gun","Confusion"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.641 abates/h, 1.160.230 XP/h); Nv. 150 em Donphan · Rota 43 (2.241 abates/h, 2.209.588 XP/h); Nv. 300 em Nightmare Steelix (1.896 abates/h, 3.914.908 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.079 abates/h, 6.139.624 XP/h).","targets":[{"types":["bug","poison"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":74.2,"role":"special","priority":["spa","hp","spd","spe"],"natures":["Calm","Sassy","Timid"],"moves":["Surf","Amnesia","Psychic","Growl"],"note":"Duelo de referência: 80,2/100 (perfil especial). Gen 3: UUBL; set \"Defensive\" com 2/4 golpes por nível (faltam Rest, Calm Mind / Thunder Wave).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":41,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Psychic","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 100,8."},"baseId":80,"isMega":true,"general":{"tier":"A","score":61.1}},
      "94-mega": {"id":"94-mega","name":"Mega Gengar","types":["ghost","poison"],"stats":{"hp":60,"atk":65,"def":80,"spa":170,"spd":95,"spe":130},"pve":{"tier":"B","score":50.4,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Shadow Ball","Sludge Bomb","Dark Pulse","Hypnosis"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Sunkern · National Park (2.347 abates/h, 964.798 XP/h); Nv. 150 em Xatu · Rota 43 (2.079 abates/h, 1.827.541 XP/h); Nv. 300 em Salamence · Meteor Falls (1.134 abates/h, 2.348.791 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.308 abates/h, 5.052.468 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"S","score":83.7,"role":"special","priority":["spa","spe","hp","def"],"natures":["Timid","Hasty","Naive"],"moves":["Shadow Ball","Confuse Ray","Hypnosis","Sludge Bomb"],"note":"Duelo de referência: 85,5/100 (perfil especial). Gen 3: OU; set \"Utility\" com 3/4 golpes por nível (faltam Ice Punch / Taunt / Explosion / Focus Punch).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"S","score":63.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Shadow Ball","Sludge Bomb","Dark Pulse","Night Shade"],"note":"Dano estimado por segundo contra um alvo só (boss): 156,1."},"baseId":94,"isMega":true,"general":{"tier":"S","score":65.9}},
      "115-mega": {"id":"115-mega","name":"Mega Kangaskhan","types":["normal"],"stats":{"hp":105,"atk":125,"def":100,"spa":60,"spd":100,"spe":100},"pve":{"tier":"B","score":46.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mega Punch","Strength","Dizzy Punch","Comet Punch"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.627 abates/h, 1.079.846 XP/h); Nv. 150 em Houndoom · Rota 43 (1.440 abates/h, 1.510.785 XP/h); Nv. 300 em Salamence · Meteor Falls (977 abates/h, 2.023.843 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.587 abates/h, 4.687.248 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":71.4,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Brave","Naughty"],"moves":["Leer","Rage","Strength","Dizzy Punch"],"note":"Duelo de referência: 76,8/100 (perfil físico). Gen 3: UU; set \"Reversal\" com 2/4 golpes por nível (faltam Return, Shadow Ball).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":59.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mega Punch","Strength","Dizzy Punch","Comet Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 147,4."},"baseId":115,"isMega":true,"general":{"tier":"A","score":59.2}},
      "127-mega": {"id":"127-mega","name":"Mega Pinsir","types":["bug","flying"],"stats":{"hp":65,"atk":155,"def":120,"spa":65,"spd":90,"spe":105},"pve":{"tier":"A","score":53.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Brick Break","ViceGrip","Swords Dance"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.794 abates/h, 1.148.287 XP/h); Nv. 150 em Houndoom · Rota 43 (1.847 abates/h, 1.937.480 XP/h); Nv. 300 em Salamence · Meteor Falls (977 abates/h, 2.023.843 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.847 abates/h, 6.002.678 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":63,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Swords Dance","Brick Break","Strength","Seismic Toss"],"note":"Duelo de referência: 69,3/100 (perfil físico). Gen 3: UU; set \"Swords Dance\" com 1/4 golpes por nível (faltam Earthquake, Hidden Power Bug, Rock Slide).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"S","score":91,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Swords Dance","Brick Break","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 223,8, com golpe de reforço mantido ativo."},"baseId":127,"isMega":true,"general":{"tier":"S","score":69.2}},
      "130-mega": {"id":"130-mega","name":"Mega Gyarados","types":["water","dark"],"stats":{"hp":95,"atk":155,"def":109,"spa":70,"spd":130,"spe":81},"pve":{"tier":"B","score":48.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Strength","Dragon Dance","Dive"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (1.587 abates/h, 866.657 XP/h); Nv. 150 em Houndoom · Rota 43 (1.746 abates/h, 1.831.542 XP/h); Nv. 300 em Salamence · Meteor Falls (1.134 abates/h, 2.348.791 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.587 abates/h, 4.687.248 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":84.9,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Thrash","Bite","Leer","Dragon Rage"],"note":"Duelo de referência: 93,9/100 (perfil físico). Gen 3: OU; set \"Standard\" com 1/4 golpes por nível (faltam Hidden Power Flying / Hidden Power Rock, Earthquake, Double-Edge / Taunt / Thunder Wave).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"S","score":92.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Waterfall","Dragon Dance","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 227,8, com golpe de reforço mantido ativo."},"baseId":130,"isMega":true,"general":{"tier":"S","score":75.3}},
      "142-mega": {"id":"142-mega","name":"Mega Aerodactyl","types":["rock","flying"],"stats":{"hp":80,"atk":135,"def":85,"spa":70,"spd":95,"spe":150},"pve":{"tier":"B","score":47.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Bite","Fly","Strength"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (1.797 abates/h, 1.270.484 XP/h); Nv. 150 em Xatu · Rota 43 (1.421 abates/h, 1.249.498 XP/h); Nv. 300 em Salamence · Meteor Falls (898 abates/h, 1.860.145 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.797 abates/h, 5.306.563 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"A","score":70.4,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Wing Attack","Rock Smash","Agility"],"note":"Duelo de referência: 75,6/100 (perfil físico). Gen 3: OU; set \"Choice Band\" com 1/4 golpes por nível (faltam Earthquake, Hidden Power Rock, Double-Edge).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"A","score":57.2,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Wing Attack","Bite","Take Down","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 140,6, com golpe de reforço mantido ativo."},"baseId":142,"isMega":true,"general":{"tier":"A","score":58.4}},
      "181-mega": {"id":"181-mega","name":"Mega Ampharos","types":["electric","dragon"],"stats":{"hp":90,"atk":95,"def":105,"spa":165,"spd":110,"spe":45},"pve":{"tier":"A","score":60.4,"role":"special","priority":["spa","spe"],"natures":["Quiet","Mild","Modest"],"moves":["ThunderShock","Dazzling Gleam","Thunder","Growl"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (2.768 abates/h, 1.137.529 XP/h); Nv. 150 em Xatu · Rota 43 (1.533 abates/h, 1.347.261 XP/h); Nv. 300 em Salamence · Meteor Falls (1.403 abates/h, 2.905.032 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (2.203 abates/h, 7.158.477 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"A","score":72.7,"role":"special","priority":["spa","spe","hp"],"natures":["Timid","Hasty","Naive"],"moves":["ThunderShock","Dazzling Gleam","Light Screen","Thunder Wave"],"note":"Duelo de referência: 79,1/100 (perfil especial). Gen 3: UU; set \"Focus Punch\" com 2/4 golpes por nível (faltam Focus Punch, Thunderbolt).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":41.1,"role":"special","priority":["spa","spe"],"natures":["Quiet","Mild","Modest"],"moves":["ThunderShock","Thunder","Dazzling Gleam","Growl"],"note":"Dano estimado por segundo contra um alvo só (boss): 101."},"baseId":181,"isMega":true,"general":{"tier":"A","score":58.1}},
      "208-mega": {"id":"208-mega","name":"Mega Steelix","types":["steel","ground"],"stats":{"hp":75,"atk":125,"def":230,"spa":55,"spd":95,"spe":30},"pve":{"tier":"C","score":29.1,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Double-Edge","Crunch","Slam","Iron Tail"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.079 abates/h, 854.516 XP/h); Nv. 150 em Granbull · Victory Road (918 abates/h, 822.507 XP/h); Nv. 300 em Salamence · Meteor Falls (620 abates/h, 1.283.435 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (918 abates/h, 2.710.786 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"S","score":74.8,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Sassy","Gentle"],"moves":["Iron Tail","Screech","Crunch","Slam"],"note":"Duelo de referência: 80,9/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 2/4 golpes por nível (faltam Earthquake, Explosion).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":42.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Iron Tail","Double-Edge","Rock Throw","Tackle"],"note":"Dano estimado por segundo contra um alvo só (boss): 104,1."},"baseId":208,"isMega":true,"general":{"tier":"B","score":48.7}},
      "212-mega": {"id":"212-mega","name":"Mega Scizor","types":["bug","steel"],"stats":{"hp":70,"atk":150,"def":140,"spa":65,"spd":100,"spe":75},"pve":{"tier":"S","score":68,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Metal Claw","Quick Attack","False Swipe","Swords Dance"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.866 abates/h, 1.177.796 XP/h); Nv. 150 em Granbull · Victory Road (2.163 abates/h, 1.937.902 XP/h); Nv. 300 em Salamence · Meteor Falls (1.780 abates/h, 3.686.617 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.780 abates/h, 6.876.582 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"S","score":81.1,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Gentle"],"moves":["Metal Claw","Slash","Agility","Swords Dance"],"note":"Duelo de referência: 88,6/100 (perfil físico). Gen 3: UUBL; set \"Swords Dance\" com 2/4 golpes por nível (faltam Silver Wind, Hidden Power Rock).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"S","score":125.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Quick Attack","Swords Dance","Pursuit"],"note":"Dano estimado por segundo contra um alvo só (boss): 308, com golpe de reforço mantido ativo."},"baseId":212,"isMega":true,"general":{"tier":"S","score":91.4}},
      "214-mega": {"id":"214-mega","name":"Mega Heracross","types":["bug","fighting"],"stats":{"hp":80,"atk":185,"def":115,"spa":40,"spd":105,"spe":75},"pve":{"tier":"B","score":42.2,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Brick Break","Take Down","Megahorn","Horn Attack"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Caça do Castelo de Fuchsia (1.384 abates/h, 815.103 XP/h); Nv. 150 em Houndoom · Rota 43 (1.440 abates/h, 1.510.785 XP/h); Nv. 300 em Salamence · Meteor Falls (839 abates/h, 1.736.977 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (1.440 abates/h, 4.680.696 XP/h).","targets":[{"types":["dark","water"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":72.7,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Brick Break","Horn Attack","Tackle","Fury Attack"],"note":"Duelo de referência: 72,9/100 (perfil físico). Gen 3: OU; set \"Standard\" com 3/4 golpes por nível (faltam Rock Slide).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"S","score":70.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Brick Break","Take Down","Megahorn","Horn Attack"],"note":"Dano estimado por segundo contra um alvo só (boss): 174."},"baseId":214,"isMega":true,"general":{"tier":"A","score":61.9}},
      "229-mega": {"id":"229-mega","name":"Mega Houndoom","types":["dark","fire"],"stats":{"hp":75,"atk":90,"def":90,"spa":140,"spd":90,"spe":115},"pve":{"tier":"S","score":85.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Flamethrower","Ember","Smog","Leer"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (2.719 abates/h, 1.484.511 XP/h); Nv. 150 em Jumpluff · Rota 43 (2.005 abates/h, 1.878.893 XP/h); Nv. 300 em Nightmare Steelix (2.079 abates/h, 4.293.371 XP/h); Nv. 520 em Mega Scizor · Relic Forest (2.719 abates/h, 10.097.935 XP/h).","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["flying","grass"]}]},"pvp":{"tier":"A","score":65.1,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Sassy","Bold"],"moves":["Ember","Flamethrower","Smog","Leer"],"note":"Duelo de referência: 68,1/100 (perfil especial). Gen 3: UUBL; set \"Pursuit\" com 2/4 golpes por nível (faltam Pursuit, Will-O-Wisp / Toxic).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"A","score":45,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Smog","Leer"],"note":"Dano estimado por segundo contra um alvo só (boss): 110,8."},"baseId":229,"isMega":true,"general":{"tier":"S","score":65.2}},
      "248-mega": {"id":"248-mega","name":"Mega Tyranitar","types":["rock","dark"],"stats":{"hp":100,"atk":164,"def":150,"spa":95,"spd":120,"spe":71},"pve":{"tier":"S","score":67,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Rock Slide","Crunch","Earthquake"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Caça do Castelo de Fuchsia (1.763 abates/h, 1.038.470 XP/h); Nv. 150 em Houndoom · Rota 43 (2.411 abates/h, 2.529.475 XP/h); Nv. 300 em Metagross · Victory Road (1.533 abates/h, 3.047.048 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.460 abates/h, 7.265.314 XP/h).","targets":[{"types":["bug","poison"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":81.3,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Brave","Lonely"],"moves":["Thrash","Earthquake","Screech","Bite"],"note":"Duelo de referência: 86,1/100 (perfil físico). Gen 3: OU; set \"Fast Dragon Dance\" com 2/4 golpes por nível (faltam Dragon Dance, Hidden Power Bug / Hidden Power Grass / Ice Beam).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"S","score":61.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Bite","Crunch","Rock Slide"],"note":"Dano estimado por segundo contra um alvo só (boss): 152."},"baseId":248,"isMega":true,"general":{"tier":"S","score":70}},
      "254-mega": {"id":"254-mega","name":"Mega Sceptile","types":["grass","dragon"],"stats":{"hp":70,"atk":110,"def":75,"spa":145,"spd":85,"spe":145},"pve":{"tier":"B","score":49.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Leaf Storm","Absorb","Mega Drain"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Larvitar · Dark Cave (2.347 abates/h, 964.798 XP/h); Nv. 150 em Donphan · Rota 43 (1.694 abates/h, 1.670.268 XP/h); Nv. 300 em Nightmare Steelix (819 abates/h, 1.690.945 XP/h); Nv. 520 em Mega Swampert · Gateon Port (1.641 abates/h, 6.400.136 XP/h).","targets":[{"types":["ground","water"]},{"types":["ground","steel"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":67.7,"role":"special","priority":["spa","spd","hp"],"natures":["Calm","Modest","Quiet"],"moves":["Agility","Giga Drain","Detect","Mega Drain"],"note":"Duelo de referência: 74,7/100 (perfil especial). Gen 3: UUBL; set \"SubSeed\" com 1/4 golpes por nível (faltam Leech Seed, Substitute, Hidden Power Ice / Hidden Power Fire).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"A","score":52.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Giga Drain","Absorb","Mega Drain"],"note":"Dano estimado por segundo contra um alvo só (boss): 128,7."},"baseId":254,"isMega":true,"general":{"tier":"A","score":56.6}},
      "257-mega": {"id":"257-mega","name":"Mega Blaziken","types":["fire","fighting"],"stats":{"hp":80,"atk":160,"def":80,"spa":130,"spd":80,"spe":100},"pve":{"tier":"A","score":60.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double Kick","Sky Uppercut","Bulk Up","Blaze Kick"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Stantler · National Park (2.065 abates/h, 1.302.781 XP/h); Nv. 150 em Houndoom · Rota 43 (2.065 abates/h, 2.165.797 XP/h); Nv. 300 em Metagross · Victory Road (1.192 abates/h, 2.370.572 XP/h); Nv. 520 em Mega Sharpedo · Gateon Port (2.065 abates/h, 6.710.047 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dark","water"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":74.3,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Double Kick","Sky Uppercut","Bulk Up","Blaze Kick"],"note":"Duelo de referência: 82,8/100 (perfil físico). Gen 3: UUBL; set \"Mixed Sweeper\" com 1/4 golpes por nível (faltam Swords Dance / Focus Punch, Rock Slide, Fire Blast / Overheat).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"S","score":95.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double Kick","Sky Uppercut","Bulk Up","Blaze Kick"],"note":"Dano estimado por segundo contra um alvo só (boss): 235, com golpe de reforço mantido ativo."},"baseId":257,"isMega":true,"general":{"tier":"S","score":76.8}},
      "260-mega": {"id":"260-mega","name":"Mega Swampert","types":["water","ground"],"stats":{"hp":100,"atk":150,"def":110,"spa":95,"spd":110,"spe":70},"pve":{"tier":"S","score":72.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Waterfall","Take Down","Dive"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Houndour · Rota 34 (2.892 abates/h, 1.249.391 XP/h); Nv. 150 em Houndoom · Rota 43 (2.823 abates/h, 2.961.127 XP/h); Nv. 300 em Metagross · Victory Road (1.694 abates/h, 3.367.641 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.391 abates/h, 7.059.592 XP/h).","targets":[{"types":["bug","poison"]},{"types":["psychic","steel"]},{"types":["dark","fire"]}]},"pvp":{"tier":"S","score":89.4,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Careful","Impish","Relaxed"],"moves":["Protect","Waterfall","Strength","Earthquake"],"note":"Duelo de referência: 94/100 (perfil físico). Gen 3: OU; set \"Standard Defensive\" com 3/4 golpes por nível (faltam Ice Beam).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":58.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Take Down","Waterfall","Strength","Earthquake"],"note":"Dano estimado por segundo contra um alvo só (boss): 143,9."},"baseId":260,"isMega":true,"general":{"tier":"S","score":73.4}},
      "282-mega": {"id":"282-mega","name":"Mega Gardevoir","types":["psychic","fairy"],"stats":{"hp":68,"atk":85,"def":65,"spa":165,"spd":135,"spe":100},"pve":{"tier":"S","score":104.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Moonblast","Dazzling Gleam","Psychic","Calm Mind"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Heracross · Berry Forest (2.704 abates/h, 1.911.529 XP/h); Nv. 150 em Donphan · Rota 43 (2.653 abates/h, 2.615.678 XP/h); Nv. 300 em Salamence · Meteor Falls (2.831 abates/h, 5.863.841 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (2.704 abates/h, 10.444.467 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":88,"role":"special","priority":["spa","def","hp"],"natures":["Bold","Relaxed","Modest"],"moves":["Dream Eater","Moonblast","Calm Mind","Draining Kiss"],"note":"Duelo de referência: 93,8/100 (perfil especial). Gen 3: UUBL; set \"Trapper\" com 3/4 golpes por nível (faltam Mean Look).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"S","score":99.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Moonblast","Psychic","Dazzling Gleam","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 244,1, com golpe de reforço mantido ativo."},"baseId":282,"isMega":true,"general":{"tier":"S","score":97.2}},
      "302-mega": {"id":"302-mega","name":"Mega Sableye","types":["dark","ghost"],"stats":{"hp":50,"atk":85,"def":125,"spa":85,"spd":115,"spe":20},"pve":{"tier":"D","score":17.4,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Gentle"],"moves":["Faint Attack","Shadow Ball","Fury Swipes","Knock Off"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (957 abates/h, 393.532 XP/h); Nv. 150 em Xatu · Rota 43 (957 abates/h, 841.642 XP/h); Nv. 300 em Salamence · Meteor Falls (360 abates/h, 745.521 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (480 abates/h, 1.417.208 XP/h). Usa dano físico e especial.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"C","score":45.2,"role":"mixed","priority":["spa","atk","spe","hp"],"natures":["Hasty","Mild","Lonely"],"moves":["Faint Attack","Shadow Ball","Detect","Fury Swipes"],"note":"Duelo de referência: 49/100 (perfil misto). Gen 3: NU; set \"Wall\" com 2/4 golpes por nível (faltam Toxic, Recover).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":24.5,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Faint Attack","Shadow Ball","Fury Swipes","Astonish"],"note":"Dano estimado por segundo contra um alvo só (boss): 60,2."},"baseId":302,"isMega":true,"general":{"tier":"D","score":29}},
      "303-mega": {"id":"303-mega","name":"Mega Mawile","types":["steel","fairy"],"stats":{"hp":50,"atk":105,"def":125,"spa":55,"spd":95,"spe":50},"pve":{"tier":"C","score":34.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Play Rough","Strength"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.290 abates/h, 941.139 XP/h); Nv. 150 em Misdreavus · Burned Tower (1.231 abates/h, 944.264 XP/h); Nv. 300 em Salamence · Meteor Falls (799 abates/h, 1.654.712 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (799 abates/h, 3.086.505 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["ghost"]}]},"pvp":{"tier":"B","score":61.1,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Stockpile","Play Rough","Crunch","Strength"],"note":"Duelo de referência: 71,8/100 (perfil físico). Gen 3: PU; set \"Defensive\" com 1/4 golpes por nível (faltam Seismic Toss / Hidden Power Steel, Toxic, Protect).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"C","score":34.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Play Rough","Crunch","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 85,3."},"baseId":303,"isMega":true,"general":{"tier":"C","score":43.3}},
      "306-mega": {"id":"306-mega","name":"Mega Aggron","types":["steel"],"stats":{"hp":70,"atk":140,"def":230,"spa":60,"spd":80,"spe":50},"pve":{"tier":"C","score":35,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Headbutt","Tackle","Double-Edge"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.278 abates/h, 936.211 XP/h); Nv. 150 em Pupitar · Ice Path (1.551 abates/h, 1.195.814 XP/h); Nv. 300 em Salamence · Meteor Falls (719 abates/h, 1.489.886 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.115 abates/h, 3.291.490 XP/h).","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["ground","rock"]}]},"pvp":{"tier":"S","score":74.9,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Sassy","Gentle"],"moves":["Iron Tail","Protect","Metal Claw","Roar"],"note":"Duelo de referência: 83,6/100 (perfil físico). Gen 3: RU; set \"Choice Band\" com 2/4 golpes por nível (faltam Earthquake, Rock Slide).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"A","score":52.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Iron Tail","Double-Edge","Headbutt"],"note":"Dano estimado por segundo contra um alvo só (boss): 129,9."},"baseId":306,"isMega":true,"general":{"tier":"A","score":54.2}},
      "308-mega": {"id":"308-mega","name":"Mega Medicham","types":["fighting","psychic"],"stats":{"hp":60,"atk":100,"def":85,"spa":80,"spd":85,"spe":100},"pve":{"tier":"C","score":37.7,"role":"physical","priority":["atk"],"natures":["Brave","Quiet","Relaxed"],"moves":["Hi Jump Kick","Ice Punch","ThunderPunch","Fire Punch"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Pichu · Rota 32 (2.336 abates/h, 960.197 XP/h); Nv. 150 em Houndoom · Rota 43 (1.076 abates/h, 1.128.212 XP/h); Nv. 300 em Salamence · Meteor Falls (898 abates/h, 1.860.145 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (878 abates/h, 3.393.177 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":64.9,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Sassy","Relaxed","Brave"],"moves":["Hi Jump Kick","Meditate","Ice Punch","Recover"],"note":"Duelo de referência: 73,7/100 (perfil físico). Gen 3: NU (sem Pure Power no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Shadow Ball, Rock Slide, Fake Out / Focus Punch).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"A","score":54.8,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Hi Jump Kick","Meditate","Fire Punch","Ice Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 134,8, com golpe de reforço mantido ativo."},"baseId":308,"isMega":true,"general":{"tier":"B","score":52.5}},
      "310-mega": {"id":"310-mega","name":"Mega Manectric","types":["electric"],"stats":{"hp":70,"atk":75,"def":80,"spa":135,"spd":80,"spe":135},"pve":{"tier":"D","score":18,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Thunder","Leer","Thunder Wave","Howl"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (957 abates/h, 522.795 XP/h); Nv. 150 em Xatu · Rota 43 (957 abates/h, 841.642 XP/h); Nv. 300 em Salamence · Meteor Falls (280 abates/h, 579.869 XP/h); Nv. 520 em Mega Pinsir · Relic Forest (440 abates/h, 1.633.971 XP/h).","targets":[{"types":["bug","flying"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"D","score":24.8,"role":"special","priority":["spa"],"natures":["Modest","Quiet","Bold"],"moves":["Thunder","Thunder Wave","Leer","Howl"],"note":"Duelo de referência: 24,7/100 (perfil especial). Gen 3: RUBL; set \"Special Sweeper\" com 0/4 golpes por nível (faltam Thunderbolt, Substitute, Crunch, Hidden Power Ice / Hidden Power Grass).","smogon":{"tier":"RUBL","covered":0,"slots":4}},"boss":{"tier":"D","score":13.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Thunder","Leer","Thunder Wave","Howl"],"note":"Dano estimado por segundo contra um alvo só (boss): 32,6."},"baseId":310,"isMega":true,"general":{"tier":"D","score":18.7}},
      "319-mega": {"id":"319-mega","name":"Mega Sharpedo","types":["water","dark"],"stats":{"hp":70,"atk":140,"def":70,"spa":110,"spd":65,"spe":105},"pve":{"tier":"B","score":51.9,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Bite","Crunch","Skull Bash","Agility"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.783 abates/h, 1.143.851 XP/h); Nv. 150 em Xatu · Rota 43 (1.847 abates/h, 1.623.494 XP/h); Nv. 300 em Salamence · Meteor Falls (1.192 abates/h, 2.469.544 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (1.746 abates/h, 5.155.904 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"A","score":68.8,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Crunch","Agility","Waterfall","Bite"],"note":"Duelo de referência: 78,1/100 (perfil físico). Gen 3: RU; set \"Sharknado\" com 1/4 golpes por nível (faltam Hydro Pump, Ice Beam, Endure).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"S","score":69.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Take Down","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 171,8, com golpe de reforço mantido ativo."},"baseId":319,"isMega":true,"general":{"tier":"S","score":63.5}},
      "323-mega": {"id":"323-mega","name":"Mega Camerupt","types":["fire","ground"],"stats":{"hp":70,"atk":120,"def":100,"spa":145,"spd":105,"spe":20},"pve":{"tier":"S","score":69.8,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Flamethrower","Ember","Growl","Amnesia"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (2.347 abates/h, 1.281.703 XP/h); Nv. 150 em Jumpluff · Rota 43 (1.587 abates/h, 1.487.285 XP/h); Nv. 300 em Nightmare Steelix (1.587 abates/h, 3.277.741 XP/h); Nv. 520 em Mega Scizor · Relic Forest (2.313 abates/h, 8.591.885 XP/h).","targets":[{"types":["bug","steel"]},{"types":["ground","steel"]},{"types":["flying","grass"]}]},"pvp":{"tier":"A","score":64.8,"role":"special","priority":["spa","spe","hp","def"],"natures":["Timid","Naive","Hasty"],"moves":["Flamethrower","Ember","Amnesia","Growl"],"note":"Duelo de referência: 70/100 (perfil especial). Gen 3: RU; set \"Physically Defensive\" com 3/4 golpes por nível (faltam Protect / Explosion).","smogon":{"tier":"RU","covered":3,"slots":4}},"boss":{"tier":"C","score":32.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Growl","Amnesia"],"note":"Dano estimado por segundo contra um alvo só (boss): 79,2."},"baseId":323,"isMega":true,"general":{"tier":"A","score":55.6}},
      "334-mega": {"id":"334-mega","name":"Mega Altaria","types":["dragon","fairy"],"stats":{"hp":75,"atk":110,"def":110,"spa":110,"spd":105,"spe":80},"pve":{"tier":"B","score":51.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Moonblast","DragonBreath","Dragon Dance","Take Down"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Tyrogue · Union Cave (2.065 abates/h, 848.563 XP/h); Nv. 150 em Houndoom · Rota 43 (1.056 abates/h, 1.107.649 XP/h); Nv. 300 em Salamence · Meteor Falls (1.533 abates/h, 3.174.264 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.346 abates/h, 5.199.627 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["dark","fire"]}]},"pvp":{"tier":"A","score":72.8,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Modest"],"moves":["Moonblast","DragonBreath","Disarming Voice","Dragon Dance"],"note":"Duelo de referência: 82,3/100 (perfil especial). Gen 3: UU; set \"Staller\" com 1/4 golpes por nível (faltam Toxic / Hidden Power Grass, Fire Blast / Flamethrower, Rest).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"A","score":55.9,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Moonblast","Take Down","DragonBreath","Dragon Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 137,5, com golpe de reforço mantido ativo."},"baseId":334,"isMega":true,"general":{"tier":"A","score":60.2}},
      "354-mega": {"id":"354-mega","name":"Mega Banette","types":["ghost"],"stats":{"hp":64,"atk":165,"def":75,"spa":93,"spd":83,"spe":75},"pve":{"tier":"D","score":24.8,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Faint Attack","Knock Off","Curse","Night Shade"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (1.990 abates/h, 817.894 XP/h); Nv. 150 em Xatu · Rota 43 (1.134 abates/h, 996.903 XP/h); Nv. 300 em Salamence · Meteor Falls (420 abates/h, 869.736 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (719 abates/h, 2.124.400 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"B","score":56,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Brave","Adamant","Careful"],"moves":["Faint Attack","Will-O-Wisp","Curse","Screech"],"note":"Duelo de referência: 58,7/100 (perfil físico). Gen 3: RU; set \"Support\" com 3/4 golpes por nível (faltam Hidden Power Fighting).","smogon":{"tier":"RU","covered":3,"slots":4}},"boss":{"tier":"C","score":28.8,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Faint Attack","Curse","Knock Off","Night Shade"],"note":"Dano estimado por segundo contra um alvo só (boss): 70,9, com golpe de reforço mantido ativo."},"baseId":354,"isMega":true,"general":{"tier":"C","score":36.5}},
      "359-mega": {"id":"359-mega","name":"Mega Absol","types":["dark"],"stats":{"hp":65,"atk":150,"def":60,"spa":115,"spd":60,"spe":115},"pve":{"tier":"A","score":63,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Swords Dance","Slash","Quick Attack"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.823 abates/h, 1.160.175 XP/h); Nv. 150 em Xatu · Rota 43 (1.694 abates/h, 1.489.012 XP/h); Nv. 300 em Salamence · Meteor Falls (1.533 abates/h, 3.174.264 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.411 abates/h, 7.120.629 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"B","score":58,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Bite","Swords Dance","Slash","Scratch"],"note":"Duelo de referência: 62,9/100 (perfil físico). Gen 3: RU; set \"Swords Dance + Baton Pass\" com 2/4 golpes por nível (faltam Shadow Ball / Substitute, Baton Pass).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"S","score":112.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Swords Dance","Slash","Quick Attack"],"note":"Dano estimado por segundo contra um alvo só (boss): 275,7, com golpe de reforço mantido ativo."},"baseId":359,"isMega":true,"general":{"tier":"S","score":77.7}},
      "362-mega": {"id":"362-mega","name":"Mega Glalie","types":["ice"],"stats":{"hp":80,"atk":120,"def":80,"spa":120,"spd":80,"spe":100},"pve":{"tier":"S","score":92.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Powder Snow","Ice Beam","Icy Wind","Blizzard"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Yanma · Ilex Forest (2.203 abates/h, 1.202.624 XP/h); Nv. 150 em Jumpluff · Rota 43 (2.539 abates/h, 2.379.257 XP/h); Nv. 300 em Salamence · Meteor Falls (2.653 abates/h, 5.493.986 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (2.539 abates/h, 9.809.041 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","grass"]}]},"pvp":{"tier":"B","score":62.2,"role":"mixed","priority":["atk","spa","hp"],"natures":["Lonely","Naughty","Lax"],"moves":["Bite","Crunch","Protect","Icy Wind"],"note":"Duelo de referência: 71,9/100 (perfil misto). Gen 3: NUBL; set \"Spikes\" com 0/4 golpes por nível (faltam Spikes, Explosion, Earthquake, Hidden Power Grass).","smogon":{"tier":"NUBL","covered":0,"slots":4}},"boss":{"tier":"A","score":46.2,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Crunch","Headbutt","Powder Snow","Ice Beam"],"note":"Dano estimado por segundo contra um alvo só (boss): 113,7."},"baseId":362,"isMega":true,"general":{"tier":"S","score":67.1}},
      "373-mega": {"id":"373-mega","name":"Mega Salamence","types":["dragon","flying"],"stats":{"hp":95,"atk":145,"def":130,"spa":120,"spd":90,"spe":120},"pve":{"tier":"A","score":54.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dragon Claw","Crunch","Headbutt","Fly"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.817 abates/h, 1.157.706 XP/h); Nv. 150 em Xatu · Rota 43 (1.421 abates/h, 1.249.498 XP/h); Nv. 300 em Salamence · Meteor Falls (1.250 abates/h, 2.589.546 XP/h); Nv. 520 em Mega Sceptile · Relic Forest (1.587 abates/h, 6.131.676 XP/h).","targets":[{"types":["dragon","grass"]},{"types":["dragon","flying"]},{"types":["flying","psychic"]}]},"pvp":{"tier":"S","score":79.2,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Impish","Relaxed","Careful"],"moves":["Dragon Claw","Leer","Protect","Headbutt"],"note":"Duelo de referência: 86,4/100 (perfil físico). Gen 3: OU; set \"Wish Support\" com 1/4 golpes por nível (faltam Flamethrower, Toxic, Wish).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"S","score":73.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dragon Claw","Double-Edge","Crunch","Fly"],"note":"Dano estimado por segundo contra um alvo só (boss): 180."},"baseId":373,"isMega":true,"general":{"tier":"S","score":68.9}},
      "376-mega": {"id":"376-mega","name":"Mega Metagross","types":["steel","psychic"],"stats":{"hp":80,"atk":145,"def":150,"spa":105,"spd":110,"spe":110},"pve":{"tier":"A","score":63.6,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Metal Claw","Meteor Mash","Agility","Take Down"],"note":"XP por hora nas hunts de cada fase (leveling Nv. 100 e 150: 30%; late game Nv. 300 e 520: 70%): Nv. 100 em Smoochum · Union Cave (2.738 abates/h, 1.125.245 XP/h); Nv. 150 em Granbull · Victory Road (2.149 abates/h, 1.925.744 XP/h); Nv. 300 em Salamence · Meteor Falls (1.605 abates/h, 3.324.576 XP/h); Nv. 520 em Mega Beedrill · Relic Forest (2.176 abates/h, 6.426.468 XP/h). Com golpe de reforço mantido ativo.","targets":[{"types":["bug","poison"]},{"types":["dragon","flying"]},{"types":["fairy"]}]},"pvp":{"tier":"S","score":82,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Sassy","Impish"],"moves":["Metal Claw","Meteor Mash","Iron Defense","Agility"],"note":"Duelo de referência: 86,7/100 (perfil físico). Gen 3: OU; set \"Tank\" com 2/4 golpes por nível (faltam Earthquake, Explosion).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"S","score":110.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Meteor Mash","Cut","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 270,9, com golpe de reforço mantido ativo."},"baseId":376,"isMega":true,"general":{"tier":"S","score":85.2}}
    }
  } /* GUIDE_DATA_END */;

  // ==== src/data/dex.js ====
  // Gerado por build-data.mjs: espécies por número da Pokédex, "Nome:tipo". Não edite à mão.
  const DEX = /* DEX_DATA_START */ ["","Bulbasaur:grass","Ivysaur:grass","Venusaur:grass","Charmander:fire","Charmeleon:fire","Charizard:fire","Squirtle:water","Wartortle:water","Blastoise:water","Caterpie:bug","Metapod:bug","Butterfree:bug","Weedle:bug","Kakuna:bug","Beedrill:bug","Pidgey:normal","Pidgeotto:normal","Pidgeot:normal","Rattata:normal","Raticate:normal","Spearow:normal","Fearow:normal","Ekans:poison","Arbok:poison","Pikachu:electric","Raichu:electric","Sandshrew:ground","Sandslash:ground","Nidoran♀:poison","Nidorina:poison","Nidoqueen:poison","Nidoran♂:poison","Nidorino:poison","Nidoking:poison","Clefairy:fairy","Clefable:fairy","Vulpix:fire","Ninetales:fire","Jigglypuff:normal","Wigglytuff:normal","Zubat:poison","Golbat:poison","Oddish:grass","Gloom:grass","Vileplume:grass","Paras:bug","Parasect:bug","Venonat:bug","Venomoth:bug","Diglett:ground","Dugtrio:ground","Meowth:normal","Persian:normal","Psyduck:water","Golduck:water","Mankey:fighting","Primeape:fighting","Growlithe:fire","Arcanine:fire","Poliwag:water","Poliwhirl:water","Poliwrath:water","Abra:psychic","Kadabra:psychic","Alakazam:psychic","Machop:fighting","Machoke:fighting","Machamp:fighting","Bellsprout:grass","Weepinbell:grass","Victreebel:grass","Tentacool:water","Tentacruel:water","Geodude:rock","Graveler:rock","Golem:rock","Ponyta:fire","Rapidash:fire","Slowpoke:water","Slowbro:water","Magnemite:electric","Magneton:electric","Farfetch'd:normal","Doduo:normal","Dodrio:normal","Seel:water","Dewgong:water","Grimer:poison","Muk:poison","Shellder:water","Cloyster:water","Gastly:ghost","Haunter:ghost","Gengar:ghost","Onix:rock","Drowzee:psychic","Hypno:psychic","Krabby:water","Kingler:water","Voltorb:electric","Electrode:electric","Exeggcute:grass","Exeggutor:grass","Cubone:ground","Marowak:ground","Hitmonlee:fighting","Hitmonchan:fighting","Lickitung:normal","Koffing:poison","Weezing:poison","Rhyhorn:ground","Rhydon:ground","Chansey:normal","Tangela:grass","Kangaskhan:normal","Horsea:water","Seadra:water","Goldeen:water","Seaking:water","Staryu:water","Starmie:water","Mr. Mime:psychic","Scyther:bug","Jynx:ice","Electabuzz:electric","Magmar:fire","Pinsir:bug","Tauros:normal","Magikarp:water","Gyarados:water","Lapras:water","Ditto:normal","Eevee:normal","Vaporeon:water","Jolteon:electric","Flareon:fire","Porygon:normal","Omanyte:rock","Omastar:rock","Kabuto:rock","Kabutops:rock","Aerodactyl:rock","Snorlax:normal","Articuno:ice","Zapdos:electric","Moltres:fire","Dratini:dragon","Dragonair:dragon","Dragonite:dragon","Mewtwo:psychic","Mew:psychic","Chikorita:grass","Bayleef:grass","Meganium:grass","Cyndaquil:fire","Quilava:fire","Typhlosion:fire","Totodile:water","Croconaw:water","Feraligatr:water","Sentret:normal","Furret:normal","Hoothoot:normal","Noctowl:normal","Ledyba:bug","Ledian:bug","Spinarak:bug","Ariados:bug","Crobat:poison","Chinchou:water","Lanturn:water","Pichu:electric","Cleffa:fairy","Igglybuff:normal","Togepi:fairy","Togetic:fairy","Natu:psychic","Xatu:psychic","Mareep:electric","Flaaffy:electric","Ampharos:electric","Bellossom:grass","Marill:water","Azumarill:water","Sudowoodo:rock","Politoed:water","Hoppip:grass","Skiploom:grass","Jumpluff:grass","Aipom:normal","Sunkern:grass","Sunflora:grass","Yanma:bug","Wooper:water","Quagsire:water","Espeon:psychic","Umbreon:dark","Murkrow:dark","Slowking:water","Misdreavus:ghost","Unown:psychic","Wobbuffet:psychic","Girafarig:normal","Pineco:bug","Forretress:bug","Dunsparce:normal","Gligar:ground","Steelix:steel","Snubbull:fairy","Granbull:fairy","Qwilfish:water","Scizor:bug","Shuckle:bug","Heracross:bug","Sneasel:dark","Teddiursa:normal","Ursaring:normal","Slugma:fire","Magcargo:fire","Swinub:ice","Piloswine:ice","Corsola:water","Remoraid:water","Octillery:water","Delibird:ice","Mantine:water","Skarmory:steel","Houndour:dark","Houndoom:dark","Kingdra:water","Phanpy:ground","Donphan:ground","Porygon2:normal","Stantler:normal","Smeargle:normal","Tyrogue:fighting","Hitmontop:fighting","Smoochum:ice","Elekid:electric","Magby:fire","Miltank:normal","Blissey:normal","Raikou:electric","Entei:fire","Suicune:water","Larvitar:rock","Pupitar:rock","Tyranitar:rock","Lugia:psychic","Ho-Oh:fire","Celebi:psychic","Treecko:grass","Grovyle:grass","Sceptile:grass","Torchic:fire","Combusken:fire","Blaziken:fire","Mudkip:water","Marshtomp:water","Swampert:water","Poochyena:dark","Mightyena:dark","Zigzagoon:normal","Linoone:normal","Wurmple:bug","Silcoon:bug","Beautifly:bug","Cascoon:bug","Dustox:bug","Lotad:water","Lombre:water","Ludicolo:water","Seedot:grass","Nuzleaf:grass","Shiftry:grass","Taillow:normal","Swellow:normal","Wingull:water","Pelipper:water","Ralts:psychic","Kirlia:psychic","Gardevoir:psychic","Surskit:bug","Masquerain:bug","Shroomish:grass","Breloom:grass","Slakoth:normal","Vigoroth:normal","Slaking:normal","Nincada:bug","Ninjask:bug","Shedinja:bug","Whismur:normal","Loudred:normal","Exploud:normal","Makuhita:fighting","Hariyama:fighting","Azurill:normal","Nosepass:rock","Skitty:normal","Delcatty:normal","Sableye:dark","Mawile:steel","Aron:steel","Lairon:steel","Aggron:steel","Meditite:fighting","Medicham:fighting","Electrike:electric","Manectric:electric","Plusle:electric","Minun:electric","Volbeat:bug","Illumise:bug","Roselia:grass","Gulpin:poison","Swalot:poison","Carvanha:water","Sharpedo:water","Wailmer:water","Wailord:water","Numel:fire","Camerupt:fire","Torkoal:fire","Spoink:psychic","Grumpig:psychic","Spinda:normal","Trapinch:ground","Vibrava:ground","Flygon:ground","Cacnea:grass","Cacturne:grass","Swablu:normal","Altaria:dragon","Zangoose:normal","Seviper:poison","Lunatone:rock","Solrock:rock","Barboach:water","Whiscash:water","Corphish:water","Crawdaunt:water","Baltoy:ground","Claydol:ground","Lileep:rock","Cradily:rock","Anorith:rock","Armaldo:rock","Feebas:water","Milotic:water","Castform:normal","Kecleon:normal","Shuppet:ghost","Banette:ghost","Duskull:ghost","Dusclops:ghost","Tropius:grass","Chimecho:psychic","Absol:dark","Wynaut:psychic","Snorunt:ice","Glalie:ice","Spheal:ice","Sealeo:ice","Walrein:ice","Clamperl:water","Huntail:water","Gorebyss:water","Relicanth:water","Luvdisc:water","Bagon:dragon","Shelgon:dragon","Salamence:dragon","Beldum:steel","Metang:steel","Metagross:steel","Regirock:rock","Regice:ice","Registeel:steel","Latias:dragon","Latios:dragon","Kyogre:water","Groudon:ground","Rayquaza:dragon","Jirachi:steel","Deoxys:psychic"] /* DEX_DATA_END */;

  if (moduleEnabled('tiers')) (() => {
    // ==== src/data/capture.js ====
    // Gerado por build-data.mjs: preço de captura do Pokémon principal de cada hunt. Não edite à mão.
    const CAPTURE = /* CAPTURE_DATA_START */ {"certainAt":3,"profitSchedule":{"start":"2026-11-20","from":0.1,"stepPerDay":-0.025,"to":0.05},"ultraBallValue":130,"hunts":{"hoenn-zigzagoon":[263,30,90000],"hoenn-seedot":[273,15,90000],"hoenn-wurmple":[265,15,90000],"hoenn-lotad":[270,15,90000],"hoenn-ralts":[280,15,135000],"hoenn-poochyena":[261,30,90000],"hoenn-taillow":[276,30,90000],"hoenn-shroomish":[285,30,90000],"hoenn-azurill":[298,15,90000],"hoenn-slakoth":[287,15,135000],"hoenn-meditite":[307,30,90000],"hoenn-surskit":[283,30,90000],"hoenn-nincada":[290,30,90000],"hoenn-whismur":[293,15,90000],"hoenn-beldum":[374,15,135000],"hoenn-cascoon":[268,30,90000],"hoenn-silcoon":[266,30,90000],"hoenn-skitty":[300,30,90000],"hoenn-makuhita":[296,30,90000],"hoenn-mudkip":[258,15,135000],"hoenn-torchic":[255,15,135000],"hoenn-treecko":[252,15,135000],"hoenn-wynaut":[360,30,90000],"hoenn-aron":[304,15,90000],"hoenn-sableye":[302,75,96000],"hoenn-electrike":[309,30,90000],"hoenn-gulpin":[316,30,90000],"hoenn-minun":[312,75,96000],"hoenn-plusle":[311,75,96000],"hoenn-volbeat":[313,75,96000],"hoenn-barboach":[339,30,90000],"hoenn-illumise":[314,75,96000],"hoenn-carvanha":[318,30,90000],"hoenn-corphish":[341,30,90000],"hoenn-luvdisc":[370,75,90000],"hoenn-nosepass":[299,75,90000],"hoenn-wailmer":[320,30,90000],"hoenn-beautifly":[267,75,96000],"hoenn-wingull":[278,30,90000],"hoenn-dustox":[269,75,96000],"hoenn-spinda":[327,75,90000],"hoenn-torkoal":[324,75,96000],"hoenn-delcatty":[301,75,96000],"hoenn-lunatone":[337,75,96000],"hoenn-seviper":[336,75,96000],"hoenn-solrock":[338,75,96000],"hoenn-zangoose":[335,75,96000],"hoenn-anorith":[347,30,90000],"hoenn-lileep":[345,30,90000],"hoenn-numel":[322,30,90000],"hoenn-lombre":[271,30,90000],"hoenn-baltoy":[343,30,90000],"hoenn-nuzleaf":[274,30,90000],"hoenn-swablu":[333,30,90000],"hoenn-combusken":[256,30,135000],"hoenn-grovyle":[253,30,135000],"hoenn-cacnea":[331,30,90000],"hoenn-marshtomp":[259,30,135000],"hoenn-spoink":[325,30,90000],"hoenn-trapinch":[328,15,135000],"hoenn-mightyena":[262,75,96000],"hoenn-vigoroth":[288,30,135000],"hoenn-clamperl":[366,30,90000],"hoenn-feebas":[349,30,90000],"hoenn-roselia":[315,75,96000],"hoenn-kirlia":[281,30,135000],"hoenn-linoone":[264,75,96000],"hoenn-loudred":[294,30,90000],"hoenn-metang":[375,30,135000],"hoenn-kecleon":[352,75,96000],"hoenn-ninjask":[291,75,96000],"hoenn-shedinja":[292,75,90000],"hoenn-absol":[359,75,96000],"hoenn-shuppet":[353,30,90000],"hoenn-tropius":[357,75,96000],"hoenn-bagon":[371,15,135000],"hoenn-masquerain":[284,75,96000],"hoenn-swellow":[277,75,96000],"hoenn-castform":[351,75,96000],"hoenn-breloom":[286,75,96000],"hoenn-duskull":[355,30,90000],"hoenn-snorunt":[361,30,90000],"hoenn-chimecho":[358,75,96000],"hoenn-hariyama":[297,75,96000],"hoenn-spheal":[363,15,90000],"hoenn-pelipper":[279,75,96000],"hoenn-manectric":[310,75,96000],"hoenn-swalot":[317,75,96000],"hoenn-ludicolo":[272,75,481000],"hoenn-milotic":[350,75,962000],"hoenn-shiftry":[275,75,481000],"hoenn-relicanth":[369,75,481000],"hoenn-crawdaunt":[342,75,96000],"hoenn-sharpedo":[319,75,96000],"hoenn-shelgon":[372,30,135000],"hoenn-gardevoir":[282,75,962000],"hoenn-whiscash":[340,75,96000],"hoenn-cacturne":[332,75,96000],"hoenn-gorebyss":[368,75,481000],"hoenn-grumpig":[326,75,96000],"hoenn-huntail":[367,75,481000],"hoenn-lairon":[305,30,90000],"hoenn-sealeo":[364,30,90000],"hoenn-camerupt":[323,75,96000],"hoenn-altaria":[334,75,481000],"hoenn-mawile":[303,75,96000],"hoenn-vibrava":[329,30,135000],"hoenn-banette":[354,75,96000],"hoenn-claydol":[344,75,481000],"hoenn-dusclops":[356,75,96000],"hoenn-medicham":[308,75,96000],"hoenn-blaziken":[257,75,962000],"hoenn-sceptile":[254,75,962000],"hoenn-swampert":[260,75,962000],"hoenn-armaldo":[348,75,481000],"hoenn-cradily":[346,75,481000],"hoenn-exploud":[295,75,481000],"hoenn-slaking":[289,75,962000],"hoenn-wailord":[321,75,481000],"hoenn-aggron":[306,75,481000],"hoenn-glalie":[362,75,481000],"hoenn-walrein":[365,75,481000],"hoenn-flygon":[330,75,962000],"hoenn-metagross":[376,75,962000],"hoenn-salamence":[373,75,962000],"kanto-pidgey":[16,5,30],"kanto-rattata":[19,5,30],"kanto-caterpie":[10,5,30],"kanto-mankey-route22":[56,5,90],"kanto-spearow-route22":[21,5,60],"kanto-weedle":[13,5,30],"kanto-kakuna":[14,8,140],"kanto-fish-route22":[118,6,130],"kanto-fish-viridian":[60,6,130],"kanto-metapod":[11,8,140],"kanto-geodude":[74,6,130],"kanto-paras":[46,9,260],"kanto-horsea":[116,9,260],"kanto-krabby":[98,9,260],"kanto-magikarp":[129,7,110],"kanto-psyduck":[54,15,540],"kanto-seel":[86,9,260],"kanto-slowpoke":[79,15,540],"kanto-tentacool":[72,9,260],"kanto-abra":[63,11,360],"kanto-drowzee":[96,19,1100],"kanto-eevee":[133,19,2500],"kanto-ekans":[23,13,450],"kanto-spearow":[21,9,170],"kanto-diglett":[50,10,210],"kanto-pikachu":[25,10,700],"kanto-zubat":[41,10,210],"kanto-beedrill":[15,19,2500],"kanto-butterfree":[12,19,2500],"kanto-meowth":[52,13,450],"kanto-nidoran-f":[29,11,240],"kanto-nidoran-m":[32,11,240],"kanto-onix":[95,34,17000],"kanto-bellsprout":[69,9,260],"kanto-oddish":[43,9,260],"kanto-farfetchd":[83,21,1600],"kanto-machop":[66,19,1100],"kanto-cubone":[104,17,800],"kanto-growlithe":[58,13,450],"kanto-mankey":[56,13,450],"kanto-sandshrew":[27,19,1100],"kanto-vulpix":[37,13,450],"kanto-clefairy":[35,14,1100],"kanto-jigglypuff":[39,14,1100],"kanto-voltorb":[100,13,450],"kanto-dratini":[147,24,5300],"kanto-shellder":[90,19,1100],"kanto-kadabra":[64,30,12000],"kanto-nidorina":[30,19,2500],"kanto-nidorino":[33,19,2500],"kanto-tangela":[114,24,5300],"kanto-doduo":[84,13,450],"kanto-gastly-tower":[92,17,800],"kanto-lickitung":[108,19,2500],"kanto-pidgeotto":[17,19,2500],"kanto-magnemite":[81,17,800],"kanto-venonat":[48,17,800],"kanto-chansey":[113,32,15000],"kanto-exeggcute":[102,19,1100],"kanto-fearow":[22,34,17000],"kanto-fish-gyarados":[130,41,290000],"kanto-hitmonchan":[107,32,15000],"kanto-hitmonlee":[106,32,15000],"kanto-raticate":[20,24,5300],"kanto-fish-seaking":[119,24,5300],"kanto-fish-staryu":[120,15,540],"kanto-gloom":[44,24,5300],"kanto-pinsir":[127,32,73000],"kanto-rhyhorn":[111,26,3100],"kanto-scyther":[123,41,145000],"kanto-weepinbell":[70,15,1200],"kanto-arbok":[24,24,5300],"kanto-golbat":[42,28,9200],"kanto-jolteon":[135,41,290000],"kanto-kangaskhan":[115,41,145000],"kanto-sandslash":[28,34,17000],"kanto-tauros":[128,28,46000],"kanto-vaporeon":[134,41,145000],"kanto-bulbasaur":[1,21,3500],"kanto-charmander":[4,21,3500],"kanto-ivysaur":[2,30,12000],"kanto-squirtle":[7,21,3500],"kanto-grimer":[88,21,1600],"kanto-koffing":[109,24,2400],"kanto-parasect":[47,26,7000],"kanto-charmeleon":[5,30,12000],"kanto-graveler":[75,24,5300],"kanto-haunter":[93,24,5300],"kanto-kabuto":[140,23,2100],"kanto-omanyte":[138,23,2100],"kanto-poliwhirl":[61,24,5300],"kanto-wartortle":[8,30,12000],"kanto-clefable":[36,26,7000],"kanto-dugtrio":[51,26,7000],"kanto-raichu":[26,34,17000],"kanto-wigglytuff":[40,24,5300],"kanto-machoke":[67,34,17000],"kanto-kingler":[99,23,4600],"kanto-marowak":[105,34,17000],"kanto-nidoking":[34,38,118000],"kanto-nidoqueen":[31,38,118000],"kanto-persian":[53,26,7000],"kanto-ponyta":[77,30,12000],"kanto-primeape":[57,28,9200],"kanto-dragonair":[148,38,24000],"kanto-electabuzz":[125,41,145000],"kanto-electrode":[101,26,35000],"kanto-jynx":[124,26,7000],"kanto-magneton":[82,26,7000],"kanto-mr-mime":[122,36,20000],"kanto-dodrio":[85,26,7000],"kanto-venomoth":[49,26,7000],"kanto-seadra":[117,30,12000],"kanto-tentacruel":[73,36,102000],"kanto-seaking":[119,28,9200],"kanto-victreebel":[71,34,87000],"kanto-vileplume":[45,30,60000],"kanto-dewgong":[87,30,12000],"kanto-venusaur":[3,41,290000],"kanto-golduck":[55,30,60000],"kanto-weezing":[110,30,60000],"kanto-pidgeot":[18,36,20000],"kanto-hypno":[97,38,118000],"kanto-slowbro":[80,34,87000],"kanto-blastoise":[9,41,290000],"kanto-charizard":[6,41,290000],"kanto-machamp":[68,34,87000],"kanto-flareon":[136,41,145000],"kanto-magmar":[126,41,145000],"kanto-ninetales":[38,34,87000],"kanto-poliwrath":[62,38,118000],"kanto-kabutops":[141,45,174000],"kanto-muk":[89,38,118000],"kanto-omastar":[139,45,174000],"kanto-rapidash":[78,34,87000],"kanto-cloyster":[91,41,145000],"kanto-exeggutor":[103,41,145000],"kanto-lapras":[131,49,207000],"kanto-starmie":[121,41,290000],"kanto-alakazam":[65,41,290000],"kanto-arcanine":[59,49,413000],"kanto-golem":[76,49,207000],"kanto-snorlax":[143,49,413000],"kanto-gengar":[94,45,349000],"kanto-rhydon":[112,49,207000],"kanto-aerodactyl":[142,50,184200000],"kanto-dragonite":[149,50,430000],"johto-phanpy":[231,30,45000],"johto-teddiursa":[216,30,45000],"johto-dunsparce":[206,65,72000],"johto-sentret":[161,30,45000],"johto-hoppip":[187,15,45000],"johto-hoothoot":[163,30,45000],"johto-unown":[201,65,45000],"johto-cleffa":[173,15,45000],"johto-igglybuff":[174,15,45000],"johto-mareep":[179,15,45000],"johto-pichu":[172,15,45000],"johto-slugma":[218,30,45000],"johto-togepi":[175,30,45000],"johto-tyrogue":[236,30,45000],"johto-ledyba":[165,30,45000],"johto-spinarak":[167,30,45000],"johto-larvitar":[246,15,70000],"johto-cyndaquil":[155,15,70000],"johto-remoraid":[223,30,45000],"johto-smoochum":[238,30,45000],"johto-aipom":[190,65,45000],"johto-heracross":[214,65,724000],"johto-pineco":[204,30,45000],"johto-chikorita":[152,15,70000],"johto-snubbull":[209,30,45000],"johto-totodile":[158,15,70000],"johto-yanma":[193,65,72000],"johto-houndour":[228,30,45000],"johto-miltank":[241,65,362000],"johto-stantler":[234,65,72000],"johto-sunkern":[191,30,45000],"johto-shuckle":[213,65,72000],"johto-wooper":[194,30,45000],"johto-marill":[183,30,45000],"johto-steelix":[208,65,362000],"johto-elekid":[239,30,45000],"johto-magby":[240,30,45000],"johto-quilava":[156,30,70000],"johto-togetic":[176,65,72000],"johto-flaaffy":[180,30,45000],"johto-furret":[162,65,72000],"johto-mantine":[226,65,72000],"johto-wobbuffet":[202,65,72000],"johto-bayleef":[153,30,70000],"johto-natu":[177,30,45000],"johto-smeargle":[235,65,45000],"johto-skiploom":[188,30,45000],"johto-sunflora":[192,65,72000],"johto-croconaw":[159,30,70000],"johto-ledian":[166,65,72000],"johto-azumarill":[184,65,72000],"johto-chinchou":[170,30,45000],"johto-delibird":[225,65,45000],"johto-sneasel":[215,65,72000],"johto-swinub":[220,30,45000],"johto-gligar":[207,65,72000],"johto-corsola":[222,65,72000],"johto-hitmontop":[237,65,72000],"johto-noctowl":[164,65,72000],"johto-quagsire":[195,65,72000],"johto-espeon":[196,65,724000],"johto-murkrow":[198,65,72000],"johto-umbreon":[197,65,362000],"johto-ariados":[168,65,72000],"johto-skarmory":[227,65,72000],"johto-sudowoodo":[185,65,72000],"johto-granbull":[210,65,72000],"johto-slowking":[199,65,362000],"johto-octillery":[224,65,362000],"johto-houndoom":[229,65,362000],"johto-xatu":[178,65,72000],"johto-donphan":[232,65,362000],"johto-misdreavus":[200,65,72000],"johto-lanturn":[171,65,72000],"johto-jumpluff":[189,65,72000],"johto-girafarig":[203,65,72000],"johto-pupitar":[247,30,70000],"johto-forretress":[205,65,72000],"johto-ursaring":[217,65,362000],"johto-ampharos":[181,65,362000],"johto-feraligatr":[160,65,724000],"johto-porygon2":[233,65,362000],"johto-piloswine":[221,65,72000],"johto-bellossom":[182,65,362000],"johto-meganium":[154,65,724000],"johto-qwilfish":[211,65,72000],"johto-crobat":[169,65,724000],"johto-typhlosion":[157,65,724000],"johto-magcargo":[219,65,72000],"johto-politoed":[186,65,362000],"johto-blissey":[242,65,362000],"johto-kingdra":[230,65,724000],"johto-scizor":[212,65,724000],"johto-tyranitar":[248,65,724000],"outland-east":[208,90,690000],"outland-north":[154,90,1381000],"outland-south":[157,90,1381000],"outland-feraligatr":[160,90,1381000],"outland-blastoise":[9,90,1381000],"outland-gyarados":[130,90,1381000],"outland-mantine":[226,90,138000],"outland-pinsir":[127,90,690000],"outland-scyther":[123,90,690000],"outland-heracross":[214,90,1381000],"outland-parasect":[47,90,138000],"outland-girafarig":[203,90,138000],"outland-xatu":[178,90,138000],"outland-alakazam":[65,90,1381000],"outland-hypno":[97,90,690000],"outland-meganium":[154,90,1381000],"outland-venusaur":[3,90,1381000],"outland-remoraid":[223,90,62000],"outland-octillery":[224,90,690000],"outland-corsola":[222,90,138000],"outland-seadra":[117,90,138000],"outland-kingdra":[230,90,1381000],"outland-charmander":[4,90,138000],"outland-charmeleon":[5,90,138000],"outland-magby":[240,90,62000],"outland-magmar":[126,90,690000],"outland-arcanine":[59,90,1381000],"outland-charizard":[6,90,1381000],"outland-magnemite":[81,90,62000],"outland-magneton":[82,90,138000],"outland-voltorb":[100,90,62000],"outland-electrode":[101,90,690000],"outland-elekid":[239,90,62000],"outland-electabuzz":[125,90,690000],"outland-golem":[76,90,690000],"outland-rhydon":[112,90,690000],"outland-pupitar":[247,90,138000],"outland-steelix":[208,90,690000],"outland-gengar":[94,90,1381000],"outland-misdreavus":[200,90,138000],"outland-murkrow":[198,90,138000],"outland-hitmonchan":[107,90,138000],"outland-hitmonlee":[106,90,138000],"outland-hitmontop":[237,90,138000],"outland-nidoking":[34,90,690000],"outland-nidoqueen":[31,90,690000],"outland-donphan":[232,90,690000],"outland-sandslash":[28,90,138000],"outland-marowak":[105,90,138000],"outland-skarmory":[227,90,138000],"outland-noctowl":[164,90,138000],"outland-pidgeot":[18,90,138000],"outland-raichu":[26,90,138000],"outland-ampharos":[181,90,690000],"outland-miltank":[241,90,690000],"outland-wigglytuff":[40,90,138000],"outland-granbull":[210,90,138000],"outland-typhlosion":[157,90,1381000],"outland-piloswine":[221,90,138000],"outland-jynx":[124,90,138000],"outland-dewgong":[87,90,138000],"outland-cloyster":[91,90,690000],"outland-dragonair":[148,90,138000],"outland-crobat":[169,90,1381000],"outland-nightmare-steelix":[208,90,690000],"orre-venusaur-mega":[3,90,1381000],"orre-sceptile-mega":[254,90,1381000],"orre-beedrill-mega":[15,90,138000],"orre-pinsir-mega":[127,90,690000],"orre-scizor-mega":[212,90,1381000],"orre-blastoise-mega":[9,90,1381000],"orre-swampert-mega":[260,90,1381000],"orre-gyarados-mega":[130,90,1381000],"orre-sharpedo-mega":[319,90,138000],"orre-slowbro-mega":[80,90,690000],"orre-tyranitar-mega":[248,90,1381000],"orre-aggron-mega":[306,90,690000],"orre-steelix-mega":[208,90,690000],"orre-camerupt-mega":[323,90,138000],"orre-ampharos-mega":[181,90,690000],"orre-manectric-mega":[310,90,138000],"orre-metagross-mega":[376,90,1381000],"orre-glalie-mega":[362,90,690000],"orre-sableye-mega":[302,90,138000],"orre-mawile-mega":[303,90,138000],"orre-absol-mega":[359,90,138000],"orre-alakazam-mega":[65,90,1381000],"orre-gardevoir-mega":[282,90,1381000],"orre-charizard-mega-x":[6,90,1381000],"orre-charizard-mega-y":[6,90,1381000],"orre-blaziken-mega":[257,90,1381000],"orre-medicham-mega":[308,90,138000],"orre-heracross-mega":[214,90,1381000],"orre-kangaskhan-mega":[115,90,690000],"orre-gengar-mega":[94,90,1381000],"orre-banette-mega":[354,90,138000],"orre-houndoom-mega":[229,90,690000],"orre-aerodactyl-mega":[142,90,184200000],"orre-salamence-mega":[373,90,1381000],"orre-altaria-mega":[334,90,690000],"orre-pidgeot-mega":[18,90,138000],"nightmare-scizor":[212,90,1381000],"nightmare-sceptile":[254,90,1381000],"nightmare-crobat":[169,90,1381000],"nightmare-nidoking":[34,90,690000],"nightmare-gengar":[94,90,1381000],"nightmare-dusclops":[356,90,138000],"nightmare-absol":[359,90,138000],"nightmare-umbreon":[197,90,690000],"nightmare-alakazam":[65,90,1381000],"nightmare-espeon":[196,90,1381000],"nightmare-ampharos":[181,90,690000],"nightmare-jolteon":[135,90,1381000],"nightmare-charizard":[6,90,1381000],"nightmare-ninetales":[38,90,690000],"nightmare-houndoom":[229,90,690000],"nightmare-mightyena":[262,90,138000],"nightmare-gyarados":[130,90,1381000],"nightmare-milotic":[350,90,1381000],"nightmare-lapras":[131,90,690000],"nightmare-kingdra":[230,90,1381000],"nightmare-swampert":[260,90,1381000],"nightmare-vaporeon":[134,90,690000],"nightmare-dragonite":[149,90,1381000],"nightmare-salamence":[373,90,1381000],"nightmare-flygon":[330,90,1381000],"nightmare-dragonair":[148,90,138000],"nightmare-tyranitar":[248,90,1381000],"nightmare-steelix":[208,90,690000],"nightmare-aerodactyl":[142,90,184200000],"nightmare-metagross":[376,90,1381000],"castelo-viridian":[137,50,20592000],"castelo-cerulean":[137,50,20592000],"castelo-pewter":[137,50,20592000],"castelo-vermilion":[137,50,20592000],"castelo-celadon":[137,50,20592000],"castelo-fuchsia":[137,50,20592000],"castelo-saffron":[137,50,20592000],"castelo-cinnabar":[137,50,20592000],"castelo-viridian-campo":[351,50,90000],"castelo-cerulean-campo":[235,50,45000],"castelo-pewter-campo":[327,50,90000],"castelo-vermilion-campo":[83,50,19000],"castelo-celadon-campo":[137,50,20592000],"castelo-fuchsia-campo":[335,50,90000],"castelo-saffron-campo":[201,50,45000],"castelo-cinnabar-campo":[132,50,19000]}} /* CAPTURE_DATA_END */;

    // ==== src/tiers/common.js ====
    // Tiers e recomendações: constantes, dados do guia e selos de tier compartilhados pelo mercado, mapa e ficha.
    const STORAGE_KEY = 'pokeafk-market-filtros:v1';
    const NATURES = [
      'Adamant', 'Bashful', 'Bold', 'Brave', 'Calm', 'Careful', 'Docile',
      'Gentle', 'Hardy', 'Hasty', 'Impish', 'Jolly', 'Lax', 'Lonely', 'Mild',
      'Modest', 'Naive', 'Naughty', 'Quiet', 'Quirky', 'Rash', 'Relaxed',
      'Sassy', 'Serious', 'Timid',
    ];
    const STATS = [
      ['hp', 'HP', 'HP'], ['atk', 'Atq', 'ATQ'], ['def', 'Def', 'DEF'],
      ['spa', 'Atq. Esp.', 'AT.E'], ['spd', 'Def. Esp.', 'DF.E'], ['spe', 'Vel', 'VEL'],
    ];
    const STAT_KEYS = new Map(STATS.map(([stat, , label]) => [label, stat]));
    const STAT_LABELS = new Map(STATS.map(([stat, label]) => [stat, label]));
    // Nature chart: rows are the raised stat, columns the lowered one; the diagonal is neutral.
    const NATURE_STATS = ['atk', 'def', 'spa', 'spd', 'spe'];
    const NATURE_CHART = [
      ['Hardy', 'Lonely', 'Adamant', 'Naughty', 'Brave'],
      ['Bold', 'Docile', 'Impish', 'Lax', 'Relaxed'],
      ['Modest', 'Mild', 'Bashful', 'Rash', 'Quiet'],
      ['Calm', 'Gentle', 'Careful', 'Quirky', 'Sassy'],
      ['Timid', 'Hasty', 'Jolly', 'Naive', 'Serious'],
    ];
    const NATURE_EFFECTS = new Map(NATURE_CHART.flatMap((row, up) =>
      row.map((nature, down) => [nature, { up: NATURE_STATS[up], down: NATURE_STATS[down] }])));
    function natureEffect(nature) {
      const effect = NATURE_EFFECTS.get(nature);
      if (!effect) return '';
      if (effect.up === effect.down) return 'neutra';
      return `+${STAT_LABELS.get(effect.up)} −${STAT_LABELS.get(effect.down)}`;
    }
    function natureWithEffect(nature) {
      const effect = natureEffect(nature);
      return effect ? `${nature} (${effect})` : nature;
    }
    const ROLES = {
      physical: 'Físico', special: 'Especial', mixed: 'Misto', support: 'Suporte',
    };
    const RANK_PAGE_SIZE = 10;
    const PRIORITY_IV = 28;
    const TIERS = ['S', 'A', 'B', 'C', 'D'];
    // Legendary and mythical Pokémon from generations 1–3.
    const LEGENDARY_DEX = new Set([
      144, 145, 146, 150, 151, 243, 244, 245, 249, 250, 251,
      377, 378, 379, 380, 381, 382, 383, 384, 385, 386,
    ]);
    const CATEGORIES = { normal: 'Espécies normais', special: 'Lendários e Megas', all: 'Todas' };
    function profileCategory(profile) {
      return profile.isMega || LEGENDARY_DEX.has(Number(profile.id)) ? 'special' : 'normal';
    }
    // Three tier lists (pedido do usuário, 2026-12-02): the hunt (XP per hour, several wild ones at once),
    // a single-target boss (damage per second) and a competitive duel.
    const MODES = {
      pve: { label: 'Hunt (XP/h)', short: 'Hunt', title: 'Hunt' },
      boss: { label: 'Boss (dano)', short: 'Boss', title: 'Boss' },
      pvp: { label: 'Competitivo', short: 'Comp', title: 'Competitivo' },
    };
    const MODE_KEY = 'pokeafk-market-filtros:mode';
    function readMode() {
      try {
        const saved = localStorage.getItem(MODE_KEY);
        return saved in MODES ? saved : 'pve';
      } catch {
        return 'pve';
      }
    }
    function saveMode(mode) {
      try {
        localStorage.setItem(MODE_KEY, mode);
      } catch {
        // The choice only lasts for this page when storage is blocked.
      }
    }
    function rated(profile, mode) {
      return Boolean(profile?.[mode]?.tier) && Number.isFinite(profile[mode].score);
    }
    const rankedProfiles = Object.values(MARKET_GUIDE?.profiles ?? {})
      .filter(profile => rated(profile, 'pve') && rated(profile, 'pvp'))
      .map(profile => ({ ...profile, category: profileCategory(profile) }));
    const scoreFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
    const TIER_BADGE = 'pafk-tier-badge';

    // Best final evolution (megas excluded) that represents a dex number in the market lists.
    function speciesRating(dex, mode) {
      const mapped = MARKET_GUIDE?.species?.[Number(dex)];
      return (mapped?.finals ?? []).map(id => MARKET_GUIDE.profiles[id])
        .filter(profile => rated(profile, mode))
        .sort((left, right) => right[mode].score - left[mode].score)[0] ?? null;
    }

    // General list (pedido do usuário, 2026-12-03): the average of the three scores, shown first in the badge.
    const GENERAL = { short: 'Geral', title: 'Geral (média das três)' };
    const TIER_MODES = Object.keys(MODES);
    function tierSegment(mode, tier, showMode = true) {
      const segment = document.createElement('span');
      segment.className = 'pafk-tier-seg';
      segment.dataset.tier = tier;
      segment.innerHTML = `${showMode ? `<small>${(MODES[mode] ?? GENERAL).short}</small>` : ''}<b>${tier}</b>`;
      return segment;
    }

    function createTierBadge(dex, modes = ['general', ...TIER_MODES]) {
      const ratings = modes.map(mode => [mode, speciesRating(dex, mode)]).filter(([, profile]) => profile);
      if (!ratings.length) return null;
      const badge = document.createElement('span');
      badge.className = TIER_BADGE;
      badge.dataset.dex = String(dex);
      badge.title = ratings.map(([mode, profile]) => {
        const reference = String(profile.id) === String(dex) ? '' : ` (${profile.name})`;
        return `${(MODES[mode] ?? GENERAL).title}: tier ${profile[mode].tier}, nota ${scoreFormat.format(profile[mode].score)}${reference}`;
      }).join(' · ');
      badge.setAttribute('aria-label', badge.title);
      badge.append(...ratings.map(([mode, profile]) => tierSegment(mode, profile[mode].tier)));
      return badge;
    }

    function placeTierBadge(host, dex, modes) {
      if (!host || !dex) return;
      const current = host.querySelector(`:scope > .${TIER_BADGE}`);
      if (current?.dataset.dex === String(dex)) return;
      current?.remove();
      const badge = createTierBadge(dex, modes);
      if (!badge) return;
      badge.dataset.pafk = '';
      host.append(badge);
    }

    function dexFromAsset(url) {
      return String(url ?? '').match(/\/assets\/mon\/(?:icon|front)\/(\d+)\.png/)?.[1];
    }

    // MAPA window: hunt list rows and the card of the selected hunt (the map itself is a canvas).

    // PvE: the hunts a build is best at (profile.pve.targets, from rank-pokemon.mjs favorableTargets).
    const HUNT_TYPE_NAMES = { normal: 'Normal', fighting: 'Lutador', flying: 'Voador', poison: 'Venenoso', ground: 'Terrestre', rock: 'Pedra', bug: 'Inseto', ghost: 'Fantasma', steel: 'Aço', fire: 'Fogo', water: 'Água', grass: 'Planta', electric: 'Elétrico', psychic: 'Psíquico', ice: 'Gelo', dragon: 'Dragão', dark: 'Sombrio', fairy: 'Fada' };
    function huntTargetsText(build) {
      if (!build?.targets?.length) return '';
      return build.targets.map(target => target.types.map(type => HUNT_TYPE_NAMES[type] ?? type).join('/')).join(', ');
    }

    // ==== src/tiers/badges.js ====
    // Selos de tier e de captura no MAPA, selo na ficha do Pokémon e a seção "Moveset recomendado" da ficha.

    // With VIP, the "Captura" guide estimates the spend from zero accumulated luck as
    // price / (1 + margin). Divide by the Ultra Ball's value in the game's capture table.
    const captureCount = new Intl.NumberFormat('pt-BR');

    function captureMargin(now = Date.now()) {
      const schedule = CAPTURE.profitSchedule;
      if (!schedule) return 0;
      const day = Math.floor((now - (Date.parse(`${schedule.start}T00:00:00Z`) + 3 * 3600e3)) / 864e5);
      const value = schedule.from + schedule.stepPerDay * Math.max(0, day);
      return Math.min(Math.max(schedule.from, schedule.to), Math.max(Math.min(schedule.from, schedule.to), value));
    }

    function createCaptureSegment(huntId, level, price, name) {
      const ultra = CAPTURE.ultraBallValue;
      const average = Math.max(1, Math.round(price / (1 + captureMargin()) / ultra));
      const guaranteed = Math.ceil(CAPTURE.certainAt * price / ultra);
      const averageLabel = `${captureCount.format(average)} Ultra Ball${average === 1 ? '' : 's'}`;

      const segment = document.createElement('span');
      segment.className = 'pafk-tier-seg pafk-catch-seg';
      segment.dataset.hunt = huntId;
      segment.innerHTML = '<img src="/assets/ui/hud-icons/26-ultra-ball.png" alt=""><b></b>';
      segment.querySelector('b').textContent = `≈ ${averageLabel}`;
      segment.title = `Em média, ${averageLabel} para capturar ${name || 'o Pokémon principal'} comum (Nv. ${level} ao capturar). `
        + 'Estimativa com VIP, começando com Sorte acumulada zero e sem bônus. '
        + `Captura garantida com até ${captureCount.format(guaranteed)} Ultra Ball${guaranteed === 1 ? '' : 's'} com VIP. `
        + 'Cada selvagem derrotado aceita uma bola.';
      segment.setAttribute('aria-label', segment.title);
      return segment;
    }

    // Names are single lines with an ellipsis, so the badges get a line of their own below the place:
    // the tiers of the main Pokémon and how many Ultra Balls it takes to catch it in this hunt.
    function placeMapBadges(host, dex, huntId) {
      if (!host || !dex) return;
      let line = host.querySelector(':scope > .pafk-map-line');
      if (!line) {
        line = document.createElement('span');
        line.className = 'pafk-map-line';
        line.dataset.pafk = '';
        host.append(line);
      }
      placeTierBadge(line, dex, TIER_MODES);
      const entry = CAPTURE.hunts[huntId];
      const current = line.querySelector(':scope > .pafk-catch-seg');
      if (!entry || String(entry[0]) !== String(dex)) {
        current?.remove();
        return;
      }
      if (current?.dataset.hunt === huntId) return;
      current?.remove();
      // The name is the first text of the row or card ("Fearow", or "Fearow · Rota 17").
      const name = host.querySelector('strong')?.firstChild?.textContent.trim() ?? '';
      const [, level, price] = entry;
      line.append(createCaptureSegment(huntId, level, price, name));
    }

    function decorateMap() {
      for (const row of document.querySelectorAll('.modal .mx-row[data-hunt]')) {
        placeMapBadges(row.querySelector('.mx-row-main'), dexFromAsset(row.querySelector('.icon')?.style.backgroundImage), row.dataset.hunt);
      }
      // The card has no hunt id; it shows the hunt selected in the list.
      const selected = document.querySelector('.modal .mx-row.sel[data-hunt]')?.dataset.hunt;
      for (const card of document.querySelectorAll('.modal .mx-card')) {
        placeMapBadges(card.querySelector('.mx-card-txt'), dexFromAsset(card.querySelector('.mx-card-art img')?.getAttribute('src')), selected);
      }
    }

    function moveKey(name) {
      return String(name).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
    }

    const sheetReference = new Map();

    function sheetCandidates(dex) {
      const mapped = MARKET_GUIDE?.species?.[Number(dex)];
      return [...(mapped?.finals ?? []), ...(mapped?.variants ?? [])]
        .map(id => MARKET_GUIDE.profiles[id])
        .filter(profile => rated(profile, 'pve') && rated(profile, 'pvp'));
    }

    function sheetColumn(profile, mode, known) {
      const build = profile[mode];
      const column = document.createElement('div');
      column.className = 'pafk-sheet-col';
      const head = document.createElement('div');
      head.className = 'pafk-sheet-title';
      const title = document.createElement('strong');
      title.textContent = MODES[mode].label;
      const badge = document.createElement('span');
      badge.className = TIER_BADGE;
      badge.append(tierSegment(mode, build.tier, false));
      const score = document.createElement('span');
      score.textContent = `nota ${scoreFormat.format(build.score)}`;
      head.append(title, badge, score);

      const list = document.createElement('ul');
      list.className = 'pafk-sheet-moves';
      let learned = 0;
      for (const name of build.moves) {
        const item = document.createElement('li');
        const has = known.has(moveKey(name));
        if (has) learned++;
        item.className = has ? 'is-known' : '';
        item.textContent = name;
        if (has) item.title = 'Este Pokémon já conhece';
        list.append(item);
      }
      const summary = document.createElement('p');
      summary.className = 'pafk-sheet-sum';
      summary.textContent = `${learned} de ${build.moves.length} golpes já aprendidos`;
      const nature = document.createElement('p');
      const [best, ...others] = build.natures ?? [];
      nature.innerHTML = '<span>Natureza</span> <b></b>';
      nature.querySelector('b').textContent = best
        ? natureWithEffect(best) + (others.length ? ` · ou ${others.map(natureWithEffect).join(', ')}` : '')
        : '—';
      const ivs = document.createElement('p');
      ivs.innerHTML = '<span>IVs prioritários</span> <b></b>';
      ivs.querySelector('b').textContent = priorityText(build) || '—';
      const huntText = huntTargetsText(build);
      const hunt = document.createElement('p');
      hunt.innerHTML = '<span>Caçar contra</span> <b></b>';
      hunt.querySelector('b').textContent = huntText;
      hunt.hidden = !huntText;
      const note = document.createElement('p');
      note.className = 'pafk-sheet-note';
      note.textContent = build.note ?? '';
      column.append(head, list, summary, nature, ivs, hunt);
      if (build.warn?.length) {
        const warn = document.createElement('p');
        warn.className = 'pafk-sheet-warn';
        warn.textContent = '⚠ ' + build.warn.join(' ');
        column.append(warn);
      }
      column.append(note);
      return column;
    }

    function createSheetPanel(dex, known) {
      const candidates = sheetCandidates(dex);
      if (!candidates.length) return null;
      const section = document.createElement('section');
      section.className = 'lab-panel pafk-sheet';
      section.dataset.pafk = '';
      section.dataset.pafkSheet = '';
      section.innerHTML = `
        <header class="lab-head pafk-sheet-head">
          <div><h3>Moveset recomendado</h3><p>Golpes por nível da linha evolutiva e HMs da Loja de Celadon (Cut, Rock Smash, Strength, Surf, Waterfall, Fly e Dive). TMs ficam de fora porque só saem da TM Box. ✓ marca os que este Pokémon já conhece.</p></div>
          <label class="pafk-sheet-ref" hidden>Forma de referência <select></select></label>
          <a class="pafk-hunt-link" data-pafk-hunt target="_blank" rel="noopener" title="Abre a Sugestão de hunt da tier list com os atributos, o nível e os golpes deste Pokémon">Simular hunts deste Pokémon ↗</a>
        </header>
        <p class="pafk-sheet-refnote" hidden></p>
        <div class="pafk-sheet-grid"></div>`;
      const label = section.querySelector('.pafk-sheet-ref');
      const select = label.querySelector('select');
      const grid = section.querySelector('.pafk-sheet-grid');
      const referenceNote = section.querySelector('.pafk-sheet-refnote');
      select.append(...candidates.map(profile => new Option(profile.name, profile.id)));
      label.hidden = candidates.length < 2;
      const own = candidates.find(profile => String(profile.id) === String(dex));
      // Megas need a stone, so the default is the strongest regular final form; Megas stay in the selector.
      const regular = candidates.filter(profile => !profile.isMega);
      const strongest = [...(regular.length ? regular : candidates)]
        .sort((a, b) => b.pve.score + b.pvp.score - a.pve.score - a.pvp.score)[0];
      const saved = candidates.find(profile => String(profile.id) === sheetReference.get(String(dex)));
      select.value = String((saved ?? own ?? strongest).id);

      function render() {
        const profile = candidates.find(candidate => String(candidate.id) === select.value) ?? candidates[0];
        grid.replaceChildren(...Object.keys(MODES).map(mode => sheetColumn(profile, mode, known)));
        referenceNote.hidden = String(profile.id) === String(dex);
        referenceNote.textContent = `Recomendação para ${profile.name}, a forma final usada como referência.`;
      }
      select.addEventListener('change', () => {
        sheetReference.set(String(dex), select.value);
        render();
      });
      render();
      return section;
    }

    // FICHA DO POKÉMON: tier next to level and type, recommended moves right after "Golpes conhecidos".
    function decorateSheet() {
      for (const lab of document.querySelectorAll('.lab[data-lab-dex]')) {
        const dex = lab.dataset.labDex;
        placeTierBadge(lab.querySelector('.lab-hero .lab-tags'), dex);
        const movesPanel = lab.querySelector('section[data-lab-section="golpes"]');
        if (!movesPanel) continue;
        const known = new Set([...movesPanel.querySelectorAll('.mv-name')].map(element => moveKey(element.textContent)));
        const key = `${dex}#${[...known].join('|')}`;
        const current = movesPanel.nextElementSibling?.matches('[data-pafk-sheet]') ? movesPanel.nextElementSibling : null;
        if (current?.dataset.key === key) { updateHuntLink(lab, dex, movesPanel); continue; }
        current?.remove();
        lab.querySelectorAll('[data-pafk-sheet]').forEach(stale => stale.remove());
        const section = createSheetPanel(dex, known);
        if (!section) continue;
        section.dataset.key = key;
        movesPanel.after(section);
        updateHuntLink(lab, dex, movesPanel);
      }
    }

    // Link to the tier list's hunt suggestion with this Pokémon (pedido do usuário, 2026-12-02): the sheet's
    // current stats (nature, shiny, IVs and lab boost already in them), level, shiny and known moves. Only
    // reads the page; the player opens the link.
    const HUNT_PAGE = 'https://keter45.github.io/pokeafk-tools/tierlist.html';
    function setHuntLink(link, params) {
      const href = HUNT_PAGE + '#hunt?' + params.toString();
      if (link.href !== href) link.href = href;
    }

    function updateHuntLink(lab, dex, movesPanel) {
      const link = lab.querySelector('[data-pafk-hunt]');
      if (!link) return;
      const params = new URLSearchParams({ dex: String(dex), src: 'ficha' });
      const level = lab.querySelector('.lab-level')?.textContent.match(/\d+/)?.[0];
      if (level) params.set('lv', level);
      if (lab.classList.contains('lab-shiny') || lab.querySelector('.lab-hero.is-shiny')) params.set('shiny', '1');
      const stats = [...lab.querySelectorAll('.lab-stats .lab-stat .lab-stat-n strong')]
        .map(element => Number(element.textContent.replace(/\D+/g, '')));
      if (stats.length === 6 && stats.every(value => value > 0)) params.set('stats', stats.join(','));
      const moves = [...movesPanel.querySelectorAll('.mv-name')].map(element => element.textContent.trim().toUpperCase()).filter(Boolean);
      if (moves.length) params.set('moves', moves.slice(0, 4).join('|'));
      setHuntLink(link, params);
    }

    // MECÂNICAS → Caças: the selected team chip has the Pokémon's ID, level and actual sprite.
    function decorateHuntGuide() {
      const hunts = document.querySelector('.modal.open .mc-hunts');
      const target = hunts?.querySelector('.mc-who-id');
      if (!target) return;
      let link = target.querySelector('[data-pafk-hunt-guide]');
      const mon = hunts.querySelector('.mc-chip[data-mc-mon][aria-pressed="true"]');
      const sprite = mon?.querySelector('.icon')?.style.backgroundImage.match(/\/assets\/mon\/icon\/(\d+)(?:-[\w-]+?)?(s?)\.png\b/);
      const dex = Number(sprite?.[1]);
      const level = Number(mon?.querySelector('small')?.textContent.match(/\d+/)?.[0]);
      if (!dex || !level) {
        link?.remove();
        return;
      }

      const shiny = sprite[2] === 's';
      const hud = document.querySelector('.hud.world-hud');
      const trainer = hud?.querySelector('.hud-trainer-level')?.textContent.match(/\d+/)?.[0];
      const { ivs, nature, stats, moves } = leagueObservedPokemon(hud, mon.dataset.mcMon, { dex, level, shiny });
      const params = new URLSearchParams({ dex, lv: level, shiny: shiny ? '1' : '0', src: 'cacas' });
      if (trainer) params.set('trainer', trainer);
      if (ivs) params.set('ivs', ivs.join(','));
      if (nature) params.set('nat', nature);
      if (stats) params.set('stats', stats.join(','));
      if (moves) params.set('moves', moves.join('|'));

      if (!link) {
        link = document.createElement('a');
        link.className = 'pafk-hunt-link';
        link.dataset.pafk = '';
        link.dataset.pafkHuntGuide = '';
        link.textContent = 'Simular hunts ↗';
        link.target = '_blank';
        link.rel = 'noopener';
        target.append(link);
      }
      const name = target.querySelector('h3')?.textContent.trim();
      link.setAttribute('aria-label', name ? `Simular hunts de ${name} (abre em outra aba)` : 'Simular hunts (abre em outra aba)');
      link.title = stats && moves ? 'Abre a Sugestão de hunt com os dados da ficha lida nesta sessão'
        : 'Abre a Sugestão de hunt. Você pode ajustar os atributos e golpes no simulador.';
      setHuntLink(link, params);
    }

    function decorateTierBadges() {
      for (const button of document.querySelectorAll('.mk .mk-sp-go[data-species]')) {
        const row = button.parentElement;
        placeTierBadge(row?.querySelector('.mk-spr-x > b, .mk-sp-x > h4'), button.dataset.species);
      }
      const spec = document.querySelector('.mk .mk-spec');
      const dex = spec?.querySelector('.mk-dexno')?.textContent.trim().match(/^#(\d+)$/)?.[1];
      if (dex) placeTierBadge(spec.querySelector('.mk-spec-name'), dex);
    }

    // ==== src/market/filters.js ====
    // Filtros de natureza e IV do Mercado da Comunidade e o painel de recomendação.
    const OFFER_LIST = '.mk-offers, .mk-lrs';
    const OFFER_ROW = 'article.mk-offer, article.mk-lr';
    const FILTERED_ATTR = 'data-pafk-filtered';
    const memoryFilters = new Map();

    function validIV(value) {
      return Number.isInteger(value) && value >= 0 && value <= 31;
    }

    function emptyFilters() {
      return { natures: new Set(), minimums: new Map() };
    }

    function storageKey(scope) {
      return scope === 'all' ? STORAGE_KEY : `${STORAGE_KEY}:${scope}`;
    }

    function readFilters(scope) {
      if (memoryFilters.has(scope)) return memoryFilters.get(scope);
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey(scope)) || '{}');
        const savedNatures = Array.isArray(saved?.natures) ? saved.natures : [];
        return {
          natures: new Set(NATURES.filter(nature => savedNatures.includes(nature))),
          minimums: new Map(STATS.flatMap(([stat]) => validIV(saved?.minimums?.[stat])
            ? [[stat, saved.minimums[stat]]]
            : [])),
        };
      } catch {
        return emptyFilters();
      }
    }

    function saveFilters(scope, filters) {
      const { natures, minimums } = filters;
      try {
        if (!natures.size && !minimums.size) {
          localStorage.removeItem(storageKey(scope));
        } else {
          localStorage.setItem(storageKey(scope), JSON.stringify({
            natures: [...natures],
            minimums: Object.fromEntries(minimums),
          }));
        }
        memoryFilters.delete(scope);
      } catch {
        memoryFilters.set(scope, filters);
      }
    }

    function matchOffer(offer, { natures, minimums }) {
      let unknown = false;
      if (natures.size) {
        if (offer.nature && !natures.has(offer.nature)) return false;
        unknown = !offer.nature;
      }
      for (const [stat, minimum] of minimums) {
        const value = offer.ivs[stat];
        if (!validIV(value)) unknown = true;
        else if (value < minimum) return false;
      }
      return unknown ? null : true;
    }

    function readOffer(row) {
      const rawNature = row.querySelector('.mk-lr-nature, :scope > .mk-offer-who > small')?.textContent.trim();
      return { nature: NATURES.includes(rawNature) ? rawNature : null, ivs: readIVs(row.querySelector('.mk-ivs')) };
    }

    function readIVs(grid) {
      const ivs = {};
      for (const stat of grid?.children ?? []) {
        const label = stat.querySelector('small')?.textContent.trim().toUpperCase();
        const value = stat.querySelector('b')?.textContent.trim();
        const key = STAT_KEYS.get(label);
        if (key && /^\d{1,2}$/.test(value)) ivs[key] = Number(value);
      }
      return ivs;
    }

    function setNatureCheckboxes(form, natures) {
      for (const checkbox of form.querySelectorAll('[name="nature"]')) {
        checkbox.checked = natures.has(checkbox.value);
      }
      updateNatureCount(form);
    }

    function updateNatureCount(form) {
      const selected = form.querySelectorAll('[name="nature"]:checked').length;
      const summary = form.querySelector('[data-count]');
      summary.textContent = selected
        ? `· ${selected} ${selected === 1 ? 'selecionada' : 'selecionadas'}` : '';
      for (const head of form.querySelectorAll('[data-nat-row], [data-nat-col]')) {
        const boxes = natureGroup(form, head);
        head.setAttribute('aria-pressed', String(boxes.every(box => box.checked)));
      }
    }

    // Checkboxes of one chart row (raised stat) or column (lowered stat).
    function natureGroup(form, head) {
      const selector = head.dataset.natRow
        ? `.pafk-nat[data-up="${head.dataset.natRow}"] input`
        : `.pafk-nat[data-down="${head.dataset.natCol}"] input`;
      return [...form.querySelectorAll(selector)];
    }

    // Empty or 0 means "any IV"; anything else is clamped to 0–31.
    function cleanIV(raw) {
      if (String(raw).trim() === '') return '';
      const value = Math.round(Number(raw));
      if (!Number.isFinite(value)) return '';
      const clamped = Math.min(31, Math.max(0, value));
      return clamped ? String(clamped) : '';
    }

    function syncIVRow(form, stat) {
      const input = form.elements.namedItem(stat);
      const range = form.querySelector(`[data-iv-range="${stat}"]`);
      const value = Number(cleanIV(input.value) || 0);
      range.value = String(value);
      input.closest('.pafk-iv').classList.toggle('is-set', value > 0);
    }

    function syncForm(form) {
      updateNatureCount(form);
      for (const [stat] of STATS) syncIVRow(form, stat);
    }

    function readForm(form) {
      const data = new FormData(form);
      return {
        natures: new Set(data.getAll('nature')),
        minimums: new Map(STATS.flatMap(([stat]) => {
          const value = cleanIV(data.get(stat) ?? '');
          return value ? [[stat, Number(value)]] : [];
        })),
      };
    }

    // Stars the recommended natures and priority IVs in the form (build = null clears them).
    function markRecommended(form, build) {
      const natures = new Set(build?.natures ?? []);
      const priority = new Set(build?.priority ?? []);
      for (const cell of form.querySelectorAll('.pafk-nat')) {
        const nature = cell.querySelector('input').value;
        cell.toggleAttribute('data-rec', natures.has(nature));
        cell.title = natures.has(nature) ? `${natureWithEffect(nature)} · recomendada` : natureWithEffect(nature);
      }
      for (const row of form.querySelectorAll('.pafk-iv')) {
        const rec = priority.has(row.dataset.iv);
        row.toggleAttribute('data-rec', rec);
        row.title = rec ? 'Prioritário na recomendação' : '';
      }
    }

    function priorityText(profile) {
      return profile.priority.map(stat => STAT_LABELS.get(stat) ?? stat).join(' → ');
    }

    function updateRecommendation(dex) {
      const section = panel.querySelector('[data-recommendation]');
      section.hidden = !MARKET_GUIDE || !dex;
      markRecommended(form, null);
      if (section.hidden) return;

      const mapped = MARKET_GUIDE.species[Number(dex)];
      const finals = (mapped?.finals ?? []).map(id => MARKET_GUIDE.profiles[id]).filter(Boolean);
      const variants = (mapped?.variants ?? []).map(id => MARKET_GUIDE.profiles[id]).filter(Boolean);
      const candidates = finals.length ? [...new Set([...finals, ...variants])] : [];
      const branch = section.querySelector('[data-branch]');
      const select = branch.querySelector('select');
      const details = section.querySelector('[data-build]');
      const empty = section.querySelector('[data-no-build]');
      const fill = section.querySelector('[data-fill-natures]');
      let profile = candidates[0];
      details.hidden = !profile;
      empty.hidden = Boolean(profile);
      branch.hidden = candidates.length < 2;
      select.replaceChildren(...candidates.map(candidate => new Option(candidate.name, candidate.id)));
      details.querySelector('details').open = false;
      if (!profile) {
        section.querySelector('[data-build-reference]').textContent = '';
        return;
      }

      const modeSelect = section.querySelector('[data-mode]');
      modeSelect.value = readMode();

      function renderProfile() {
        const build = profile[modeSelect.value] ?? profile.pve;
        const [recommended, ...alternatives] = build.natures ?? [];
        const labels = [ROLES[build.role] ?? build.role];
        if (String(profile.id) !== String(dex)) labels.push(`Referência ${profile.name}`);
        if (build.tier) labels.push(`Tier ${build.tier} · nota ${scoreFormat.format(build.score)}`);
        section.querySelector('[data-build-reference]').textContent = `· ${labels.join(' · ')}`;
        section.querySelector('[data-best-nature]').textContent = recommended ? natureWithEffect(recommended) : '—';
        section.querySelector('[data-alt-natures]').textContent = alternatives.length
          ? ` · Alternativas ${alternatives.map(natureWithEffect).join(', ')}` : '';
        section.querySelector('[data-build-priority]').textContent = priorityText(build) || '—';
        const huntLine = section.querySelector('[data-build-hunt]');
        const huntText = huntTargetsText(build);
        huntLine.hidden = !huntText;
        huntLine.querySelector('strong').textContent = huntText;
        section.querySelector('[data-best-moves]').textContent = build.moves?.join(', ') || '—';
        const warn = section.querySelector('[data-build-warn]');
        warn.hidden = !build.warn?.length;
        warn.textContent = build.warn?.length ? '⚠ ' + build.warn.join(' ') : '';
        section.querySelector('[data-base-stats]').textContent = STATS.map(([stat, label]) =>
          `${label} ${profile.stats[stat] ?? '—'}`).join(' · ');
        section.querySelector('[data-build-note]').textContent = build.note ?? '';
        fill.disabled = !recommended;
        markRecommended(form, build);
      }

      select.onchange = () => {
        profile = candidates.find(candidate => String(candidate.id) === select.value) ?? candidates[0];
        renderProfile();
      };
      modeSelect.onchange = () => {
        saveMode(modeSelect.value);
        renderProfile();
        syncAll();
      };
      fill.onclick = () => {
        const build = profile[modeSelect.value] ?? profile.pve;
        setNatureCheckboxes(form, new Set(build.natures));
        const priority = new Set(build.priority);
        for (const [stat] of STATS) {
          form.elements.namedItem(stat).value = priority.has(stat) ? PRIORITY_IV : '';
        }
        syncForm(form);
        form.requestSubmit();
      };
      renderProfile();
    }

    // ==== src/tiers/dialog.js ====
    // Diálogo da tier list (PvE e Competitivo) aberto pelo botão "Tier list" do mercado.
    function createTierDialog(trigger) {
      const dialog = document.createElement('dialog');
      dialog.id = 'pafk-tier-dialog';
      dialog.setAttribute('aria-labelledby', 'pafk-tier-title');
      dialog.innerHTML = `
        <header class="pafk-tier-header">
          <h3 id="pafk-tier-title">Tier list de Pokémon</h3>
          <button type="button" data-close-tier>Fechar</button>
        </header>
        <div class="pafk-tier-content">
          <div class="pafk-mode-switch" role="group" aria-label="Tier list">
            ${Object.entries(MODES).map(([mode, { label }]) => `<button type="button" data-rank-mode="${mode}" aria-pressed="false">${label}</button>`).join('')}
          </div>
          <p>Cada forma final usa até 4 golpes entre os aprendidos por nível na linha evolutiva e as HMs vendidas na Loja de Celadon. TMs ficam de fora porque só saem, ao acaso, da TM Box. Lendários, míticos e Megas ficam numa categoria separada. <a href="https://pokeafk.io/pokepedia/" target="_blank" rel="noopener noreferrer">Dados da Poképédia</a></p>
          <details data-rank-help="pve">
            <summary>Como a nota da hunt é calculada</summary>
            <p>XP por hora nas hunts de verdade, em duas fases: leveling (Pokémon no Nv. 100 e 150, 30% da nota) e late game (Nv. 300 e Nv. 520, as primeiras hunts de Orre, 70%). Em cada nível o Pokémon caça nas hunts daquele nível recomendado, contra o selvagem principal de cada uma (vida, defesas, tipos e XP por abate). Simula 60 s como o AUTO, com 5 selvagens de pé ao mesmo tempo; golpe em área acerta quantos a área alcança (Earthquake pega os 5, Surf uns 3, com 75% do dano em cada), e o dano que passa da vida do selvagem se perde. Os abates param no ritmo em que os selvagens aparecem (bandos de 2 ou 3 a cada 3 s, até 3 mil por hora). Vale a melhor hunt de cada nível; "Caçar contra" mostra os tipos delas. A nota 100 é a espécie normal com mais XP por hora. O selo "Geral" é a média das notas de Hunt, Boss e Competitivo.</p>
          </details>
          <details data-rank-help="boss" hidden>
            <summary>Como a nota de boss é calculada</summary>
            <p>Dano por segundo contra um alvo só, com muita vida e sem vantagem de tipo (raid Gigantamax, Invasão Lendária): 120 s como o AUTO, sem área. Reforços como Swords Dance e Calm Mind contam muito, porque a luta é longa. A nota 100 é a espécie normal com mais dano por segundo.</p>
          </details>
          <details data-rank-help="pvp" hidden>
            <summary>Como a nota competitiva é calculada</summary>
            <p>Simula duelos de até 180 s contra um atacante físico e um especial de referência, com as regras do jogo e o AUTO da Ranqueada: reforços e reduções de atributo usados uma vez e repetidos quando acabam, sono, paralisia, queimadura, veneno, confusão, recargas de batalha e até 4 curas. No PvP os jogadores desviam: golpes que marcam o chão (projétil, feixe, investida, cone, círculo, área, salto) erram mais quanto maior o tempo de preparo (nada abaixo de 0,4 s, até 70% com aviso longo); corpo a corpo e golpes que seguem o alvo nunca erram por isso. Enquanto prepara um golpe, o Pokémon fica parado e não desvia dos ataques do oponente. Velocidade e reforços como Agility encurtam o intervalo entre golpes. Cobertura de tipos e resistências também contam. 80% da nota vem do duelo e 20% da referência competitiva da Gen 3 (tiers e sets da Smogon e do Pokémon Showdown). Essa referência é reduzida quando o set da Smogon depende de golpes que a espécie não aprende por nível.</p>
          </details>
          <div class="pafk-tier-controls">
            <label>Espécie<input type="search" placeholder="Buscar evolução final" data-rank-search autofocus></label>
            <label>Categoria<select data-rank-category>
              ${Object.entries(CATEGORIES).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}
            </select></label>
            <label>Tier<select data-rank-tier><option value="">Todos</option>
              ${TIERS.map(tier => `<option>${tier}</option>`).join('')}
            </select></label>
            <label>Perfil<select data-rank-role><option value="">Todos</option>
              ${Object.entries(ROLES).map(([role, label]) => `<option value="${role}">${label}</option>`).join('')}
            </select></label>
            <label>Ordenar por<select data-rank-sort>
              <option value="score">Maior nota</option><option value="name">Nome</option>
            </select></label>
          </div>
          <div class="pafk-tier-table" role="region" aria-label="Tabela da tier list" tabindex="0">
            <table>
              <thead><tr>
                <th scope="col">Espécie</th><th scope="col">Tier</th><th scope="col">Nota</th><th scope="col">Perfil</th>
                <th scope="col">IVs prioritários</th><th scope="col">Golpes recomendados</th><th scope="col" data-gen3-col>Gen 3</th>
              </tr></thead>
              <tbody></tbody>
            </table>
          </div>
          <p data-rank-empty hidden>Nenhum Pokémon encontrado.</p>
          <footer class="pafk-tier-pagination">
            <p role="status" data-rank-status></p>
            <div>
              <button type="button" data-rank-prev>Anterior</button>
              <button type="button" data-rank-next>Próxima</button>
            </div>
          </footer>
        </div>`;

      const modeButtons = [...dialog.querySelectorAll('[data-rank-mode]')];
      let mode = readMode();
      const search = dialog.querySelector('[data-rank-search]');
      const category = dialog.querySelector('[data-rank-category]');
      const tier = dialog.querySelector('[data-rank-tier]');
      const role = dialog.querySelector('[data-rank-role]');
      const sort = dialog.querySelector('[data-rank-sort]');
      const table = dialog.querySelector('.pafk-tier-table');
      const body = table.querySelector('tbody');
      const empty = dialog.querySelector('[data-rank-empty]');
      const status = dialog.querySelector('[data-rank-status]');
      const previous = dialog.querySelector('[data-rank-prev]');
      const next = dialog.querySelector('[data-rank-next]');
      let page = 0;

      function searchKey(text) {
        return text.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
      }

      function renderPage() {
        const query = searchKey(search.value);
        for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.rankMode === mode));
        for (const help of dialog.querySelectorAll('[data-rank-help]')) help.hidden = help.dataset.rankHelp !== mode;
        dialog.querySelector('[data-gen3-col]').hidden = mode !== 'pvp';
        const filtered = rankedProfiles.filter(profile => (category.value === 'all' || profile.category === category.value)
          && (!tier.value || profile[mode].tier === tier.value)
          && (!role.value || profile[mode].role === role.value)
          && (!query || searchKey(profile.name).includes(query)));
        filtered.sort(sort.value === 'name'
          ? (left, right) => left.name.localeCompare(right.name, 'pt-BR')
          : (left, right) => right[mode].score - left[mode].score || left.name.localeCompare(right.name, 'pt-BR'));

        const pageCount = Math.ceil(filtered.length / RANK_PAGE_SIZE);
        const offset = page * RANK_PAGE_SIZE;
        body.replaceChildren(...filtered.slice(offset, offset + RANK_PAGE_SIZE).map(profile => {
          const row = document.createElement('tr');
          const name = document.createElement('th');
          name.scope = 'row';
          name.textContent = profile.name;
          if (profile.category === 'special') {
            const tag = document.createElement('small');
            tag.className = 'pafk-category-tag';
            tag.textContent = profile.isMega ? 'Mega' : 'Lendário';
            name.append(' ', tag);
          }
          row.append(name);
          const build = profile[mode];
          const tierCell = row.insertCell();
          const tierBadge = document.createElement('span');
          tierBadge.className = TIER_BADGE;
          tierBadge.append(tierSegment(mode, build.tier, false));
          tierCell.append(tierBadge);
          const values = [scoreFormat.format(build.score), ROLES[build.role] ?? build.role,
            priorityText(build) || '—', build.moves.join(', ') || '—'];
          for (const value of values) row.insertCell().textContent = value;
          row.cells[2].title = build.note ?? '';
          if (mode === 'pvp') {
            const smogon = build.smogon;
            const cell = row.insertCell();
            cell.textContent = smogon
              ? `${smogon.tier ?? '—'}${smogon.slots ? ` · ${smogon.covered}/${smogon.slots}` : ''}` : '—';
            cell.title = build.note ?? '';
          }
          return row;
        }));
        table.hidden = !filtered.length;
        empty.hidden = Boolean(filtered.length);
        status.textContent = filtered.length ? `Página ${page + 1} de ${pageCount} · ${filtered.length} Pokémon` : '';
        previous.disabled = page === 0;
        next.disabled = page + 1 >= pageCount;
      }

      function resetPage() {
        page = 0;
        renderPage();
      }

      for (const button of modeButtons) {
        button.addEventListener('click', () => {
          mode = button.dataset.rankMode;
          saveMode(mode);
          resetPage();
        });
      }
      search.addEventListener('input', resetPage);
      for (const control of [category, tier, role, sort]) control.addEventListener('change', resetPage);
      previous.addEventListener('click', () => {
        page--;
        renderPage();
      });
      next.addEventListener('click', () => {
        page++;
        renderPage();
      });
      dialog.querySelector('[data-close-tier]').addEventListener('click', () => dialog.close());
      dialog.addEventListener('keydown', event => {
        event.stopPropagation();
        if (event.key === 'Escape') {
          event.preventDefault();
          dialog.close();
        }
      });
      dialog.addEventListener('close', () => {
        if (trigger.isConnected) trigger.focus();
      });
      document.body.append(dialog);
      renderPage();
      return dialog;
    }

    // ==== src/market/panel.js ====
    // Painel de filtros do mercado: HTML, eventos e carga dos filtros salvos.
    function createPanel(update) {
      const panel = document.createElement('section');
      panel.id = 'pafk-market-filters';
      panel.setAttribute('aria-labelledby', 'pafk-filter-title');
      panel.innerHTML = `
        <div class="pafk-filter-header">
          <div class="pafk-filter-heading">
            <h3 id="pafk-filter-title"></h3>
            <span data-market-filter-count hidden></span>
          </div>
          <button type="button" data-market-toggle aria-expanded="false" aria-controls="pafk-market-filter-body">Mostrar filtros</button>
          <button type="button" data-open-tier aria-haspopup="dialog" hidden>Tier list</button>
        </div>
        <div id="pafk-market-filter-body" hidden>
        <form novalidate>
          <details class="pafk-offer-filters">
          <summary>Natureza e IV mínimo</summary>
          <div class="pafk-form-grid">
            <fieldset class="pafk-iv-box">
              <legend>IV mínimo <span>(0–31)</span></legend>
              <div class="pafk-ivs">${STATS.map(([stat, label]) => `
                <div class="pafk-iv" data-iv="${stat}">
                  <label for="pafk-iv-${stat}">${label}</label>
                  <input id="pafk-iv-${stat}" type="number" name="${stat}" min="0" max="31" step="1"
                    inputmode="numeric" placeholder="—" autocomplete="off" aria-label="IV mínimo de ${label}">
                  <input type="range" data-iv-range="${stat}" min="0" max="31" step="1" value="0"
                    aria-label="IV mínimo de ${label} (controle deslizante)">
                </div>`).join('')}
              </div>
            </fieldset>
            <fieldset class="pafk-nat-box">
              <legend>Naturezas <span data-count></span></legend>
              <div class="pafk-nat-chart">
                <span class="pafk-nat-corner" aria-hidden="true">sobe ↓<br>cai →</span>
                ${NATURE_STATS.map(stat => `<button type="button" class="pafk-nat-head" data-nat-col="${stat}"
                  aria-pressed="false" aria-label="Marcar naturezas que reduzem ${STAT_LABELS.get(stat)}">−${STAT_LABELS.get(stat)}</button>`).join('')}
                ${NATURE_CHART.map((row, up) => `
                  <button type="button" class="pafk-nat-head" data-nat-row="${NATURE_STATS[up]}" aria-pressed="false"
                    aria-label="Marcar naturezas que aumentam ${STAT_LABELS.get(NATURE_STATS[up])}">+${STAT_LABELS.get(NATURE_STATS[up])}</button>
                  ${row.map((nature, down) => `
                    <label class="pafk-nat${up === down ? ' is-neutral' : ''}" data-up="${NATURE_STATS[up]}" data-down="${NATURE_STATS[down]}">
                      <input type="checkbox" name="nature" value="${nature}" aria-label="${nature}: ${natureEffect(nature)}">
                      <span>${nature}</span><small aria-hidden="true">${natureEffect(nature)}</small>
                    </label>`).join('')}`).join('')}
              </div>
            </fieldset>
          </div>
          <div class="pafk-actions">
            <p class="pafk-form-hint">IV vazio ou 0 aceita qualquer valor.<span class="pafk-head-hint"> Use os cabeçalhos para marcar uma linha ou coluna.</span></p>
            <button type="button" data-clear>Limpar natureza e IVs</button>
          </div>
          </details>
        </form>
        <details class="pafk-recommendation" data-recommendation hidden>
          <summary>
            Recomendação
            <span data-build-reference></span>
          </summary>
          <div class="pafk-recommendation-controls">
            <label>Lista <select data-mode>
              ${Object.entries(MODES).map(([mode, { label }]) => `<option value="${mode}">${label}</option>`).join('')}
            </select></label>
            <label data-branch hidden>Forma de referência <select></select></label>
          </div>
          <div data-build hidden>
            <div class="pafk-build-overview">
              <p>Natureza <strong data-best-nature></strong><span data-alt-natures></span></p>
              <p>IVs prioritários <strong data-build-priority></strong></p>
              <p>Golpes <strong data-best-moves></strong></p>
              <p data-build-hunt hidden>Caçar contra <strong></strong></p>
            </div>
            <p data-build-warn hidden></p>
            <details>
              <summary>Atributos base e detalhes da nota</summary>
              <p><strong>Stats base</strong> <span data-base-stats></span></p>
              <p data-build-note></p>
            </details>
            <div class="pafk-actions">
              <p class="pafk-form-hint">Usa as naturezas recomendadas e IV ${PRIORITY_IV}+ nos atributos prioritários.</p>
              <button type="button" data-fill-natures>Aplicar natureza e IVs</button>
            </div>
          </div>
          <p data-no-build hidden>Sem dados de stats e golpes naturais para esta espécie.</p>
        </details>
        </div>
        <div class="pafk-search-results" data-market-results hidden>
          <p role="status" data-status></p>
        </div>`;

      const body = panel.querySelector('#pafk-market-filter-body');
      const toggle = panel.querySelector('[data-market-toggle]');
      toggle.addEventListener('click', () => {
        body.hidden = !body.hidden;
        toggle.setAttribute('aria-expanded', String(!body.hidden));
        toggle.textContent = body.hidden ? 'Mostrar filtros' : 'Minimizar filtros';
      });
      const form = panel.querySelector('form');
      const apply = () => {
        update(readForm(form));
      };
      form.addEventListener('submit', event => {
        event.preventDefault();
        for (const [stat] of STATS) {
          const input = form.elements.namedItem(stat);
          input.value = cleanIV(input.value);
        }
        syncForm(form);
        apply();
      });
      form.addEventListener('input', event => {
        const target = event.target;
        if (target.dataset.ivRange) {
          const input = form.elements.namedItem(target.dataset.ivRange);
          input.value = target.value === '0' ? '' : target.value;
          syncIVRow(form, target.dataset.ivRange);
          apply();
        } else if (target.type === 'number') {
          syncIVRow(form, target.name);
          apply();
        }
      });
      form.addEventListener('change', event => {
        const target = event.target;
        if (target.name === 'nature') {
          updateNatureCount(form);
          apply();
        } else if (target.type === 'number') {
          target.value = cleanIV(target.value);
          syncIVRow(form, target.name);
          apply();
        }
      });
      form.addEventListener('click', event => {
        const head = event.target.closest('.pafk-nat-head');
        if (!head) return;
        const boxes = natureGroup(form, head);
        const check = !boxes.every(box => box.checked);
        for (const box of boxes) box.checked = check;
        updateNatureCount(form);
        apply();
      });
      panel.querySelector('[data-clear]').addEventListener('click', () => {
        form.reset();
        syncForm(form);
        update(emptyFilters());
      });
      const tierTrigger = panel.querySelector('[data-open-tier]');
      tierTrigger.hidden = !rankedProfiles.length;
      tierTrigger.addEventListener('click', () => {
        tierDialog ??= createTierDialog(tierTrigger);
        tierDialog.showModal();
      });
      return panel;
    }

    function loadForm(form, { natures, minimums }) {
      setNatureCheckboxes(form, natures);
      for (const [stat] of STATS) {
        form.elements.namedItem(stat).value = cleanIV(minimums.get(stat) ?? '');
      }
      syncForm(form);
    }

    // ==== src/tiers/styles.js ====
    // CSS dos selos de tier, do painel do mercado, da tier list e da ficha.
    function installStyles() {
      const style = document.createElement('style');
      style.textContent = `
        [data-pafk-filtered] { display: none !important; }
        /* O jogo redesenha as janelas e devolve o scroll antes de o conteúdo do script voltar; com a
           ancoragem do navegador, pô-lo de volta acima do ponto visível empurrava a tela (observer.js). */
        :is(.modal, .mk) :is([data-scroll-key], .body) { overflow-anchor: none; }
        #pafk-market-filters {
          box-sizing: border-box;
          margin: 0 0 8px;
          border: 1px solid #bed0ec;
          border-radius: 10px;
          background: #fff;
          color: #152964;
          font: inherit;
          font-size: 13px;
          min-width: 0;
        }
        #pafk-market-filters summary {
          padding: 10px 0;
          cursor: pointer;
          font-weight: 700;
        }
        #pafk-market-filters h3 {
          margin: 0;
          font: inherit;
          font-weight: 800;
        }
        #pafk-market-filters .pafk-filter-header {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 4px 6px;
          padding: 4px 8px 4px 12px;
        }
        #pafk-market-filters .pafk-filter-heading {
          display: flex;
          flex: 1 1 auto;
          flex-wrap: wrap;
          align-items: center;
          gap: 2px 8px;
        }
        #pafk-market-filters [data-market-filter-count] {
          padding: 2px 6px;
          border-radius: 6px;
          background: #e8f0fd;
          color: #174984;
          font-size: 12px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }
        #pafk-market-filter-body {
          border-top: 1px solid #d8e4f5;
          padding: 4px 12px;
        }
        :is(#pafk-market-filters, #pafk-tier-dialog) [hidden] { display: none !important; }
        #pafk-market-filters [data-count] {
          margin-inline-start: 5px;
          color: #2459aa;
          font-variant-numeric: tabular-nums;
        }
        #pafk-market-filters form { margin: 0; }
        #pafk-market-filters :is(.pafk-offer-filters, [data-market-pot-rules], .pafk-recommendation) > summary {
          min-height: 40px;
          box-sizing: border-box;
        }
        #pafk-market-filters [data-market-rule-summary] {
          color: #465982;
          font-weight: 500;
          font-variant-numeric: tabular-nums;
        }
        #pafk-market-filters fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
        #pafk-market-filters legend { font-weight: 700; margin-block-end: 4px; }
        #pafk-market-filters legend span { font-weight: 400; }
        #pafk-market-filters .pafk-sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        #pafk-market-filters { container: pafk-filters / inline-size; }
        #pafk-market-filters .pafk-form-grid { display: grid; gap: 10px 16px; align-items: start; }
        @container pafk-filters (min-width: 760px) {
          #pafk-market-filters .pafk-form-grid { grid-template-columns: minmax(250px, 1fr) minmax(0, 2.3fr); }
        }
        /* IV rows: label | typed value | slider. */
        #pafk-market-filters .pafk-ivs {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
          gap: 2px 12px;
        }
        #pafk-market-filters .pafk-iv {
          display: grid;
          grid-template-columns: 74px 46px minmax(0, 1fr);
          align-items: center;
          gap: 6px;
          min-height: 40px;
        }
        #pafk-market-filters .pafk-iv label { color: #465982; white-space: nowrap; }
        #pafk-market-filters .pafk-iv[data-rec] label::after { content: " ★"; color: #c46a00; }
        #pafk-market-filters .pafk-iv.is-set label { color: #152964; font-weight: 700; }
        #pafk-market-filters .pafk-iv input[type="number"] {
          min-height: 36px;
          padding: 2px 4px;
          text-align: center;
          font-weight: 700;
          appearance: textfield;
          -moz-appearance: textfield;
        }
        #pafk-market-filters .pafk-iv input[type="number"]::-webkit-inner-spin-button,
        #pafk-market-filters .pafk-iv input[type="number"]::-webkit-outer-spin-button { appearance: none; margin: 0; }
        #pafk-market-filters .pafk-iv.is-set input[type="number"] { border-color: #1958b8; background: #eef4ff; }
        #pafk-market-filters .pafk-iv input[type="range"] {
          width: 100%;
          min-width: 0;
          height: 28px;
          margin: 0;
          accent-color: #1958b8;
          cursor: pointer;
        }
        /* Nature chart: rows raise a stat, columns lower one, the diagonal is neutral. */
        #pafk-market-filters .pafk-nat-chart {
          display: grid;
          grid-template-columns: auto repeat(5, minmax(0, 1fr));
          gap: 4px;
        }
        #pafk-market-filters .pafk-nat-corner {
          align-self: center;
          color: #5b6b8c;
          font-size: 11px;
          line-height: 1.25;
        }
        #pafk-market-filters .pafk-nat-chart button.pafk-nat-head {
          min-height: 28px;
          padding: 2px 8px;
          border-color: #d8e4f5;
          border-radius: 6px;
          background: #f3f7fe;
          color: #2a3f73;
          font-size: 12px;
          white-space: nowrap;
        }
        #pafk-market-filters .pafk-nat-chart button.pafk-nat-head:hover { border-color: #8fb0e0; }
        #pafk-market-filters .pafk-nat-chart button.pafk-nat-head[aria-pressed="true"] { border-color: #1958b8; background: #dbe7fb; color: #12408a; }
        #pafk-market-filters .pafk-nat {
          position: relative;
          display: flex;
          box-sizing: border-box;
          flex-direction: column;
          justify-content: center;
          min-width: 0;
          min-height: 40px;
          padding: 3px 8px;
          border: 1px solid #d3e0f3;
          border-radius: 6px;
          background: #fff;
          line-height: 1.2;
          cursor: pointer;
          user-select: none;
        }
        #pafk-market-filters .pafk-nat:hover { border-color: #8fb0e0; background: #f6f9ff; }
        #pafk-market-filters .pafk-nat input {
          position: absolute;
          width: 1px;
          height: 1px;
          margin: 0;
          opacity: 0;
          pointer-events: none;
        }
        #pafk-market-filters .pafk-nat span { font-weight: 700; overflow: hidden; text-overflow: ellipsis; }
        #pafk-market-filters .pafk-nat small { color: #5b6b8c; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        #pafk-market-filters .pafk-nat.is-neutral { border-style: dashed; background: #f8f9fc; }
        #pafk-market-filters .pafk-nat.is-neutral span { color: #5b6b8c; font-weight: 600; }
        #pafk-market-filters .pafk-nat:has(:checked) { border-color: #1958b8; background: #1958b8; }
        #pafk-market-filters .pafk-nat:has(:checked) :is(span, small) { color: #fff; }
        #pafk-market-filters .pafk-nat:has(:checked) small { opacity: .85; }
        #pafk-market-filters .pafk-nat:has(:focus-visible) { outline: 2px solid #1958b8; outline-offset: 2px; }
        #pafk-market-filters .pafk-nat[data-rec]::after {
          content: "★";
          position: absolute;
          top: 2px;
          right: 5px;
          color: #c46a00;
          font-size: 11px;
        }
        #pafk-market-filters .pafk-nat[data-rec]:has(:checked)::after { color: #ffd36b; }
        @container pafk-filters (max-width: 519px) {
          #pafk-market-filters .pafk-nat-chart { grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); }
          #pafk-market-filters :is(.pafk-nat-head, .pafk-nat-corner, .pafk-head-hint) { display: none; }
          #pafk-market-filters .pafk-iv { grid-template-columns: 70px 48px minmax(0, 1fr); }
        }
        #pafk-market-filters input[type="number"],
        :is(#pafk-market-filters, #pafk-tier-dialog) :is(button, select, input[type="search"]) {
          box-sizing: border-box;
          min-height: 40px;
          border: 1px solid #bed0ec;
          border-radius: 6px;
          padding: 4px 8px;
          font: inherit;
          color: inherit;
          background: #fff;
        }
        #pafk-market-filters input[type="number"] { width: 100%; font-variant-numeric: tabular-nums; }
        :is(#pafk-market-filters, #pafk-tier-dialog) button { cursor: pointer; font-weight: 700; padding-inline: 12px; }
        #pafk-market-filters button[data-market-toggle] {
          border-color: #8fb0e0;
          background: #eef4ff;
          color: #174984;
          font-weight: 700;
        }
        #pafk-market-filters button[data-market-toggle]:hover { background: #e0ebfc; }
        :is(#pafk-market-filters, #pafk-tier-dialog) button:disabled { cursor: default; opacity: .55; }
        :is(#pafk-market-filters, #pafk-tier-dialog) :focus-visible { outline: 2px solid #1958b8; outline-offset: 2px; }
        #pafk-market-filters .pafk-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 6px 16px;
          padding-top: 6px;
        }
        #pafk-market-filters .pafk-actions .pafk-form-hint { padding: 0; color: #5b6b8c; font-size: 12px; flex: 1 1 260px; }
        #pafk-market-filters p { margin: 0; padding: 0 12px 10px; }
        #pafk-market-filters .pafk-market-search { padding: 0; }
        #pafk-market-filters :is(.pafk-market-search-controls, .pafk-market-chips, .pafk-market-rule-controls, .pafk-search-results) {
          display: flex;
          flex-wrap: wrap;
          gap: 6px 12px;
        }
        #pafk-market-filters .pafk-market-search-controls { align-items: flex-start; }
        #pafk-market-filters .pafk-market-search label:not(.pafk-sr-only) {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-height: 40px;
          font-weight: 700;
        }
        #pafk-market-filters .pafk-market-search input[type="checkbox"] { accent-color: #1958b8; }
        #pafk-market-filters [data-market-picker] { max-inline-size: 100%; }
        #pafk-market-filters [data-market-picker] summary {
          box-sizing: border-box;
          min-height: 40px;
          padding: 9px 10px;
          border: 1px solid #bed0ec;
          border-radius: 6px;
        }
        #pafk-market-filters [data-market-picker][open] { inline-size: min(100%, 340px); }
        #pafk-market-filters [data-market-picker][open] summary { background: #eef4ff; }
        #pafk-market-filters [data-market-picker] input {
          inline-size: 100%;
          margin-block: 6px 0;
        }
        #pafk-market-filters [data-market-picker-status] { padding: 4px 0; color: #465982; }
        #pafk-market-filters [data-market-picker-status]:empty { display: none; }
        #pafk-market-filters [data-market-species-options] { margin: 0; padding: 0; list-style: none; }
        #pafk-market-filters [data-market-species-options] li {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto auto;
          align-items: center;
          gap: 4px;
          padding: 3px 0;
          border-bottom: 1px solid #e4ebf5;
        }
        #pafk-market-filters .pafk-market-tiers {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 4px;
          font-weight: 700;
        }
        #pafk-market-filters .pafk-market-tiers span { margin-inline-end: 3px; }
        #pafk-market-filters .pafk-market-tiers button {
          justify-content: center;
          align-items: center;
          min-width: 40px;
          padding-inline: 5px;
        }
        #pafk-market-filters .pafk-market-tiers [aria-pressed="true"] {
          color: var(--pafk-tier-fg);
          background: var(--pafk-tier-bg);
          border-color: currentColor;
          box-shadow: inset 0 0 0 1px currentColor;
        }
        #pafk-market-filters .pafk-market-chips { margin-top: 8px; gap: 4px; }
        #pafk-market-filters :is([data-pick-species="include"][aria-pressed="true"], [data-remove-species="include"]) {
          color: #15633d;
          border-color: #9dcbb0;
          background: #eaf7ee;
        }
        #pafk-market-filters :is([data-pick-species="exclude"][aria-pressed="true"], [data-remove-species="exclude"]) {
          color: #992f32;
          border-color: #dfb2b4;
          background: #faf0f0;
        }
        #pafk-market-filters .pafk-search-results {
          align-items: center;
          padding: 0 12px 8px;
          font-variant-numeric: tabular-nums;
        }
        #pafk-market-filters .pafk-search-results p { flex: 1 1 220px; padding: 0; }
        #pafk-market-filters .pafk-search-results p:empty { display: none; }
        @media (pointer: coarse) {
          #pafk-market-filters .pafk-market-search :is(button, input[type="search"], select, summary),
          #pafk-market-filters .pafk-market-tiers button { min-width: 44px; }
        }
        #pafk-market-filters .pafk-recommendation {
          border-top: 1px solid #d8e4f5;
        }
        #pafk-market-filters .pafk-recommendation-controls {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 4px 12px;
          margin-bottom: 6px;
        }
        #pafk-market-filters [data-build-reference] { color: #465982; font-weight: 500; }
        #pafk-market-filters .pafk-build-overview { display: grid; column-gap: 12px; }
        @container pafk-filters (min-width: 640px) {
          #pafk-market-filters .pafk-build-overview { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
        }
        #pafk-market-filters .pafk-recommendation p { padding: 0 0 4px; text-wrap: pretty; }
        #pafk-market-filters .pafk-recommendation-controls label { display: inline-flex; flex-wrap: wrap; gap: 6px; align-items: center; }
        #pafk-tier-dialog {
          box-sizing: border-box;
          width: min(62rem, calc(100vw - 24px));
          max-width: none;
          max-height: min(86vh, 46rem);
          padding: 0;
          border: 1px solid #bed0ec;
          border-radius: 12px;
          background: #fff;
          color: #152964;
          box-shadow: 0 5px 24px #10275240;
          font: inherit;
          font-size: 13px;
          overflow: auto;
        }
        #pafk-tier-dialog::backdrop { background: #17294761; }
        #pafk-tier-dialog .pafk-tier-header {
          position: sticky;
          top: 0;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 8px 12px;
          border-bottom: 1px solid #bed0ec;
          background: #f6f9ff;
        }
        #pafk-tier-dialog .pafk-tier-header h3 { margin: 0; text-wrap: balance; }
        #pafk-tier-dialog .pafk-tier-content { padding: 12px; }
        #pafk-tier-dialog p { margin: 0; text-wrap: pretty; }
        #pafk-tier-dialog a { color: #1859b4; }
        #pafk-tier-dialog .pafk-tier-controls {
          display: grid;
          grid-template-columns: minmax(150px, 2fr) minmax(130px, 1.4fr) repeat(3, minmax(88px, 1fr));
          gap: 8px;
          margin: 12px 0;
        }
        #pafk-tier-dialog .pafk-tier-controls label { display: grid; gap: 4px; min-width: 0; font-weight: 700; }
        #pafk-tier-dialog .pafk-tier-controls :is(input, select) { width: 100%; min-width: 0; }
        #pafk-tier-dialog .pafk-tier-table { overflow-x: auto; border: 1px solid #d8e4f5; border-radius: 6px; }
        #pafk-tier-dialog table { width: 100%; min-width: 600px; border-collapse: collapse; font-variant-numeric: tabular-nums; }
        #pafk-tier-dialog :is(th, td) { padding: 8px; text-align: start; }
        #pafk-tier-dialog thead { background: #eef4ff; }
        #pafk-tier-dialog tbody tr + tr { border-top: 1px solid #e2eaf7; }
        #pafk-tier-dialog .pafk-category-tag {
          display: inline-block;
          padding: 1px 6px;
          border-radius: 999px;
          background: #ece6fb;
          color: #4d2d93;
          font-size: 11px;
          font-weight: 700;
          vertical-align: 1px;
        }
        .${TIER_BADGE} {
          display: inline-flex;
          align-items: stretch;
          gap: 3px;
          margin-inline-start: 8px;
          font-size: 12px;
          font-weight: 700;
          line-height: 1.4;
          vertical-align: 2px;
          white-space: nowrap;
        }
        .pafk-tier-seg {
          display: inline-flex;
          align-items: baseline;
          gap: 3px;
          padding: 0 6px;
          border: 1px solid var(--pafk-tier-edge);
          border-radius: 6px;
          background: var(--pafk-tier-bg);
          color: var(--pafk-tier-fg);
          --pafk-tier-bg: #e4ebf5; --pafk-tier-fg: #34425c; --pafk-tier-edge: #c7d3e5;
        }
        .pafk-tier-seg small { font-size: 10px; font-weight: 700; opacity: .85; }
        .pafk-tier-seg b { font-weight: 900; }
        .pafk-tier-seg[data-tier="S"] { --pafk-tier-bg: #ffd6d6; --pafk-tier-fg: #8f1010; --pafk-tier-edge: #f2a3a3; }
        .pafk-tier-seg[data-tier="A"] { --pafk-tier-bg: #ffe3c7; --pafk-tier-fg: #8a4300; --pafk-tier-edge: #f5bd85; }
        .pafk-tier-seg[data-tier="B"] { --pafk-tier-bg: #fff2bd; --pafk-tier-fg: #6b5300; --pafk-tier-edge: #e8d27a; }
        .pafk-tier-seg[data-tier="C"] { --pafk-tier-bg: #dcf5cf; --pafk-tier-fg: #2b6312; --pafk-tier-edge: #a9da90; }
        .pafk-tier-seg[data-tier="D"] { --pafk-tier-bg: #d9e9ff; --pafk-tier-fg: #1c4c8c; --pafk-tier-edge: #a6c6ef; }
        #pafk-tier-dialog .${TIER_BADGE} { margin: 0; }
        #pafk-tier-dialog .pafk-tier-seg { min-width: 1.6em; justify-content: center; }
        .mk-spec-name .${TIER_BADGE} { margin: 0; font-size: 15px; }
        .mk-spec-name .pafk-tier-seg { padding: 2px 8px; }
        #pafk-tier-dialog .pafk-mode-switch { display: inline-flex; margin-bottom: 10px; }
        #pafk-tier-dialog .pafk-mode-switch button { border-radius: 0; }
        #pafk-tier-dialog .pafk-mode-switch button:first-child { border-radius: 6px 0 0 6px; }
        #pafk-tier-dialog .pafk-mode-switch button:last-child { border-radius: 0 6px 6px 0; border-inline-start: 0; }
        #pafk-tier-dialog .pafk-mode-switch [aria-pressed="true"] { background: #1958b8; border-color: #1958b8; color: #fff; }
        #pafk-tier-dialog details { margin: 8px 0; }
        #pafk-tier-dialog details summary { cursor: pointer; font-weight: 700; }
        #pafk-tier-dialog details p { margin-top: 6px; }
        #pafk-market-filters .pafk-tier-sort { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 0 12px 10px; }
        #pafk-market-filters .pafk-tier-sort label { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; }
        #pafk-market-filters .pafk-tier-sort [role="status"] { color: #465982; font-variant-numeric: tabular-nums; }
        .mk-main[data-pafk-sorted] :is(.mk-sptable, .mk-grid, .mk-pager):not([data-pafk], [data-pafk] *) { display: none !important; }
        #pafk-tier-sorted .pafk-sort-group {
          grid-column: 1 / -1; display: flex; align-items: center; gap: 8px;
          margin: 10px 0 4px; padding: 6px 10px; border-radius: 8px;
          background: #eef4ff; color: #152964; font-weight: 800;
        }
        #pafk-tier-sorted .pafk-sort-group[hidden] { display: none; }
        #pafk-tier-sorted .pafk-sort-group .${TIER_BADGE} { margin: 0; font-size: 14px; }
        #pafk-tier-sorted .pafk-sort-group small { margin-inline-start: auto; color: #465982; font-weight: 600; }
        .pafk-map-line { display: inline-flex; flex-wrap: wrap; max-width: 100%; align-self: flex-start; align-items: stretch; gap: 3px; margin: 2px 0 0; font-size: 10px; font-weight: 700; line-height: 1.3; white-space: nowrap; }
        .pafk-map-line > .${TIER_BADGE} { flex-wrap: wrap; margin: 0; font-size: inherit; line-height: inherit; }
        .pafk-map-line .pafk-tier-seg { padding: 0 4px; }
        .pafk-map-line .pafk-tier-seg small { font-size: 9px; }
        /* Neutral label for the number of Ultra Balls. */
        .pafk-catch-seg { align-items: center; --pafk-tier-bg: #f2f5fa; --pafk-tier-fg: #22324f; --pafk-tier-edge: #c9d3e2; font-variant-numeric: tabular-nums; white-space: normal; }
        .pafk-catch-seg img { flex: none; width: 11px; height: 11px; image-rendering: pixelated; }
        .lab-tags .${TIER_BADGE} { margin-inline-start: 2px; align-self: center; }
        .lab-panel.pafk-sheet { grid-column: 1 / -1; --section-color: #1958b8; --section-bg: #eef4ff; }
        .pafk-sheet .pafk-sheet-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 8px 16px; }
        .pafk-hunt-link { display: inline-flex; align-items: center; min-height: 32px; padding: 4px 10px; border-radius: 8px; border: 1px solid #b9cdf0; background: #eef4ff; color: #1958b8 !important; font-weight: 800; text-decoration: none; white-space: nowrap; }
        .pafk-hunt-link:hover { background: #dfeaff; }
        .mc-who-id .pafk-hunt-link { box-sizing: border-box; min-height: 40px; max-width: 100%; margin-top: 4px; font-size: 12px; white-space: normal; }
        .mc-who-id .pafk-hunt-link:focus-visible { outline: 2px solid #1958b8; outline-offset: 2px; }
        .pafk-sheet .pafk-sheet-ref { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; color: #152964; }
        .pafk-sheet .pafk-sheet-ref select { min-height: 32px; border: 1px solid #bed0ec; border-radius: 6px; padding: 2px 8px; font: inherit; background: #fff; color: inherit; }
        .pafk-sheet .pafk-sheet-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; margin-top: 10px; }
        .pafk-sheet .pafk-sheet-refnote { margin: 8px 0 0; color: #465982; }
        .pafk-sheet .pafk-sheet-col { padding: 10px 12px; border: 1px solid #d8e4f5; border-radius: 10px; background: #f6f9ff; color: #152964; min-width: 0; }
        .pafk-sheet .pafk-sheet-title { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 8px; }
        .pafk-sheet .pafk-sheet-title .${TIER_BADGE} { margin: 0; }
        .pafk-sheet .pafk-sheet-title > span:last-child { color: #465982; font-variant-numeric: tabular-nums; }
        .pafk-sheet .pafk-sheet-moves { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 0 0 8px; padding: 0; list-style: none; }
        .pafk-sheet .pafk-sheet-moves li { padding: 6px 8px; border: 1px solid #c9d8ef; border-radius: 6px; background: #fff; font-weight: 700; overflow-wrap: anywhere; }
        .pafk-sheet .pafk-sheet-moves li.is-known { border-color: #8fcf9f; background: #ecf9ef; color: #1d6b34; }
        .pafk-sheet .pafk-sheet-moves li.is-known::before { content: '✓ '; }
        .pafk-sheet .pafk-sheet-col p { margin: 0 0 4px; text-wrap: pretty; }
        .pafk-sheet .pafk-sheet-col p > span { color: #465982; }
        .pafk-sheet .pafk-sheet-sum { color: #465982; font-variant-numeric: tabular-nums; }
        .pafk-sheet .pafk-sheet-warn, #pafk-market-filters [data-build-warn] { margin: 6px 0 0 !important; padding: 6px 8px; border-radius: 6px; background: #fff1dc; border: 1px solid #f0b866; color: #6b3d00; font-size: 12px; font-weight: 700; }
        .pafk-sheet .pafk-sheet-note { margin-top: 6px !important; font-size: 12px; color: #465982; }
        #pafk-tier-dialog .pafk-tier-pagination {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-top: 10px;
          font-variant-numeric: tabular-nums;
        }
        @media (max-width: 600px) {
          #pafk-tier-dialog .pafk-tier-controls { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          #pafk-tier-dialog .pafk-tier-controls label:first-child { grid-column: span 2; }
        }
      `;
      document.head.append(style);
    }

    // ==== src/market/state.js ====
    // Estado do painel do mercado e resultado dos filtros.
    function filterMarketRows(root, view, mode) {
      const grouped = view === 'grouped';
      const browsing = view !== 'species';
      const bySpecies = browsing && speciesFilterCount();
      const byOffer = !grouped && (offerFilterCount() || marketSearch.potential);
      const active = Boolean(bySpecies || byOffer);
      const rows = [...root.querySelectorAll(grouped ? SPECIES_ROWS : OFFER_ROW)];
      let matched = 0;
      let unknown = 0;
      for (const row of rows) {
        const result = matchMarketRow(row, mode, bySpecies, byOffer);
        row.toggleAttribute(FILTERED_ATTR, result === false || (marketSearch.potential && result === null));
        if (result === true) matched++;
        if (result === null) unknown++;
      }
      return { active, total: rows.length, matched, unknown };
    }

    function matchMarketRow(row, mode, bySpecies, byOffer) {
      if (!bySpecies && !byOffer) return true;
      const sprite = potentialSprite(row.querySelector('img.mk-front'));
      const dex = row.querySelector('[data-species]')?.dataset.species ?? sprite?.[1];
      if (bySpecies && !matchesMarketSpecies(dex, mode)) return false;
      if (!byOffer) return true;
      const offer = readOffer(row);
      const ivMatch = matchOffer(offer, filters);
      if (!marketSearch.potential || ivMatch === false) return ivMatch;
      const profile = potentialProfile(dex, sprite, mode);
      const tier = Number(row.querySelector('.mk-tier')?.textContent.trim().match(/^Tier\s+([1-5])$/i)?.[1]);
      const potential = assessPotential({ profile, ...offer, tier }, mode);
      if (potential && !potential.ok) return false;
      return potential ? ivMatch : null;
    }

    function offerFilterCount() {
      return filters.natures.size + filters.minimums.size;
    }

    function showMarketResults(main, view, nativeNature) {
      const grouped = view === 'grouped';
      const mode = readMode();
      const { active, total, matched, unknown } = filterMarketRows(main, view, mode);
      let message = '';
      if (active && (total || main.querySelector('.mk-empty p'))) {
        const place = view === 'species' ? 'nesta espécie' : 'nesta página';
        const kind = grouped ? 'espécies' : 'anúncios';
        message = matched ? `${matched} de ${total} ${kind} passam pelos filtros ${place}.`
          : `Nenhum resultado confirmado ${place}.`;
        if (unknown) message += ` Sem dados suficientes: ${unknown}.`;
      }
      if (filters.natures.size && NATURES.includes(nativeNature)) {
        message += ` O filtro do jogo está em ${nativeNature}. Use “Todas as naturezas” nele para combinar várias.`;
      }
      showMarketMessage(message);
    }

    let scope = null;
    let recommendationDex = null;
    let tierDialog = null;
    let filters = emptyFilters();
    let pending = false;
    let stylesInstalled = false;
    const panel = createPanel(next => {
      if (!scope || !panel.isConnected) return;
      filters = next;
      saveFilters(scope, filters);
      syncMarket();
    });
    const form = panel.querySelector('form');
    const title = panel.querySelector('h3');
    const marketFilterSummary = panel.querySelector('[data-market-filter-count]');

    function ensureStyles() {
      if (stylesInstalled) return;
      installStyles();
      stylesInstalled = true;
    }

    // ==== src/market/tier-sort.js ====
    // Helpers shared by the market modules. The tier sort that walked the market pages was removed
    // in 2.0.0: the game now blocks clicks sent by scripts and reports them (see AGENTS.md).
    const SPECIES_ROWS = '.mk-sptable .mk-itr.mk-spr, .mk-grid > article.mk-sp';

    const marketMain = () => document.querySelector('.mk > .mk-main');
    const currentPage = main => {
      const current = main.querySelector('.mk-pager .mk-pg[aria-current="page"]');
      return current ? Number(current.textContent) - 1 : 0;
    };

    function waitFor(test, timeout = 8000) {
      return new Promise(resolve => {
        const started = performance.now();
        const check = () => {
          if (test()) return resolve(true);
          if (performance.now() - started > timeout) return resolve(false);
          setTimeout(check, 120);
        };
        check();
      });
    }

    // ==== src/market/price-data.js ====
    // Comparação de preço a partir dos IVs e dos preços pedidos no mercado.
    const PRICE_HISTORY_KEY = 'pokeafk-market-filtros:price-history';
    const PRICE_HISTORY_AGE = 7 * 24 * 60 * 60 * 1000;
    const IV_MAX_TOTAL = 186;
    const PRICE_SAMPLE_SIZE = 5;
    const priceNumber = new Intl.NumberFormat('pt-BR');
    const priceDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

    function priceIVTotal(ivs) {
      const values = STATS.map(([stat]) => ivs?.[stat]);
      return values.every(validIV) ? values.reduce((sum, value) => sum + value, 0) : null;
    }

    function priceVariant(sprite) {
      return sprite?.getAttribute('src')?.match(/\/assets\/mon\/front\/((\d+)[\w-]*)\.png(?:[?#].*)?$/);
    }

    function readPriceTarget(main) {
      if (!main?.parentElement.matches('.mk[data-page="create"]')) return null;
      const preview = main.querySelector('.mk-ivs-pv')?.parentElement;
      const variant = priceVariant(preview?.querySelector('.mk-pv-mon img'));
      const name = preview?.querySelector('.mk-pv-name')?.textContent.trim();
      const ivs = readIVs(preview?.querySelector('.mk-ivs-pv'));
      const total = priceIVTotal(ivs);
      if (!variant || !name || total === null) return null;
      const level = readPriceLevel([...preview.querySelectorAll('.mk-fact b')].find(el =>
        /^Nv\./.test(el.textContent.trim())));
      const own = main.querySelector('[data-own-mon][aria-pressed="true"], [data-own-mon].on');
      const key = own?.dataset.ownMon ?? JSON.stringify([variant[1], name, ivs, level]);
      return { key, dex: Number(variant[2]), variant: variant[1], name, ivs, total, level };
    }

    function defaultPriceCriteria({ ivs, total }) {
      const perfect = STATS.filter(([stat]) => ivs[stat] === 31);
      const best = STATS.reduce((a, b) => ivs[b[0]] > ivs[a[0]] ? b : a);
      const priority = perfect.length ? perfect : [best];
      return {
        total: Math.max(0, total - 5),
        minimums: new Map(priority.map(([stat]) => [stat, Math.max(0, ivs[stat] - (perfect.length ? 0 : 2))])),
      };
    }

    function readPriceAmount(raw = '') {
      const amount = raw.trim().replace(/^₽\s*/, '');
      if (!/^(?:\d+|\d{1,3}(?:[.\s]\d{3})+)$/.test(amount)) return null;
      const value = Number(amount.replace(/\D/g, ''));
      return Number.isSafeInteger(value) && value > 0 ? value : null;
    }

    function readPriceLevel(node) {
      return Number(node?.textContent.trim().match(/^Nv\.\s*([\d.]+)$/)?.[1].replaceAll('.', '')) || 0;
    }

    function readPriceOffers(main) {
      const variants = new Map();
      const rows = main.querySelectorAll(OFFER_ROW);
      for (const row of rows) {
        const id = row.querySelector('[data-buy]')?.dataset.buy;
        const variant = priceVariant(row.querySelector('img.mk-front'))?.[1];
        if (!id || !variant) continue;
        const { ivs, nature } = readOffer(row);
        const total = priceIVTotal(ivs);
        const money = row.querySelector('.mk-coin-n');
        const gems = row.querySelector('.mk-gem-n');
        const price = readPriceAmount(money?.title || money?.textContent);
        if (total === null || price === null) continue;
        if (!variants.has(variant)) variants.set(variant, new Map());
        variants.get(variant).set(id, {
          ivs, total, nature, price,
          gems: readPriceAmount(gems?.title || gems?.textContent),
          level: readPriceLevel(row.querySelector('.mk-lv')),
        });
      }
      return {
        variants: new Map([...variants].map(([variant, offers]) => [variant, [...offers.values()]])),
        rowCount: rows.length,
      };
    }

    function nearestPriceOffers(offers, target, { total, minimums }) {
      const stats = [...minimums];
      const matches = offers.flatMap(offer => {
        if (offer.total < total || stats.some(([stat, min]) => offer.ivs[stat] < min)) return [];
        const statDistance = stats.reduce((sum, [stat]) => sum + Math.abs(offer.ivs[stat] - target.ivs[stat]), 0);
        return [{ offer, distance: Math.abs(offer.total - target.total) + 4 * statDistance }];
      });
      matches.sort((a, b) => a.distance - b.distance ||
        Math.abs(a.offer.level - target.level) - Math.abs(b.offer.level - target.level));
      return { count: matches.length, sample: matches.slice(0, PRICE_SAMPLE_SIZE).map(({ offer }) => offer) };
    }

    function summarizePrice(values) {
      if (!values.length) return null;
      const sorted = [...values].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return {
        estimate: sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2),
        min: sorted[0],
        max: sorted.at(-1),
      };
    }

    function readPriceHistory() {
      try {
        const saved = JSON.parse(localStorage.getItem(PRICE_HISTORY_KEY) ?? '[]');
        if (!Array.isArray(saved)) return [];
        return saved.filter(entry => typeof entry?.variant === 'string'
          && Date.now() - entry.at < PRICE_HISTORY_AGE && Array.isArray(entry.offers) && entry.offers.length);
      } catch {
        return [];
      }
    }

    function savePriceHistoryFallback(variant, snapshot) {
      if (!snapshot.offers.length) return;
      const previous = readPriceHistory().filter(entry => entry.variant !== variant);
      try {
        localStorage.setItem(PRICE_HISTORY_KEY, JSON.stringify([
          { variant, ...snapshot }, ...previous.slice(0, 11),
        ]));
      } catch {
        // O resultado da consulta continua disponível no formulário.
      }
    }

    // ==== src/market/price-book-data.js ====
    // Vendas públicas individuais e uma observação de preços pedidos por forma e dia.
    const PRICE_BOOK_DB = 'pokeafk-tools-prices';
    const PRICE_BOOK_DAY = 24 * 60 * 60 * 1000;
    const priceBookDay = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short' });
    let priceBookConnection;
    let priceBookImport;
    let priceBookRevision = 0;

    const priceBookText = value => value.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

    function openPriceBook() {
      if (priceBookConnection) return priceBookConnection;
      priceBookConnection = new Promise((resolve, reject) => {
        const request = indexedDB.open(PRICE_BOOK_DB, 1);
        request.onupgradeneeded = () => {
          for (const kind of ['sales', 'asks']) {
            const store = request.result.createObjectStore(kind, { keyPath: 'id' });
            store.createIndex('at', 'at');
            store.createIndex('variant', 'variant');
          }
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => {
            db.close();
            priceBookConnection = null;
          };
          resolve(db);
        };
      }).catch(error => {
        priceBookConnection = null;
        throw error;
      });
      return priceBookConnection;
    }

    async function writePriceBook(kind, records) {
      if (!records.length) return false;
      const db = await openPriceBook();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(kind, 'readwrite');
        const store = transaction.objectStore(kind);
        let changed = false;
        for (const record of records) {
          const request = store.get(record.id);
          request.onsuccess = () => {
            const previous = request.result;
            // Uma linha resumida do histórico não pode apagar os IVs de um detalhe já aberto.
            const newer = kind === 'asks' ? record.at > previous?.at : record.ivs && !previous?.ivs;
            if (previous && !newer) return;
            store.put(record);
            changed = true;
          };
        }
        transaction.oncomplete = () => {
          if (changed) priceBookRevision++;
          resolve(changed);
        };
        transaction.onabort = () => reject(transaction.error);
      });
    }

    function priceBookAsks(variant, at, offers) {
      return { id: [variant, priceBookDay.format(at)], variant, at, offers };
    }

    async function readPriceBook(kind, since, variant) {
      priceBookImport ??= writePriceBook('asks', readPriceHistory().filter(entry => !entry.scoped)
        .map(entry => priceBookAsks(entry.variant, entry.at, entry.offers)));
      await priceBookImport.catch(() => { priceBookImport = null; });
      const db = await openPriceBook();
      return new Promise((resolve, reject) => {
        const store = db.transaction(kind).objectStore(kind);
        const request = variant
          ? store.index('variant').getAll(variant)
          : store.index('at').getAll(IDBKeyRange.lowerBound(since));
        request.onsuccess = () => resolve(request.result.filter(row => row.at >= since));
        request.onerror = () => reject(request.error);
      });
    }

    function readPriceSale(row) {
      const target = row.querySelector('.mk-history-target');
      const variant = priceVariant(target?.querySelector('img'))?.[1];
      const iv = [...(target?.querySelectorAll('small span') ?? [])]
        .map(el => el.textContent.trim().match(/^IV\s+(\d+)\/186$/)).find(Boolean);
      const total = Number(iv?.[1]);
      const id = row.dataset.histDetail;
      const at = Date.parse(row.querySelector('time')?.dateTime);
      const value = row.querySelector('.mk-history-value .mk-coin-n, .mk-history-value .mk-gem-n');
      const amount = readPriceAmount(value?.title || value?.textContent);
      if (!id || !variant || !Number.isFinite(at) || !amount || !Number.isInteger(total) || total > IV_MAX_TOTAL) return null;
      const level = [...target.querySelectorAll('small span')].map(readPriceLevel).find(Boolean) ?? 0;
      const detail = row.nextElementSibling;
      const ivs = detail?.matches('.mk-history-detail') ? readIVs(detail.querySelector('.mk-ivs')) : null;
      const currency = value.matches('.mk-coin-n') ? 'money' : 'gems';
      return { id, variant, at, amount, currency, total, level, ...(priceIVTotal(ivs) === total ? { ivs } : {}) };
    }

    function priceBookIdentity(variant) {
      const dex = Number(variant.match(/^\d+/)?.[0]);
      const shiny = variant.endsWith('s');
      const form = shiny ? variant.slice(0, -1) : variant;
      const species = MARKET_GUIDE.species[dex]?.name ?? `Pokémon #${dex}`;
      const name = MARKET_GUIDE.profiles[form]?.name ?? (form.includes('-')
        ? `${species} (${form.split('-').slice(1).join(' ')})` : species);
      return { dex, name, form: shiny ? 'Shiny' : form.includes('-') ? 'Forma especial' : 'Normal' };
    }

    function priceBookSnapshotSample(snapshot, { min, max, currency }) {
      return snapshot.offers.flatMap(offer => {
        const amount = currency === 'gems' ? offer.gems : offer.price;
        return amount && offer.total >= min && offer.total <= max ? [amount] : [];
      });
    }

    function priceBookGroups(records, kind, filters) {
      const groups = new Map();
      for (const record of records) {
        if (!groups.has(record.variant)) groups.set(record.variant, []);
        groups.get(record.variant).push(record);
      }
      return [...groups].flatMap(([variant, group]) => {
        group.sort((a, b) => b.at - a.at);
        const sales = kind === 'sales';
        const observations = sales
          ? group.filter(({ total, currency }) => total >= filters.min && total <= filters.max && currency === filters.currency)
          : group;
        let latest = observations[0];
        let sample = [];
        if (sales) sample = observations.map(sale => sale.amount);
        else {
          for (const observation of observations) {
            sample = priceBookSnapshotSample(observation, filters);
            if (!sample.length) continue;
            latest = observation;
            break;
          }
        }
        if (!sample.length) return [];
        return [{
          variant, ...priceBookIdentity(variant), at: latest.at, count: sample.length,
          summary: summarizePrice(sample), observations,
        }];
      });
    }

    // ==== src/market/price-panel.js ====
    // Painel do comparador. O mesmo nó é recolocado quando o jogo redesenha o anúncio.
    const pricePanel = document.createElement('section');
    pricePanel.className = 'pafk-price';
    pricePanel.dataset.pafk = '';
    pricePanel.setAttribute('aria-labelledby', 'pafk-price-title');
    pricePanel.innerHTML = `
      <h4 id="pafk-price-title">Comparar preços</h4>
      <p data-price-target></p>
      <details data-price-filters>
        <summary>Filtros de IV</summary>
        <label class="pafk-price-total">IV total mínimo <input type="number" min="0" max="186" step="1" data-price-total></label>
        <fieldset>
          <legend>IV mínimo por atributo</legend>
          <div class="pafk-price-stats">
            ${STATS.map(([stat, label, short]) => `
              <div>
                <label title="${label}"><input type="checkbox" data-price-stat="${stat}"> ${short}</label>
                <input type="number" min="0" max="31" step="1" aria-label="IV mínimo de ${label}" data-price-min="${stat}">
              </div>`).join('')}
          </div>
        </fieldset>
        <button type="button" class="pafk-price-link" data-price-reset>Restaurar filtros sugeridos</button>
      </details>
      <p class="pafk-price-muted" data-price-criteria></p>
      <p class="pafk-price-muted" data-price-status role="status"></p>
      <button type="button" class="pafk-price-link" data-price-old hidden>Ver consulta anterior</button>
      <div class="pafk-price-result" data-price-result hidden>
        <div class="pafk-price-estimate">
          <span>Preço aproximado</span>
          <strong data-price-estimate></strong>
          <small data-price-range></small>
          <small data-price-gap hidden></small>
          <small data-price-gems hidden></small>
        </div>
        <details data-price-comparables>
          <summary></summary>
          <ul></ul>
        </details>
      </div>
      <div class="pafk-price-estimate" data-price-sales hidden>
        <span>Vendas na base por IV total</span>
        <b></b><small></small>
      </div>`;

    const priceTotalInput = pricePanel.querySelector('[data-price-total]');
    const priceStatFields = new Map(STATS.map(([stat, , label]) => [stat, {
      label,
      check: pricePanel.querySelector(`[data-price-stat="${stat}"]`),
      input: pricePanel.querySelector(`[data-price-min="${stat}"]`),
    }]));
    const priceResult = pricePanel.querySelector('[data-price-result]');
    const priceComparables = pricePanel.querySelector('[data-price-comparables]');
    const priceOld = pricePanel.querySelector('[data-price-old]');
    const priceStatus = pricePanel.querySelector('[data-price-status]');
    const priceSales = pricePanel.querySelector('[data-price-sales]');

    function setPriceCriteria(target) {
      const { total, minimums } = defaultPriceCriteria(target);
      priceTotalInput.value = total;
      for (const [stat, { check, input }] of priceStatFields) {
        check.checked = minimums.has(stat);
        input.value = minimums.get(stat) ?? target.ivs[stat];
      }
    }

    function priceInputNumber(input) {
      return Math.min(Number(input.max), Math.max(0, Math.round(input.valueAsNumber || 0)));
    }

    function getPriceCriteria() {
      return {
        total: priceInputNumber(priceTotalInput),
        minimums: new Map([...priceStatFields].flatMap(([stat, { check, input }]) =>
          check.checked && input.value !== '' ? [[stat, priceInputNumber(input)]] : [])),
      };
    }

    const formatPriceMoney = amount => `₽${priceNumber.format(amount)}`;

    function formatPriceComparable(offer, criteria) {
      const row = document.createElement('li');
      const strong = document.createElement('b');
      strong.textContent = formatPriceMoney(offer.price);
      const iv = document.createElement('span');
      iv.textContent = [
        `IV ${offer.total}/${IV_MAX_TOTAL}`,
        ...[...criteria.minimums].map(([stat]) => `${priceStatFields.get(stat).label} ${offer.ivs[stat]}`),
      ].join(' · ');
      const detail = document.createElement('small');
      detail.textContent = [
        offer.level && `Nv. ${offer.level}`,
        offer.nature,
        offer.gems && `${priceNumber.format(offer.gems)} diam.`,
      ].filter(Boolean).join(' · ');
      row.append(strong, iv, detail);
      return row;
    }

    function showPriceComparison(state) {
      const { target, snapshot, previous, error } = state;
      const criteria = getPriceCriteria();
      for (const { check, input } of priceStatFields.values()) input.disabled = !check.checked;
      const { count, sample } = nearestPriceOffers(snapshot?.offers ?? [], target, criteria);
      const money = summarizePrice(sample.map(offer => offer.price));
      const gems = summarizePrice(sample.map(offer => offer.gems).filter(Boolean));
      state.money = money?.estimate;
      state.gems = gems?.estimate;
      const filters = [`IV total ≥ ${criteria.total}`, ...[...criteria.minimums].map(([stat, min]) =>
        `${priceStatFields.get(stat).label} ≥ ${min}`)];
      pricePanel.querySelector('[data-price-criteria]').textContent = filters.join(' · ');
      priceOld.hidden = !previous || previous === snapshot || count > 0 ||
        !nearestPriceOffers(previous.offers, target, criteria).count;
      priceResult.hidden = !money;
      const messages = [error];
      if (snapshot) {
        messages.push(snapshot.historical
          ? `Histórico local de ${priceDate.format(snapshot.at)}.`
          : `Consulta de ${priceDate.format(snapshot.at)}.`);
        if (snapshot.scoped) messages.push('Limpe os filtros do mercado para ampliar a busca.');
        if (!snapshot.offers.length) messages.push('Nenhum anúncio disponível para esta forma.');
        else if (!count) messages.push('Nenhum anúncio comparável. Você pode reduzir os mínimos de IV.');
        else messages.push(`${count} ${count === 1 ? 'anúncio atende' : 'anúncios atendem'} aos filtros.`);
      }
      priceStatus.textContent = messages.filter(Boolean).join(' ');
      showPriceSales(state, criteria.total);
      if (!money) return;

      pricePanel.querySelector('[data-price-estimate]').textContent = `≈ ${formatPriceMoney(money.estimate)}`;
      pricePanel.querySelector('[data-price-range]').textContent = sample.length > 1
        ? `Preços pedidos de ${formatPriceMoney(money.min)} a ${formatPriceMoney(money.max)}${sample.length < 3 ? ' · amostra pequena' : ''}`
        : 'Preço pedido em um único anúncio';
      const gap = sample[0].total - target.total;
      const gapNote = pricePanel.querySelector('[data-price-gap]');
      gapNote.hidden = Math.abs(gap) <= 5;
      if (!gapNote.hidden) {
        gapNote.textContent = `O mais próximo tem IV ${sample[0].total}/186 (${gap > 0 ? '+' : '−'}${Math.abs(gap)}).`;
      }
      const gemsNote = pricePanel.querySelector('[data-price-gems]');
      gemsNote.hidden = !gems;
      if (gems) gemsNote.textContent = `Em diamantes: ≈ ${priceNumber.format(gems.estimate)}`;
      priceComparables.querySelector('summary').textContent = sample.length === 1
        ? '1 anúncio comparável' : `${sample.length} anúncios mais próximos`;
      priceComparables.querySelector('ul').replaceChildren(...sample.map(offer => formatPriceComparable(offer, criteria)));
    }

    function showPriceSales({ target, sales }, minimum) {
      const min = Math.max(0, minimum, target.total - 10);
      const max = Math.min(IV_MAX_TOTAL, target.total + 10);
      const close = (sales ?? []).filter(sale => sale.total >= min && sale.total <= max);
      priceSales.hidden = !close.length;
      if (priceSales.hidden) return;
      const money = summarizePrice(close.filter(sale => sale.currency === 'money').map(sale => sale.amount));
      const gems = summarizePrice(close.filter(sale => sale.currency === 'gems').map(sale => sale.amount));
      priceSales.querySelector('b').textContent = [
        money && `≈ ${formatPriceMoney(money.estimate)}`,
        gems && `≈ ${priceNumber.format(gems.estimate)} diam.`,
      ].filter(Boolean).join(' · ');
      priceSales.querySelector('small').textContent =
        `${close.length} ${close.length === 1 ? 'venda' : 'vendas'} · IV ${min}–${max}/186 · últimos 30 dias`;
    }

    function showPriceTarget(target) {
      const percent = Math.round(target.total / IV_MAX_TOTAL * 100);
      pricePanel.querySelector('[data-price-target]').textContent =
        `${target.name} · IV ${target.total}/${IV_MAX_TOTAL} (${percent}%)`;
      pricePanel.querySelector('[data-price-filters]').open = false;
      priceComparables.open = false;
      setPriceCriteria(target);
    }

    function installPriceStyles() {
      const style = document.createElement('style');
      style.textContent = `
        .mk .pafk-price, .mk .pafk-price-wait {
          display:grid; gap:8px; padding:11px; border:1px solid #bfd7fa; border-radius:12px;
          background:#f5f9ff; color:#152a61; font-size:12px; line-height:1.4;
          font-variant-numeric:tabular-nums;
        }
        .mk .pafk-price { margin:0 0 12px; min-width:0; }
        .mk .pafk-price-wait { margin:0 0 10px; grid-template-columns:1fr auto; align-items:center; }
        .mk .pafk-price [hidden] { display:none !important; }
        .mk .pafk-price h4, .mk .pafk-price p { margin:0; }
        .mk .pafk-price h4 { font-size:14px; text-wrap:balance; }
        .mk .pafk-price [data-price-target] { font-weight:700; }
        .mk .pafk-price-muted, .mk .pafk-price small { color:#425b85; }
        .mk .pafk-price [data-price-status]:empty { display:none; }
        .mk .pafk-price details { border-top:1px solid #d5e3f7; }
        .mk .pafk-price summary { cursor:pointer; padding:8px 0 2px; color:#1556b4; font-weight:750; }
        .mk .pafk-price fieldset { margin:8px 0 4px; padding:0; border:0; min-width:0; }
        .mk .pafk-price legend { margin-bottom:4px; padding:0; }
        .mk .pafk-price-total { display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:7px; }
        .mk .pafk-price-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:5px; }
        .mk .pafk-price-stats label { display:flex; align-items:center; gap:3px; white-space:nowrap; cursor:pointer; }
        .mk .pafk-price input[type="checkbox"] { flex:none; margin:0; accent-color:#1556b4; }
        .mk[data-page="create"] .pafk-price input[type="number"] {
          box-sizing:border-box; width:100%; min-width:0; min-height:29px; padding:2px 4px;
          border:1px solid #a9c6ee; border-radius:6px; background:#fff; color:#152a61; font:inherit;
        }
        .mk .pafk-price-total input { width:64px !important; }
        .mk[data-page="create"] .pafk-price input[type="number"]:disabled {
          color:#4b6082; background:#eaf0fa; opacity:1;
        }
        .mk[data-page="create"] .pafk-price button.pafk-price-action {
          width:100%; min-height:40px; font-size:12px; white-space:normal;
        }
        .mk .pafk-price-link {
          justify-self:start; color:#1556b4; font:inherit; font-weight:750; background:none;
          border:0; padding:4px 0; cursor:pointer; text-decoration:underline;
        }
        .mk .pafk-price :is(button, input, summary):focus-visible, .mk .pafk-price-wait button:focus-visible {
          outline:2px solid #1556b4; outline-offset:2px;
        }
        .mk .pafk-price-result { display:grid; gap:7px; }
        .mk .pafk-price-estimate {
          display:grid; gap:1px; padding:8px; border:1px solid #c9ddf7; border-radius:8px; background:#eaf3ff;
        }
        .mk .pafk-price-estimate strong { font-size:19px; line-height:1.2; overflow-wrap:anywhere; }
        .mk .pafk-price ul { margin:5px 0 0; padding:0; list-style:none; }
        .mk .pafk-price li { display:grid; gap:1px; padding:5px 0; border-bottom:1px solid #d5e3f7; }
        .mk .pafk-price li:last-child { border-bottom:0; }
      `;
      document.head.append(style);
    }

    // ==== src/market/price-search.js ====
    // Comparador de preços do anúncio novo. Usa só os anúncios que a base de preços guardou quando o
    // jogador abriu a página da espécie (a consulta automática saiu na 2.0.0: o jogo bloqueia cliques
    // enviados por scripts).
    let priceState = null;
    let priceStylesInstalled = false;
    let priceBrowseFilters = false;
    let priceBrowseQuery = '';

    function syncPriceComparison(main) {
      if (!main) {
        pricePanel.remove();
        priceState = null;
        return;
      }
      const page = main.parentElement.dataset.page;
      if (page === 'mons') {
        const region = main.querySelector('[data-dd="region"] span');
        const type = main.querySelector('[data-dd="mon-type"] span');
        priceBrowseQuery = priceBookText(main.querySelector('[data-mon-q]')?.value ?? '');
        priceBrowseFilters = Boolean((region && region.textContent.trim() !== 'Todas as regiões') ||
          (type && type.textContent.trim() !== 'Todos'));
      }

      const field = main.querySelector('.mk-conf [data-price]')?.closest('.mk-field');
      const target = field && readPriceTarget(main);
      if (!target) {
        pricePanel.remove();
        return;
      }
      if (!priceStylesInstalled) {
        installPriceStyles();
        priceStylesInstalled = true;
      }
      if (priceState?.target.key !== target.key) {
        const cached = readPriceHistory().find(entry => entry.variant === target.variant);
        priceState = { target, snapshot: cached ? { ...cached, historical: true } : null };
        showPriceTarget(target);
        showPriceComparison(priceState);
      }
      if (field.previousElementSibling !== pricePanel) field.before(pricePanel);
      loadPriceBookComparison(priceState);
    }

    function priceSpeciesDex(main) {
      if (main?.parentElement.dataset.page !== 'species') return null;
      return Number(main.querySelector('.mk-dexno')?.textContent.trim().slice(1)) || null;
    }

    function speciesPriceTotal(main, dex) {
      if (priceSpeciesDex(main) !== dex) return null;
      const text = main.querySelector('.mk-stat-total b')?.textContent.trim();
      return text === '0' ? 0 : readPriceAmount(text);
    }

    function nativePriceFilters(main) {
      const side = main.parentElement.querySelector('.mk-side');
      const name = priceBookText(main.querySelector('.mk-spec-name h2')?.textContent ?? '');
      return priceBrowseFilters || (priceBrowseQuery && !name.includes(priceBrowseQuery)) || Boolean(side?.querySelector(
        '[data-rar][aria-pressed="true"], [data-tier][aria-pressed="true"], ' +
        '[data-favs-only][aria-pressed="true"], [data-cur]:not([data-cur="all"])[aria-pressed="true"]',
      )) || [...(side?.querySelectorAll('[data-range]') ?? [])].some(input => readPriceAmount(input.value));
    }

    function readSpeciesPriceSnapshot(main, total) {
      const { variants, rowCount } = readPriceOffers(main);
      return { at: Date.now(), variants, scoped: rowCount !== total || Boolean(nativePriceFilters(main)) };
    }

    function loadPriceBookComparison(state) {
      const revision = priceBookRevision;
      if (state.bookRevision === revision) return;
      state.bookRevision = revision;
      const now = Date.now();
      const { variant } = state.target;
      Promise.all([
        readPriceBook('sales', now - 30 * PRICE_BOOK_DAY, variant),
        readPriceBook('asks', now - PRICE_HISTORY_AGE, variant),
      ]).then(([sales, asks]) => {
        if (priceState !== state || state.bookRevision !== revision) return;
        state.sales = sales;
        const latest = asks.reduce((a, b) => !a || b.at > a.at ? b : a, null);
        if (latest && (!state.snapshot || (state.snapshot.historical && latest.at > state.snapshot.at))) {
          state.snapshot = { ...latest, historical: true };
        }
        if (pricePanel.isConnected) showPriceComparison(state);
      }).catch(() => {
        // O preço do anúncio pode ser consultado normalmente sem armazenamento local.
      });
    }

    priceOld.onclick = () => {
      priceState.snapshot = priceState.previous;
      showPriceComparison(priceState);
    };
    pricePanel.querySelector('[data-price-reset]').onclick = () => {
      setPriceCriteria(priceState.target);
      showPriceComparison(priceState);
    };
    pricePanel.addEventListener('click', event => event.stopPropagation());
    pricePanel.addEventListener('input', () => {
      showPriceComparison(priceState);
    });
    pricePanel.addEventListener('change', ({ target }) => {
      if (target.matches('input[type="number"]') && target.value !== '') target.value = priceInputNumber(target);
    });

    // ==== src/market/price-book.js ====
    // Consulta e coleta passiva das páginas de mercado que o jogador abriu.
    const priceBookTrigger = document.createElement('button');
    priceBookTrigger.type = 'button';
    priceBookTrigger.className = 'mk-nav';
    priceBookTrigger.dataset.pafk = '';
    priceBookTrigger.textContent = 'Base de preços';
    priceBookTrigger.setAttribute('aria-haspopup', 'dialog');

    const priceBookDialog = document.createElement('dialog');
    priceBookDialog.className = 'pafk-book';
    priceBookDialog.dataset.pafk = '';
    priceBookDialog.setAttribute('aria-labelledby', 'pafk-book-title');
    priceBookDialog.innerHTML = `
      <header class="pafk-book-head">
        <h2 id="pafk-book-title">Base de preços</h2>
        <button type="button" data-book-close aria-label="Fechar base de preços">✕</button>
      </header>
      <div class="pafk-book-body">
        <div class="pafk-book-tabs" role="group" aria-label="Origem dos preços">
          <button type="button" data-book-source="sales" aria-pressed="true">Vendas concluídas</button>
          <button type="button" data-book-source="asks" aria-pressed="false">Preços anunciados</button>
        </div>
        <div class="pafk-book-controls">
          <label>Pokémon <input type="search" data-book-query placeholder="Buscar espécie ou nº da Pokédex"></label>
          <label>Moeda <select data-book-currency aria-label="Moeda"><option value="money">₽</option><option value="gems">Diamantes</option></select></label>
          <label>Período <select data-book-days aria-label="Período"><option value="7">7 dias</option><option value="30" selected>30 dias</option>
            <option value="90">90 dias</option><option value="0">Todo o período</option></select></label>
          <label>IV mínimo <input type="number" min="0" max="186" step="1" placeholder="0" data-book-min></label>
          <label>IV máximo <input type="number" min="0" max="186" step="1" placeholder="186" data-book-max></label>
        </div>
        <p class="pafk-book-muted" data-book-status role="status"></p>
        <div class="pafk-book-content" data-book-content hidden>
          <div class="pafk-book-scroll" tabindex="0" aria-label="Tabela de preços">
            <table>
              <thead><tr><th scope="col">Pokémon</th><th scope="col">Mediana</th><th scope="col">Faixa observada</th>
                <th scope="col">Amostra</th><th scope="col">Mais recente</th></tr></thead>
              <tbody></tbody>
            </table>
          </div>
          <section class="pafk-book-detail" aria-labelledby="pafk-book-detail-title" hidden>
            <h3 id="pafk-book-detail-title"></h3>
            <p class="pafk-book-muted"></p>
            <ul></ul>
          </section>
        </div>
      </div>
      <footer class="pafk-book-footer">
        <span>Registros salvos neste navegador. Abra o histórico e as páginas das espécies no próprio mercado para guardar mais.</span>
      </footer>`;

    const bookStatus = priceBookDialog.querySelector('[data-book-status]');
    const bookQuery = priceBookDialog.querySelector('[data-book-query]');
    const bookCurrency = priceBookDialog.querySelector('[data-book-currency]');
    const bookDays = priceBookDialog.querySelector('[data-book-days]');
    const bookMin = priceBookDialog.querySelector('[data-book-min]');
    const bookMax = priceBookDialog.querySelector('[data-book-max]');
    const bookContent = priceBookDialog.querySelector('[data-book-content]');
    const bookBody = priceBookDialog.querySelector('tbody');
    const bookDetail = priceBookDialog.querySelector('.pafk-book-detail');
    const bookSources = [...priceBookDialog.querySelectorAll('[data-book-source]')];
    let bookSource = 'sales';
    let bookRecords = [];
    let bookSelection = null;
    let bookRequest = 0;
    let bookLoading = false;
    let bookError = false;
    let bookWriteError = false;
    const observedBookSpecies = new WeakSet();
    const observedBookHistory = new WeakSet();
    const observedBookSales = new Map();
    const observedBookAsks = new Map();

    function recordPriceBook(kind, records) {
      return writePriceBook(kind, records).then(changed => {
        bookWriteError = false;
        if (changed && pricePanel.isConnected && priceState) loadPriceBookComparison(priceState);
        if (changed && priceBookDialog.open && kind === bookSource) refreshPriceBook();
        return true;
      }).catch(() => {
        bookWriteError = true;
        if (priceBookDialog.open) renderPriceBook();
        return false;
      });
    }

    function recordPriceBookAsks(variants, at) {
      const records = [];
      for (const [variant, offers] of variants) {
        const snapshot = priceBookAsks(variant, at, offers);
        const signature = `${snapshot.id[1]}|${offers.map(offer => JSON.stringify(offer)).sort().join('|')}`;
        if (observedBookAsks.get(variant) === signature) continue;
        observedBookAsks.set(variant, signature);
        records.push(snapshot);
      }
      return recordPriceBook('asks', records).then(ok => {
        if (!ok) for (const { variant } of records) observedBookAsks.delete(variant);
        return ok;
      });
    }

    function capturePriceBookSales(main) {
      const table = main.querySelector('.mk-history-table');
      if (!table) return;
      const repeated = observedBookHistory.has(table);
      observedBookHistory.add(table);
      const selector = repeated ? '[data-hist-detail^="general:"][aria-expanded="true"]' : '[data-hist-detail^="general:"]';
      const records = [...table.querySelectorAll(selector)].flatMap(row => {
        const seen = observedBookSales.get(row.dataset.histDetail);
        if (seen === true || (seen === false && row.getAttribute('aria-expanded') !== 'true')) return [];
        const sale = readPriceSale(row);
        if (!sale || (seen === false && !sale.ivs)) return [];
        observedBookSales.set(sale.id, Boolean(sale.ivs));
        return [sale];
      });
      if (records.length) recordPriceBook('sales', records).then(ok => {
        if (!ok) for (const { id } of records) observedBookSales.delete(id);
      });
    }

    function syncPriceBook(main) {
      if (!main) {
        if (priceBookDialog.open) priceBookDialog.close();
        return;
      }
      const nav = main.parentElement.querySelector('.mk-side .mk-navs');
      if (nav && priceBookTrigger.parentElement !== nav) nav.append(priceBookTrigger);
      const page = main.parentElement.dataset.page;
      if (page === 'history') capturePriceBookSales(main);
      if (page !== 'species') return;
      const list = main.querySelector(OFFER_LIST);
      const total = speciesPriceTotal(main, priceSpeciesDex(main));
      if (!list || !total || observedBookSpecies.has(list)) return;
      observedBookSpecies.add(list);
      const { variants, at, scoped } = readSpeciesPriceSnapshot(main, total);
      if (!scoped) recordPriceBookAsks(variants, at);
    }

    function bookAmount(amount, currency) {
      return currency === 'money' ? formatPriceMoney(amount) : `${priceNumber.format(amount)} diam.`;
    }

    function bookRange({ min, max }, currency) {
      return min === max ? bookAmount(min, currency) : `${bookAmount(min, currency)} a ${bookAmount(max, currency)}`;
    }

    function bookFilters() {
      return {
        currency: bookCurrency.value,
        min: bookMin.value === '' ? 0 : priceInputNumber(bookMin),
        max: bookMax.value === '' ? IV_MAX_TOTAL : priceInputNumber(bookMax),
      };
    }

    function bookDetailRows(group, filters) {
      const sales = bookSource === 'sales';
      return group.observations.flatMap(observation => {
        if (sales) {
          const stats = observation.ivs && STATS.map(([stat, , label]) => `${label} ${observation.ivs[stat]}`).join(' ');
          return [{
            at: observation.at,
            amount: bookAmount(observation.amount, filters.currency),
            detail: [`IV ${observation.total}/186`, observation.level && `Nv. ${observation.level}`, stats]
              .filter(Boolean).join(' · '),
          }];
        }
        const sample = priceBookSnapshotSample(observation, filters);
        const summary = summarizePrice(sample);
        return summary ? [{
          at: observation.at,
          amount: `≈ ${bookAmount(summary.estimate, filters.currency)}`,
          detail: `${sample.length} ${sample.length === 1 ? 'anúncio' : 'anúncios'} · ${bookRange(summary, filters.currency)}`,
        }] : [];
      });
    }

    function renderBookDetail(group, filters) {
      bookDetail.hidden = !group;
      bookContent.classList.toggle('pafk-book-has-detail', Boolean(group));
      if (!group) return;
      const rows = bookDetailRows(group, filters);
      const visible = rows.slice(0, 12);
      bookDetail.querySelector('h3').textContent = `${group.name} · ${group.form}`;
      bookDetail.querySelector('p').textContent = bookSource === 'sales'
        ? `${visible.length} de ${rows.length} vendas na faixa de IV.`
        : `${visible.length} de ${rows.length} dias com anúncios na faixa de IV.`;
      bookDetail.querySelector('ul').replaceChildren(...visible.map(row => {
        const item = document.createElement('li');
        const amount = document.createElement('b');
        amount.textContent = row.amount;
        const date = document.createElement('time');
        date.dateTime = new Date(row.at).toISOString();
        date.textContent = priceDate.format(row.at);
        const detail = document.createElement('small');
        detail.textContent = row.detail;
        item.append(amount, date, detail);
        return item;
      }));
    }

    function renderPriceBook() {
      if (!priceBookDialog.open) return;
      const filters = bookFilters();
      const query = priceBookText(bookQuery.value);
      let message = '';
      let groups = [];
      if (bookLoading) message = 'Carregando a base de preços…';
      else if (bookError) message = 'A base local está indisponível. Feche e abra de novo para tentar novamente.';
      else if (filters.min > filters.max) message = 'O IV mínimo deve ser menor ou igual ao máximo.';
      else {
        groups = priceBookGroups(bookRecords, bookSource, filters)
          .filter(group => priceBookText(`${group.name} ${group.form} #${group.dex}`).includes(query))
          .sort((a, b) => b.at - a.at || a.name.localeCompare(b.name, 'pt-BR'));
        if (groups.length) {
          const scope = bookSource === 'sales'
            ? 'Valores pagos no histórico público.'
            : 'Preços pedidos na consulta mais recente que atende aos filtros.';
          message = `${groups.length} ${groups.length === 1 ? 'forma encontrada' : 'formas encontradas'}. ${scope}`;
        } else if (bookRecords.length) message = 'Nenhum preço encontrado com esses filtros.';
        else message = bookSource === 'sales'
          ? 'Abra o histórico do jogo para registrar as vendas exibidas.'
          : 'Abra a página de uma espécie para registrar os anúncios exibidos.';
      }
      bookStatus.textContent = bookWriteError ? `${message} Não foi possível salvar a última leitura.` : message;
      bookContent.hidden = !groups.length;
      renderBookDetail(groups.find(group => group.variant === bookSelection), filters);
      bookBody.replaceChildren(...groups.map(group => {
        const row = document.createElement('tr');
        row.classList.toggle('pafk-book-selected', group.variant === bookSelection);
        const species = document.createElement('button');
        species.type = 'button';
        species.className = 'pafk-book-name';
        species.dataset.bookVariant = group.variant;
        species.setAttribute('aria-expanded', String(group.variant === bookSelection));
        const sprite = document.createElement('img');
        sprite.src = `/assets/mon/front/${group.variant}.png`;
        sprite.alt = '';
        sprite.loading = 'lazy';
        const identity = document.createElement('span');
        const name = document.createElement('b');
        name.textContent = group.name;
        const form = document.createElement('small');
        form.textContent = group.form;
        identity.append(name, form);
        species.append(sprite, identity);
        row.insertCell().append(species);
        row.insertCell().textContent = `≈ ${bookAmount(group.summary.estimate, filters.currency)}`;
        row.insertCell().textContent = bookRange(group.summary, filters.currency);
        const sample = row.insertCell();
        sample.textContent = priceNumber.format(group.count);
        if (group.count < 3) {
          const small = document.createElement('small');
          small.textContent = 'Poucos dados';
          sample.append(small);
        }
        row.insertCell().textContent = priceDate.format(group.at);
        return row;
      }));
    }

    async function refreshPriceBook() {
      const request = ++bookRequest;
      const days = Number(bookDays.value);
      bookLoading = true;
      renderPriceBook();
      try {
        const records = await readPriceBook(bookSource, days ? Date.now() - days * PRICE_BOOK_DAY : 0);
        if (request !== bookRequest) return;
        bookRecords = records;
        bookError = false;
      } catch {
        if (request !== bookRequest) return;
        bookError = true;
      } finally {
        if (request === bookRequest) {
          bookLoading = false;
          renderPriceBook();
        }
      }
    }

    priceBookTrigger.onclick = event => {
      event.stopPropagation();
      if (!priceBookDialog.isConnected) {
        installPriceBookStyles();
        document.body.append(priceBookDialog);
      }
      if (priceBookDialog.open) return;
      priceBookDialog.showModal();
      bookQuery.focus();
      refreshPriceBook();
    };
    priceBookDialog.querySelector('[data-book-close]').onclick = () => priceBookDialog.close();
    priceBookDialog.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        priceBookDialog.close();
      }
    });
    priceBookDialog.addEventListener('close', () => {
      if (priceBookTrigger.isConnected) priceBookTrigger.focus();
    });
    for (const button of bookSources) button.onclick = () => {
      if (bookSource === button.dataset.bookSource) return;
      bookSource = button.dataset.bookSource;
      for (const tab of bookSources) tab.setAttribute('aria-pressed', String(tab === button));
      refreshPriceBook();
    };
    bookDays.onchange = refreshPriceBook;
    bookCurrency.onchange = renderPriceBook;
    bookQuery.oninput = bookMin.oninput = bookMax.oninput = renderPriceBook;
    for (const input of [bookMin, bookMax]) input.onchange = () => {
      if (input.value !== '') input.value = priceInputNumber(input);
      renderPriceBook();
    };
    bookBody.onclick = ({ target }) => {
      const button = target.closest('[data-book-variant]');
      if (!button) return;
      const { bookVariant } = button.dataset;
      bookSelection = bookVariant === bookSelection ? null : bookVariant;
      renderPriceBook();
      bookBody.querySelector(`[data-book-variant="${CSS.escape(bookVariant)}"]`)?.focus({ preventScroll: true });
      if (!bookDetail.hidden) bookDetail.scrollIntoView({ block: 'nearest' });
    };

    // ==== src/market/price-book-styles.js ====
    function installPriceBookStyles() {
      const style = document.createElement('style');
      style.textContent = `
        .pafk-book {
          box-sizing:border-box; width:min(1060px, calc(100% - 24px)); max-width:none; max-height:calc(100% - 24px);
          padding:0; border:1px solid #b4ccef; border-radius:15px; color:#152a61; background:#f5f9ff;
          font:13px/1.45 system-ui, sans-serif; font-variant-numeric:tabular-nums;
          box-shadow:0 10px 28px #112f673d, 0 2px 6px #112f6730;
        }
        .pafk-book::backdrop { background:#071a499c; }
        .pafk-book [hidden] { display:none !important; }
        .pafk-book :is(h2,h3,p) { margin:0; }
        .pafk-book-head, .pafk-book-footer {
          display:flex; align-items:center; gap:8px; padding:12px 16px; background:#fff;
        }
        .pafk-book-head { justify-content:space-between; border-bottom:1px solid #d6e3f7; }
        .pafk-book-head h2 { font-size:21px; text-wrap:balance; }
        .pafk-book-footer { flex-wrap:wrap; border-top:1px solid #d6e3f7; }
        .pafk-book-footer span { flex:1 1 150px; color:#425b85; }
        .pafk-book-body { display:grid; gap:12px; padding:14px 16px; }
        .pafk-book-tabs { display:flex; flex-wrap:wrap; gap:6px; }
        .pafk-book button {
          min-height:40px; padding:6px 11px; border:1px solid #aac6ee; border-radius:8px;
          color:#1554ad; background:#fff; cursor:pointer; font:inherit; font-weight:700;
        }
        .pafk-book button:hover { background:#eaf3ff; }
        .pafk-book button[aria-pressed="true"] { color:#fff; background:#195cb5; border-color:#195cb5; }
        .pafk-book [data-book-close] { min-width:40px; font-size:16px; }
        .pafk-book :is(button,input,select,[tabindex]):focus-visible { outline:2px solid #1556b4; outline-offset:2px; }
        .pafk-book-controls { display:grid; grid-template-columns:minmax(185px, 2fr) repeat(4, minmax(95px, 1fr)); gap:8px; }
        .pafk-book-controls label { display:grid; gap:4px; min-width:0; color:#294378; font-size:12px; font-weight:700; }
        .pafk-book-controls :is(input,select) {
          box-sizing:border-box; width:100%; min-width:0; min-height:40px; padding:5px 8px;
          border:1px solid #aac6ee; border-radius:7px; background:#fff; color:#152a61; font:inherit;
        }
        .pafk-book-controls input::placeholder { color:#51668b; font-weight:400; opacity:1; }
        .pafk-book-muted { color:#425b85; text-wrap:pretty; }
        .pafk-book-content { display:grid; align-items:start; gap:12px; min-width:0; }
        .pafk-book-has-detail { grid-template-columns:minmax(0, 1fr) 252px; }
        .pafk-book-scroll, .pafk-book-detail {
          min-width:0; max-height:clamp(200px, 47vh, 474px); overflow:auto;
          border:1px solid #c9ddf7; border-radius:9px; background:#fff;
        }
        .pafk-book table { width:100%; border-collapse:separate; border-spacing:0; text-align:left; }
        .pafk-book :is(th,td) { border-bottom:1px solid #dce8f9; padding:6px 9px; white-space:nowrap; }
        .pafk-book th { position:sticky; top:0; z-index:1; background:#eaf3ff; color:#294378; font-size:12px; }
        .pafk-book tr:last-child td { border-bottom:0; }
        .pafk-book td:nth-child(2) { font-weight:750; }
        .pafk-book .pafk-book-name {
          display:flex; align-items:center; gap:6px; text-align:left; padding:0 4px;
          border:0; color:#152a61; background:transparent;
        }
        .pafk-book-name span, .pafk-book td small { display:block; }
        .pafk-book small { color:#425b85; font-size:11px; font-weight:400; }
        .pafk-book-name img { width:36px; height:36px; object-fit:contain; image-rendering:pixelated; }
        .pafk-book .pafk-book-name:hover b { text-decoration:underline; }
        .pafk-book tr.pafk-book-selected { background:#eaf3ff; }
        .pafk-book-detail { padding:10px; }
        .pafk-book-detail h3 { font-size:15px; }
        .pafk-book-detail ul { list-style:none; padding:0; margin:5px 0 10px; }
        .pafk-book-detail li {
          display:grid; grid-template-columns:1fr auto; gap:2px 5px; align-items:baseline;
          padding:5px 0; border-bottom:1px solid #dce8f9;
        }
        .pafk-book-detail time { font-size:10px; color:#425b85; }
        .pafk-book-detail small { grid-column:1 / -1; }
        @media (max-width:840px) {
          .pafk-book-has-detail { grid-template-columns:minmax(0, 1fr); }
        }
        @media (max-width:630px) {
          .pafk-book-head, .pafk-book-footer, .pafk-book-body { padding:10px; }
          .pafk-book-controls { grid-template-columns:repeat(2, minmax(0, 1fr)); }
          .pafk-book-controls label:first-child { grid-column:1 / -1; }
          .pafk-book-has-detail .pafk-book-scroll { max-height:220px; }
        }
      `;
      document.head.append(style);
    }

    // ==== src/tiers/nature-tips.js ====
    // Pedido do usuário: o nome da natureza nos cartões do jogo (PC `.pcx-nat`, troca `.t5-mini-nat`,
    // bolsa `.bag-nat`) tem só title="Natureza". O title passa a dizer o que ela faz.
    // Each element is handled once: the new title no longer matches the selector.
    function natureTip(nature) {
      const effect = NATURE_EFFECTS.get(nature);
      if (!effect) return '';
      if (effect.up === effect.down) return `Natureza ${nature}: neutra, não muda nenhum atributo`;
      return `Natureza ${nature}: +10% ${STAT_LABELS.get(effect.up)}, −10% ${STAT_LABELS.get(effect.down)}`;
    }

    function decorateNatures() {
      for (const element of document.querySelectorAll('[title="Natureza"]')) {
        const tip = natureTip(element.textContent.trim());
        if (tip) element.title = tip;
      }
    }

    // ==== src/tiers/pc-potential.js ====
    // Pedido do usuário (2026-11-23): o PC do jogo só filtra por IV total, e achar Pokémon com
    // potencial na caixa é difícil. Cada cartão do PC (`.t5-mon.pcx[data-pc]`) é lido do DOM e
    // comparado com a build da espécie no guia (forma final de referência, lista escolhida):
    //   - IV do ataque principal (o primeiro entre Atq e Atq. Esp. nos IVs prioritários) ≥ 28;
    //   - HP e Velocidade ≥ 25 (secundários, valem para todos);
    //   - classe de IV do jogo Tier 1 ou 2.
    // Esses são os valores padrão; o jogador escolhe outros na barra (pedido do usuário, 2026-11-23).
    // A natureza que aumenta o ataque principal não é exigida: só aparece como ponto positivo (em verde no cartão).
    // Quem tem potencial ganha uma tag pequena "POT" ao lado do nome; os outros continuam visíveis.
    // A natureza que aumenta o ataque principal fica em verde (▲) e a que reduz, em vermelho (▼).
    // Os botões "★ Potencial" (ligava os filtros do jogo) e "Próxima com potencial" (passava as páginas)
    // saíram na 2.0.0: o jogo agora bloqueia e reporta cliques enviados por scripts.
    const POT_DEFAULT_RULES = { main: PRIORITY_IV, hp: 25, spe: 25, tier: 2 };
    const POT_RULES_KEY = 'pokeafk-market-filtros:pc-potential-rules';
    const POT_RULE_FIELDS = [
      ['main', 'Ataque', 'IV mínimo no ataque principal da build (Atq ou Atq. Esp.)'],
      ['hp', 'HP', 'IV mínimo de HP'],
      ['spe', 'Vel', 'IV mínimo de Velocidade'],
    ];
    const POT_ATTR = 'data-pafk-pot';
    const POT_CARD = '.t5-pc [data-pc-zone] .t5-mon.pcx[data-pc]';
    const POT_BOX_CARD = '.t5-pc [data-pc-zone="box"] .t5-mon.pcx[data-pc]';
    const POT_IV_LABELS = { hp: 'HP', atk: 'ATQ', spa: 'AT.E', spe: 'VEL' };

    let potStylesInstalled = false;

    function readPotRules() {
      let saved = {};
      try {
        saved = JSON.parse(localStorage.getItem(POT_RULES_KEY) ?? '{}') ?? {};
      } catch {
        saved = {};
      }
      const pick = (key, low, high) => {
        const value = Number(saved[key]);
        return Number.isInteger(value) && value >= low && value <= high ? value : POT_DEFAULT_RULES[key];
      };
      return { main: pick('main', 0, 31), hp: pick('hp', 0, 31), spe: pick('spe', 0, 31), tier: pick('tier', 1, 5) };
    }

    function savePotRules(rules) {
      try {
        localStorage.setItem(POT_RULES_KEY, JSON.stringify(rules));
      } catch {
        // Without storage the values last until the page reloads.
      }
    }

    let potRules = readPotRules();

    // Reference build: the profile of the sprite's form (Megas) or the species' best final evolution.
    function potentialProfile(dex, sprite, mode) {
      const form = sprite?.[2] ? MARKET_GUIDE?.profiles?.[`${sprite[1]}${sprite[2]}`] : null;
      if (form && rated(form, mode)) return form;
      return speciesRating(dex ?? sprite?.[1], mode);
    }

    function potentialSprite(image) {
      return image?.getAttribute('src')?.match(/\/assets\/mon\/front\/(\d+)(-[\w-]+?)?s?\.png(?:[?#].*)?$/);
    }

    function mainAttackStat(profile, mode) {
      const first = profile[mode]?.priority?.find(stat => stat === 'atk' || stat === 'spa');
      if (first) return first;
      return profile.stats.atk >= profile.stats.spa ? 'atk' : 'spa';
    }

    function readPcCard(card) {
      const ivs = {};
      for (const cell of card.querySelectorAll('.pcx-ivc')) {
        const stat = STAT_KEYS.get(cell.querySelector('small')?.textContent.trim());
        const value = Number(cell.querySelector('b')?.textContent.trim());
        if (stat && Number.isFinite(value)) ivs[stat] = value;
      }
      const tier = Number(card.querySelector('.pcx-tier')?.textContent.match(/(\d)/)?.[1]);
      // In sale mode the card shows the price instead of the nature.
      const nature = card.querySelector('.pcx-nat')?.textContent.trim() || null;
      return { ivs, tier, nature };
    }

    function assessPotential({ profile, ivs, tier, nature }, mode) {
      if (!profile || !Number.isInteger(tier) || tier < 1 || tier > 5) return null;
      const main = mainAttackStat(profile, mode);
      const checks = [
        { stat: main, need: potRules.main },
        { stat: 'hp', need: potRules.hp },
        { stat: 'spe', need: potRules.spe },
      ].map(check => ({ ...check, value: ivs[check.stat], ok: ivs[check.stat] >= check.need }));
      if (checks.some(check => !validIV(check.value))) return null;
      const effect = nature ? NATURE_EFFECTS.get(nature) : null;
      let natureFit = null;
      if (effect && effect.up !== effect.down) {
        if (effect.up === main) natureFit = 'up';
        else if (effect.down === main) natureFit = 'down';
      }
      const ok = tier <= potRules.tier && checks.every(check => check.ok);
      return { ok, profile, main, checks, tier, nature, natureFit };
    }

    function evaluatePotential(card, mode) {
      const profile = potentialProfile(null, potentialSprite(card.querySelector('.pcx-spr')), mode);
      return assessPotential({ profile, ...readPcCard(card) }, mode);
    }

    function potTitle(result, mode) {
      const reference = result.profile.name;
      const parts = result.checks.map(({ stat, value, need, ok }) =>
        `${STAT_LABELS.get(stat)} ${value}/31 (mín. ${need}) ${ok ? '✓' : '✗'}`);
      parts.push(`classe de IV Tier ${result.tier} (até Tier ${potRules.tier}) ${result.tier <= potRules.tier ? '✓' : '✗'}`);
      let natureText = '';
      if (result.natureFit === 'up') natureText = `Natureza ${result.nature} aumenta ${STAT_LABELS.get(result.main)} (ponto positivo).`;
      else if (result.natureFit === 'down') natureText = `Natureza ${result.nature} reduz ${STAT_LABELS.get(result.main)}.`;
      const head = result.ok ? 'Potencial' : 'Sem potencial';
      return `${head} (${MODES[mode].title}, ${reference}: ataque principal ${STAT_LABELS.get(result.main)}). `
        + `${parts.join(' · ')}.${natureText ? ` ${natureText}` : ''}`;
    }

    function decoratePcCard(card, mode) {
      const stamp = `${mode}:${potRules.main}-${potRules.hp}-${potRules.spe}-${potRules.tier}:`;
      if (card.getAttribute(POT_ATTR)?.startsWith(stamp)) return;
      card.querySelectorAll('.pafk-pot-iv').forEach(cell => cell.classList.remove('pafk-pot-iv', 'is-low'));
      card.querySelector(':scope .pafk-pot-tag')?.remove();
      card.querySelector('.pcx-nat')?.classList.remove('pafk-pot-nat', 'is-down');
      // The game's own title is kept aside so a mode change does not stack two explanations.
      if (!card.hasAttribute('data-pafk-title')) card.setAttribute('data-pafk-title', card.title);
      card.title = card.getAttribute('data-pafk-title');
      const result = evaluatePotential(card, mode);
      if (!result) {
        card.setAttribute(POT_ATTR, `${stamp}unknown`);
        return;
      }
      card.setAttribute(POT_ATTR, `${stamp}${result.ok ? 'yes' : 'no'}`);
      const natureCell = card.querySelector('.pcx-nat');
      if (natureCell && result.natureFit) {
        natureCell.classList.add('pafk-pot-nat');
        natureCell.classList.toggle('is-down', result.natureFit === 'down');
      }
      // Pedido do usuário: em todos os cartões, os 3 IVs que contam têm borda verde (atinge o mínimo)
      // ou vermelha (abaixo do mínimo), e o motivo vai no title.
      const wanted = new Map(result.checks.map(check => [POT_IV_LABELS[check.stat], check]));
      for (const cell of card.querySelectorAll('.pcx-ivc')) {
        const check = wanted.get(cell.querySelector('small')?.textContent.trim());
        if (check) cell.classList.add('pafk-pot-iv', ...(check.ok ? [] : ['is-low']));
      }
      card.title = `${card.getAttribute('data-pafk-title')} · ${potTitle(result, mode)}`;
      if (!result.ok) return;
      // Nada em cima da foto, só uma tag pequena ao lado do nome.
      const tag = document.createElement('span');
      tag.className = 'pafk-pot-tag';
      tag.dataset.pafk = '';
      tag.textContent = 'POT';
      tag.setAttribute('aria-label', 'Tem potencial');
      card.querySelector('.pcx-top')?.append(tag);
    }

    function boxPageCounts() {
      const cards = [...document.querySelectorAll(POT_BOX_CARD)];
      return { total: cards.length, found: cards.filter(card => card.getAttribute(POT_ATTR)?.endsWith(':yes')).length };
    }

    function potToolbar(tools, mode) {
      let bar = tools.querySelector(':scope > .pafk-pot');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'pafk-pot';
        bar.dataset.pafk = '';
        bar.innerHTML = `
          <span class="pafk-pot-modes" role="group" aria-label="Build de referência">
            ${Object.entries(MODES).map(([key, info]) => `<button type="button" data-pot-mode="${key}" aria-pressed="false">${info.short}</button>`).join('')}
          </span>
          <span class="pafk-pot-rules" role="group" aria-label="O que conta como potencial">
            ${POT_RULE_FIELDS.map(([key, label, hint]) => `<label title="${hint}"><span>${label} ≥</span><select data-pot-rule="${key}" aria-label="${hint}">${Array.from({ length: 32 }, (_, value) => `<option value="${value}">${value}</option>`).join('')}</select></label>`).join('')}
            <label title="Classe de IV do jogo (Tier 1 é a melhor)"><span>Classe até</span><select data-pot-rule="tier" aria-label="Classe de IV máxima">${[1, 2, 3, 4, 5].map(value => `<option value="${value}">Tier ${value}</option>`).join('')}</select></label>
            <button type="button" class="pafk-pot-reset" data-pot-reset title="Voltar a ataque ≥ ${POT_DEFAULT_RULES.main}, HP e Vel ≥ ${POT_DEFAULT_RULES.hp}, até Tier ${POT_DEFAULT_RULES.tier}">Padrão</button>
          </span>
          <span class="pafk-pot-status" data-pot-status aria-live="polite"></span>`;
        bar.addEventListener('click', event => {
          const button = event.target.closest('button');
          if (!button) return;
          event.stopPropagation();
          if (button.dataset.potMode) {
            saveMode(button.dataset.potMode);
          } else if (button.matches('[data-pot-reset]')) {
            potRules = { ...POT_DEFAULT_RULES };
            savePotRules(potRules);
          }
          decoratePc();
        });
        bar.addEventListener('change', event => {
          const select = event.target.closest('[data-pot-rule]');
          if (!select) return;
          event.stopPropagation();
          potRules = { ...potRules, [select.dataset.potRule]: Number(select.value) };
          savePotRules(potRules);
          decoratePc();
        });
        // Keys typed in the selects must not reach the game's shortcuts.
        bar.addEventListener('keydown', event => event.stopPropagation());
        tools.append(bar);
      }
      for (const button of bar.querySelectorAll('[data-pot-mode]')) {
        button.setAttribute('aria-pressed', String(button.dataset.potMode === mode));
      }
      for (const select of bar.querySelectorAll('[data-pot-rule]')) {
        const value = String(potRules[select.dataset.potRule]);
        if (select.value !== value) select.value = value;
      }
      const { total, found } = boxPageCounts();
      const text = found ? `${found} de ${total} com potencial nesta página` : `Nenhum dos ${total} desta página tem potencial`;
      const status = bar.querySelector('[data-pot-status]');
      if (status.textContent !== text) status.textContent = text;
    }

    function ensurePotStyles() {
      if (potStylesInstalled) return;
      potStylesInstalled = true;
      const style = document.createElement('style');
      style.dataset.pafk = '';
      style.textContent = `
        .t5-pc .pcx-nat.pafk-pot-nat { color: #1d6b34; font-weight: 900; }
        .t5-pc .pcx-nat.pafk-pot-nat::before { content: "▲ "; }
        .t5-pc .pcx-nat.pafk-pot-nat.is-down { color: #b3261e; }
        .t5-pc .pcx-nat.pafk-pot-nat.is-down::before { content: "▼ "; }
        .t5-pc .pcx-top .pafk-pot-tag {
          flex: none; margin-left: 4px; padding: 0 4px; border: 1px solid #c79400; border-radius: 4px;
          background: #ffd34d; color: #5a3b00; font-size: 9px; font-weight: 900; line-height: 14px; letter-spacing: .03em;
        }
        .t5-pc .pcx-ivc.pafk-pot-iv { outline: 2px solid #1f9d55; outline-offset: 0; border-radius: 4px; }
        .t5-pc .pcx-ivc.pafk-pot-iv.is-low { outline-color: #d93025; }
        .mk .pafk-pot-nat { color: #1d6b34 !important; font-weight: 900; }
        .mk .pafk-pot-nat::before { content: "▲ "; }
        .mk .pafk-pot-nat.is-down { color: #b3261e !important; }
        .mk .pafk-pot-nat.is-down::before { content: "▼ "; }
        .mk .mk-ivs > .pafk-pot-iv { outline: 2px solid #1f9d55; outline-offset: -1px; border-radius: 4px; }
        .mk .mk-ivs > .pafk-pot-iv.is-low { outline-color: #d93025; }
        .mk .pafk-pot-tag {
          display: inline-block; flex: none; margin-left: 4px; padding: 0 4px; border: 1px solid #c79400;
          border-radius: 4px; background: #ffd34d; color: #5a3b00; font-size: 9px; font-weight: 900;
          line-height: 14px; letter-spacing: .03em; vertical-align: middle;
        }
        .t5-pc-tools .pafk-pot {
          display: flex; flex-wrap: wrap; align-items: center; gap: 6px; flex-basis: 100%;
          font-size: 12px; color: #152964;
        }
        .pafk-pot button {
          min-height: 34px; padding: 4px 12px; border: 2px solid #14206b; border-radius: 8px;
          background: #fff; color: #14206b; font: inherit; font-weight: 800; cursor: pointer;
          box-shadow: 0 2px 0 #14206b;
        }
        .pafk-pot button:disabled { opacity: .55; cursor: default; }
        .pafk-pot button[hidden] { display: none; }
        .pafk-pot .pafk-pot-toggle[aria-pressed="true"] { background: #ffd34d; color: #5a3b00; }
        .pafk-pot-modes { display: inline-flex; }
        .pafk-pot-modes button { border-radius: 0; min-width: 48px; }
        .pafk-pot-modes button:first-child { border-radius: 8px 0 0 8px; }
        .pafk-pot-modes button + button { border-left-width: 0; }
        .pafk-pot-modes button:last-child { border-radius: 0 8px 8px 0; }
        .pafk-pot-modes button[aria-pressed="true"] { background: #14206b; color: #fff; }
        .pafk-pot-rules { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        .pafk-pot-rules label { display: inline-flex; align-items: center; gap: 4px; font-weight: 800; }
        .pafk-pot-rules select {
          min-height: 34px; padding: 2px 4px; border: 2px solid #14206b; border-radius: 8px;
          background: #fff; color: #14206b; font: inherit; font-weight: 800; font-variant-numeric: tabular-nums;
        }
        .pafk-pot-status { font-variant-numeric: tabular-nums; font-weight: 700; color: #465982; }
      `;
      document.head.append(style);
    }

    function decoratePc() {
      const pc = document.querySelector('.t5-pc');
      if (!pc) return;
      ensurePotStyles();
      const mode = readMode();
      for (const card of document.querySelectorAll(POT_CARD)) decoratePcCard(card, mode);
      const tools = pc.querySelector('[data-pc-zone="box"] .t5-pc-tools');
      if (tools) potToolbar(tools, mode);
    }

    // ==== src/market/offer-potential.js ====
    // Pedido do usuário (2026-11-30): os anúncios do mercado ganham os mesmos destaques do PC.
    // Os 3 IVs que contam para o potencial (ataque principal da build, HP e Velocidade) ficam com
    // contorno verde (atinge o mínimo) ou vermelho; a natureza que aumenta o ataque principal fica
    // verde com ▲ e a que reduz, vermelha com ▼; quem passa ganha a tag "POT" ao lado da classe de IV.
    // Mesmas regras e mesma lista (PvE ou Comp) do PC (`potRules`, `readMode`). Só marca, não esconde.
    // Cartões (`article.mk-offer`: tag em `.mk-oc-top`, natureza em `.mk-offer-who > small`) e linhas
    // (`article.mk-lr`: tag em `.mk-lr-tags`, natureza em `.mk-lr-nature`).
    const MARKET_POT_ATTR = 'data-pafk-pot';

    function decorateMarketOffer(row, mode) {
      const stamp = `${mode}:${potRules.main}-${potRules.hp}-${potRules.spe}-${potRules.tier}:`;
      if (row.getAttribute(MARKET_POT_ATTR)?.startsWith(stamp)) return;
      row.querySelectorAll('.pafk-pot-iv').forEach(cell => cell.classList.remove('pafk-pot-iv', 'is-low'));
      row.querySelectorAll('.pafk-pot-tag').forEach(tag => tag.remove());
      row.querySelectorAll('.pafk-pot-nat').forEach(cell => cell.classList.remove('pafk-pot-nat', 'is-down'));
      if (!row.hasAttribute('data-pafk-title')) row.setAttribute('data-pafk-title', row.title);
      row.title = row.getAttribute('data-pafk-title');

      const sprite = potentialSprite(row.querySelector('img.mk-front'));
      const dex = row.querySelector('[data-species]')?.dataset.species ?? sprite?.[1];
      const tierCell = row.querySelector('.mk-tier');
      const tier = Number(tierCell?.textContent.trim().match(/^Tier\s+([1-5])$/i)?.[1]);
      const result = assessPotential({ profile: potentialProfile(dex, sprite, mode), ...readOffer(row), tier }, mode);
      if (!result) {
        row.setAttribute(MARKET_POT_ATTR, `${stamp}unknown`);
        return;
      }
      row.setAttribute(MARKET_POT_ATTR, `${stamp}${result.ok ? 'yes' : 'no'}`);

      const wanted = new Map(result.checks.map(check => [POT_IV_LABELS[check.stat], check]));
      for (const cell of row.querySelector('.mk-ivs')?.children ?? []) {
        const check = wanted.get(cell.querySelector('small')?.textContent.trim().toUpperCase());
        if (check) cell.classList.add('pafk-pot-iv', ...(check.ok ? [] : ['is-low']));
      }
      const natureCell = row.querySelector('.mk-lr-nature, :scope > .mk-offer-who > small');
      if (natureCell && result.natureFit) {
        natureCell.classList.add('pafk-pot-nat');
        natureCell.classList.toggle('is-down', result.natureFit === 'down');
      }
      row.title = [row.getAttribute('data-pafk-title'), potTitle(result, mode)].filter(Boolean).join(' · ');
      if (!result.ok || !tierCell) return;
      const tag = document.createElement('span');
      tag.className = 'pafk-pot-tag';
      tag.dataset.pafk = '';
      tag.textContent = 'POT';
      tag.setAttribute('aria-label', 'Tem potencial');
      tierCell.after(tag);
    }

    function decorateMarketOffers(main) {
      const rows = main.querySelectorAll(OFFER_ROW);
      if (!rows.length) return;
      ensurePotStyles();
      const mode = readMode();
      for (const row of rows) decorateMarketOffer(row, mode);
    }

    // ==== src/market/search.js ====
    // Busca por espécie, tier da lista e potencial (os limites são os mesmos do PC).
    const MARKET_SEARCH_KEY = 'pokeafk-market-filtros:busca';
    const MARKET_SPECIES = DEX.flatMap((entry, dex) => entry ? [[String(dex), entry.split(':')[0]]] : []);
    const MARKET_SPECIES_NAMES = new Map(MARKET_SPECIES);
    const marketSpeciesOptions = MARKET_SPECIES.map(([dex, name]) => ({ dex, name, query: marketSearchText(name) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

    function marketSearchText(value) {
      return value.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}♀♂]/gu, '');
    }

    function marketSearchSet(saved, valid) {
      return new Set(Array.isArray(saved) ? saved.filter(value => valid.includes(value)) : []);
    }

    function readMarketSearch() {
      let saved;
      try {
        saved = JSON.parse(localStorage.getItem(MARKET_SEARCH_KEY));
      } catch {
        // A busca ainda funciona durante esta sessão.
      }
      const dexes = [...MARKET_SPECIES_NAMES.keys()];
      const include = marketSearchSet(saved?.include, dexes);
      const exclude = marketSearchSet(saved?.exclude, dexes);
      for (const dex of exclude) include.delete(dex);
      return { include, exclude, tiers: marketSearchSet(saved?.tiers, TIERS), potential: saved?.potential === true };
    }

    let marketSearch = readMarketSearch();

    function speciesFilterCount() {
      return marketSearch.include.size + marketSearch.exclude.size + marketSearch.tiers.size;
    }

    function matchesMarketSpecies(dex, mode) {
      const { include, exclude, tiers } = marketSearch;
      return !exclude.has(dex) && (!include.size || include.has(dex))
        && (!tiers.size || tiers.has(speciesRating(dex, mode)?.[mode].tier));
    }

    function saveMarketSearch() {
      const { include, exclude, tiers, potential } = marketSearch;
      try {
        localStorage.setItem(MARKET_SEARCH_KEY, JSON.stringify({ include: [...include], exclude: [...exclude], tiers: [...tiers], potential }));
      } catch {
        // A seleção continua ativa mesmo sem armazenamento.
      }
    }

    const marketSearchTools = document.createElement('section');
    marketSearchTools.className = 'pafk-market-search';
    marketSearchTools.innerHTML = `
      <div class="pafk-market-search-controls">
        <details data-market-picker>
          <summary>Incluir ou excluir espécies</summary>
          <label class="pafk-sr-only" for="pafk-market-species-query">Nome ou número na Pokédex</label>
          <input id="pafk-market-species-query" type="search" placeholder="Nome ou nº na Pokédex" autocomplete="off" spellcheck="false">
          <p role="status" data-market-picker-status></p>
          <ul data-market-species-options></ul>
        </details>
        <label data-market-mode-label>Lista <select data-market-mode>
          ${Object.entries(MODES).map(([mode, { label }]) => `<option value="${mode}">${label}</option>`).join('')}
        </select></label>
        <fieldset class="pafk-market-tiers" data-market-tiers>
          <legend class="pafk-sr-only">Ranking de espécies</legend>
          <span aria-hidden="true">Ranking</span>
          ${TIERS.map(tier => `<button type="button" class="pafk-tier-seg" data-tier="${tier}" data-market-tier="${tier}" aria-label="Tier ${tier}" aria-pressed="false">${tier}</button>`).join('')}
        </fieldset>
        <label data-market-potential-label><input type="checkbox" data-market-potential> Só com potencial</label>
        <button type="button" data-market-clear>Limpar busca</button>
      </div>
      <div class="pafk-market-chips" data-market-chips role="group" aria-label="Espécies selecionadas" hidden></div>
      <details data-market-pot-rules>
        <summary>Limites de potencial da Caixa <span data-market-rule-summary></span></summary>
        <div class="pafk-market-rule-controls">
          ${POT_RULE_FIELDS.map(([key, label, tip]) => `
            <label title="${tip}">${label} ≥ <select data-market-rule="${key}" aria-label="${tip}">
              ${Array.from({ length: 32 }, (_, iv) => `<option>${iv}</option>`).join('')}
            </select></label>`).join('')}
          <label>Classe de IV até <select data-market-rule="tier">
            ${[1, 2, 3, 4, 5].map(tier => `<option value="${tier}">Tier ${tier}</option>`).join('')}
          </select></label>
          <button type="button" data-market-pot-reset>Padrão</button>
        </div>
      </details>`;
    panel.querySelector('form').before(marketSearchTools);
    panel.dataset.pafk = '';
    panel.addEventListener('click', event => event.stopPropagation());
    panel.addEventListener('keydown', event => {
      if (event.target.matches('input, select')) event.stopPropagation();
    });

    const marketPicker = marketSearchTools.querySelector('[data-market-picker]');
    const marketPickerInput = marketPicker.querySelector('input');
    const marketPickerList = marketPicker.querySelector('[data-market-species-options]');
    const marketChips = marketSearchTools.querySelector('[data-market-chips]');
    const marketMode = marketSearchTools.querySelector('[data-market-mode]');
    const marketPotential = marketSearchTools.querySelector('[data-market-potential]');
    const marketClear = marketSearchTools.querySelector('[data-market-clear]');
    const marketRuleDetails = marketSearchTools.querySelector('[data-market-pot-rules]');

    function renderSpeciesOptions() {
      const query = marketSearchText(marketPickerInput.value);
      const number = /^\d+$/.test(query) ? String(Number(query)) : null;
      const matches = query ? marketSpeciesOptions.filter(option => number
        ? option.dex === number : option.query.includes(query)) : [];
      marketPicker.querySelector('[data-market-picker-status]').textContent = matches.length > 8
        ? 'Digite mais letras para refinar a busca.' : query && !matches.length ? 'Nenhuma espécie encontrada.' : '';
      marketPickerList.replaceChildren(...matches.slice(0, 8).map(({ dex, name }) => {
        const row = document.createElement('li');
        row.innerHTML = '<span></span><button type="button" data-pick-species="include">Incluir</button>'
          + '<button type="button" data-pick-species="exclude">Excluir</button>';
        row.firstElementChild.textContent = name;
        for (const button of row.querySelectorAll('button')) {
          button.dataset.dex = dex;
          button.setAttribute('aria-label', `${button.textContent} ${name}`);
        }
        return row;
      }));
      syncSpeciesOptions();
    }

    function syncSpeciesOptions() {
      for (const button of marketPickerList.querySelectorAll('[data-pick-species]')) {
        button.setAttribute('aria-pressed', String(marketSearch[button.dataset.pickSpecies].has(button.dataset.dex)));
      }
    }

    function renderMarketChips() {
      marketChips.replaceChildren(...['include', 'exclude'].flatMap(key => [...marketSearch[key]].map(dex => {
        const name = MARKET_SPECIES_NAMES.get(dex);
        const included = key === 'include';
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.removeSpecies = key;
        button.dataset.dex = dex;
        button.textContent = `${included ? '+' : '−'} ${name} ×`;
        button.setAttribute('aria-label', `Remover ${name} das espécies ${included ? 'incluídas' : 'excluídas'}`);
        return button;
      })));
    }

    function syncMarketSearch(view) {
      const browsing = view !== 'species';
      const grouped = view === 'grouped';
      marketPicker.hidden = !browsing;
      marketMode.closest('label').hidden = !browsing;
      marketMode.value = readMode();
      marketSearchTools.querySelector('[data-market-tiers]').hidden = !browsing;
      marketChips.hidden = !browsing || !marketChips.childElementCount;
      marketPotential.closest('label').hidden = grouped;
      marketPotential.checked = marketSearch.potential;
      marketClear.hidden = !browsing || !(speciesFilterCount() || marketSearch.potential);
      marketRuleDetails.hidden = grouped || !marketSearch.potential;
      const { main, hp, spe, tier } = potRules;
      const ruleSummary = `· Ataque principal ≥ ${main} · HP ≥ ${hp} · Vel ≥ ${spe} · até Tier ${tier}`;
      const summary = marketRuleDetails.querySelector('[data-market-rule-summary]');
      if (summary.textContent !== ruleSummary) summary.textContent = ruleSummary;
      for (const select of marketRuleDetails.querySelectorAll('[data-market-rule]')) {
        select.value = potRules[select.dataset.marketRule];
      }
      for (const button of marketSearchTools.querySelectorAll('[data-market-tier]')) {
        button.setAttribute('aria-pressed', String(marketSearch.tiers.has(button.dataset.marketTier)));
      }
    }

    function changeMarketSearch() {
      saveMarketSearch();
      renderMarketChips();
      syncSpeciesOptions();
      syncMarket();
    }

    function setMarketPotentialRules(rules) {
      potRules = rules;
      savePotRules(rules);
      syncAll();
    }

    marketPickerInput.addEventListener('input', renderSpeciesOptions);
    marketSearchTools.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      const { pickSpecies, removeSpecies, dex, marketTier } = button.dataset;
      if (pickSpecies) {
        const selected = marketSearch[pickSpecies];
        if (selected.has(dex)) selected.delete(dex);
        else {
          marketSearch[pickSpecies === 'include' ? 'exclude' : 'include'].delete(dex);
          selected.add(dex);
        }
      } else if (removeSpecies) {
        marketSearch[removeSpecies].delete(dex);
        marketPicker.querySelector('summary').focus();
      } else if (marketTier) {
        if (!marketSearch.tiers.delete(marketTier)) marketSearch.tiers.add(marketTier);
      } else if (button === marketClear) {
        marketSearch = { include: new Set(), exclude: new Set(), tiers: new Set(), potential: false };
        marketPickerInput.value = '';
        renderSpeciesOptions();
        marketPicker.querySelector('summary').focus();
      } else if (button.hasAttribute('data-market-pot-reset')) {
        setMarketPotentialRules({ ...POT_DEFAULT_RULES });
        return;
      } else return;
      changeMarketSearch();
    });

    marketSearchTools.addEventListener('change', ({ target }) => {
      if (target === marketMode) {
        saveMode(marketMode.value);
        syncAll();
      } else if (target === marketPotential) {
        marketSearch.potential = marketPotential.checked;
        changeMarketSearch();
      } else if (target.dataset.marketRule) {
        setMarketPotentialRules({ ...potRules, [target.dataset.marketRule]: Number(target.value) });
      }
    });

    renderMarketChips();

    // Result of the filters on the page the player is looking at. The script no longer turns pages
    // itself (removed in 2.0.0: the game blocks and reports clicks sent by scripts).
    const marketResults = panel.querySelector('[data-market-results]');
    const marketStatus = panel.querySelector('[data-status]');

    function showMarketMessage(message) {
      if (marketStatus.textContent !== message) marketStatus.textContent = message;
      marketResults.hidden = !message;
    }

    // ==== src/tiers/league-export.js ====
    // Captura o que as janelas abertas pelo jogador efetivamente mostram.
    const LEAGUE_EXPORT_PC = '.t5-pc [data-pc-zone] .t5-mon.pcx[data-pc]';
    const leagueExportCache = new Map();
    const leagueExportNames = ['kanto', 'johto', 'hoenn'];
    const leagueExportInt = value => {
      const digits = String(value ?? '').match(/\d[\d.]*/)?.[0];
      return digits === undefined ? undefined : Number(digits.replace(/\./g, ''));
    };
    const leagueExportText = (root, selector) => root?.querySelector(selector)?.textContent.trim();
    const leagueExportAccount = hud => leagueExportText(hud, '.hud-trainer-name [translate="no"]')
      ?? leagueExportText(hud, '.hud-trainer-name');
    const leagueExportXp = node => leagueExportInt(node?.title.match(/XP total:\s*([\d.]+)/i)?.[1]);
    const leagueSameObservedMon = (a, b) => a.dex === b.dex && a.level === b.level && a.shiny === b.shiny;

    function leagueExportCard(card) {
      const asset = card.querySelector('.pcx-spr')?.getAttribute('src') ?? '';
      const dex = Number(asset.match(/\/assets\/mon\/(?:icon|front)\/(\d+)/)?.[1]);
      const level = leagueExportInt(leagueExportText(card, '.pcx-lv'));
      if (!dex || !level) return null;
      const ivs = [...card.querySelectorAll('.pcx-ivc b')].map(node => leagueExportInt(node.textContent));
      const nature = leagueExportText(card, '.pcx-nat');
      const candy = [...card.querySelectorAll('[title]')].some(node => /Doce Dourado.*sobe até/i.test(node.title));
      return {
        id: card.dataset.pc, dex, level, shiny: card.classList.contains('shiny'),
        ...(ivs.length === 6 && ivs.every(value => value >= 0 && value <= 31) ? { ivs } : {}),
        ...(nature ? { nature } : {}), ...(candy || level > 100 ? { candy: true } : {}),
      };
    }

    function leagueExportSheet(sheet) {
      const dex = Number(sheet.dataset.labDex);
      const level = leagueExportInt(leagueExportText(sheet, '.lab-level'));
      if (!dex || !level) return null;
      const stats = [...sheet.querySelectorAll('.lab-stats .lab-stat .lab-stat-n strong')]
        .map(node => leagueExportInt(node.textContent));
      const names = [...sheet.querySelectorAll('section[data-lab-section="golpes"] .mv-name')].map(node => node.textContent.trim());
      const action = sheet.querySelector('.lab-foot-btns :is([data-tobox], [data-lead])');
      return {
        id: action?.dataset.tobox ?? action?.dataset.lead,
        dex, level, shiny: sheet.classList.contains('lab-shiny'), xp: leagueExportInt(leagueExportText(sheet, '.lab-xp strong')),
        ...(stats.length === 6 && stats.every(value => value > 0) ? { stats } : {}),
        ...(names.length ? { moves: names.slice(0, 4) } : {}),
        ...(level > 100 ? { candy: true } : {}),
      };
    }

    function leagueExportOffer(row) {
      const sprite = potentialSprite(row.querySelector('img.mk-front'));
      const dex = Number(row.querySelector('[data-species]')?.dataset.species ?? sprite?.[1]);
      const level = leagueExportInt(leagueExportText(row, '.mk-lv'));
      const price = leagueExportInt(row.querySelector('.mk-coin-n[title]')?.title);
      if (!dex || !level || !price || sprite?.[2]) return null;
      const { nature, ivs: byStat } = readOffer(row);
      const ivs = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map(stat => byStat[stat]);
      return { dex, level, price, shiny: !!row.querySelector('.mk-badge.is-shiny'), ...(nature ? { nature } : {}),
        ...(ivs.every(Number.isInteger) ? { ivs } : {}), ...(level > 100 ? { candy: true } : {}) };
    }

    function leagueReadProgress(cache) {
      const gyms = document.querySelector('.modal.open .gy-shell');
      if (gyms) {
        for (const node of gyms.querySelectorAll('.gy-region[data-gyr]')) {
          const region = node.dataset.gyr;
          if (!leagueExportNames.includes(region)) continue;
          const row = cache.progress[region] ??= {};
          const label = leagueExportText(node, '.gy-region-t small') ?? '';
          if (/Hall da Fama/i.test(label)) row.won = true;
          if (node.getAttribute('aria-pressed') !== 'true') continue;
          const badges = [...gyms.querySelectorAll('.gy-badges .gy-slot')];
          if (badges.length === 8) row.badges = badges.flatMap((slot, index) => slot.classList.contains('got') ? [index + 1] : []);
        }
      }
      const league = document.querySelector('.modal.open .mc-e4');
      const panel = league?.parentElement;
      const region = panel?.querySelector('[data-mc-region][aria-selected="true"]')?.dataset.mcRegion;
      if (leagueExportNames.includes(region)) {
        const row = cache.progress[region] ??= {};
        const stages = league.querySelectorAll(':scope > li');
        if (stages.length === 5) row.attempt = Math.min(4, league.querySelectorAll(':scope > li.is-won').length);
        const prize = panel.querySelector('.mc-prizes article em.is-ok');
        if (prize && /Recebido/i.test(prize.textContent)) row.won = true;
        if (/Você já venceu hoje/i.test(panel.textContent)) row.today = new Intl.DateTimeFormat('en-CA',
          { timeZone: 'America/Sao_Paulo' }).format(new Date());
      }
      for (const region of ['johto', 'hoenn']) if (document.querySelector('.modal.open .bag-card[data-card="' + region + '-pass"]')) {
        (cache.progress[region] ??= {}).pass = true;
      }
    }

    function leagueObserveVisible() {
      const hud = document.querySelector('.hud.world-hud');
      const account = leagueExportAccount(hud);
      if (account === undefined || !account) return null;
      const cache = leagueExportCache.get(account) ?? { account, v: 1, type: 'pokeafk-liga', box: new Map(), sheets: new Map(), progress: {} };
      leagueExportCache.set(account, cache);
      const trainerNode = hud.querySelector('.hud-trainer-level');
      const trainer = leagueExportInt(trainerNode?.getAttribute('aria-label') ?? trainerNode?.textContent);
      if (trainer) cache.trainer = trainer;
      const xp = leagueExportXp(hud.querySelector('.hud-trainer-xp'));
      if (xp !== undefined) cache.trainerXp = xp;
      const wallet = hud.querySelector('.hud-wallet');
      const gold = leagueExportInt(wallet?.title.match(/Dinheiro:\s*₽\s*([\d.]+)/i)?.[1]);
      if (gold !== undefined) cache.budget = gold;
      const balls = [...hud.querySelectorAll('.capture-ball[data-capture-ball]')].flatMap(button => {
        const count = leagueExportInt(leagueExportText(button, 'span'));
        return count === undefined ? [] : [[button.dataset.captureBall, count]];
      });
      if (balls.length) cache.balls = Object.fromEntries(balls);
      const vip = hud.querySelector('.hud-vip-status');
      if (vip) cache.vip = /^VIP\b/i.test(vip.getAttribute('aria-label') ?? '');
      const candy = leagueExportInt(leagueExportText(document, '.modal.open [data-card="golden-candy"] .bag-n'));
      if (candy !== undefined) cache.candies = candy;
      const vote = hud.querySelector('.hud-pm-vote[data-act="vote"].active');
      const bonus = leagueExportInt(leagueExportText(vote, '.hud-pm-vote-top em'));
      if (bonus !== undefined) cache.bonus = bonus;
      const party = [];
      for (const card of document.querySelectorAll(LEAGUE_EXPORT_PC)) {
        if (card.closest('.modal') && !card.closest('.modal.open')) continue;
        const mon = leagueExportCard(card);
        if (!mon) continue;
        if (card.closest('[data-pc-zone="party"]')) {
          party.push(mon);
          cache.box.delete(mon.id);
        } else cache.box.set(mon.id, mon);
      }
      if (party.length) cache.party = party.slice(0, 6);
      for (const sheet of document.querySelectorAll('.modal.open .lab.lab-own[data-lab-dex]')) {
        const mon = leagueExportSheet(sheet);
        if (!mon) continue;
        const known = [...(cache.party ?? []), ...cache.box.values()];
        const matches = known.filter(item => mon.id ? item.id === mon.id : leagueSameObservedMon(item, mon));
        if (matches.length === 1 && leagueSameObservedMon(matches[0], mon)) {
          mon.id ??= matches[0].id;
          Object.assign(matches[0], mon);
        }
        cache.sheets.set(mon.id ?? [mon.dex, mon.level, mon.shiny].join(':'), mon);
      }
      const offers = [...document.querySelectorAll('.modal.open .mk :is(article.mk-offer, article.mk-lr)')]
        .filter(row => !row.hidden && !row.classList.contains('pafk-filtered')).map(leagueExportOffer).filter(Boolean);
      if (offers.length) cache.offers = offers.slice(0, 60);
      leagueReadProgress(cache);
      return cache;
    }

    function leagueObservedPokemon(hud, id, current) {
      const cache = leagueExportCache.get(leagueExportAccount(hud));
      const card = cache?.party?.find(mon => mon.id === id) ?? cache?.box.get(id);
      const sheet = cache?.sheets.get(id);
      return {
        ...(card && leagueSameObservedMon(card, current) ? { ivs: card.ivs, nature: card.nature } : {}),
        ...(sheet && leagueSameObservedMon(sheet, current) ? { stats: sheet.stats, moves: sheet.moves } : {}),
      };
    }

    function leagueExportData(cache) {
      if (!cache) return { v: 1, type: 'pokeafk-liga' };
      const { box, sheets, offers, ...summary } = cache;
      const known = new Map([...(summary.party ?? []).map(mon => [mon.id, mon]), ...box]);
      return { ...summary,
        ...(box.size ? { box: [...box.values()].slice(0, 600) } : {}),
        ...(offers ? { offers } : {}),
        sheets: [...sheets.values()].filter(sheet => !known.has(sheet.id) || leagueSameObservedMon(known.get(sheet.id), sheet)).slice(-120),
      };
    }

    function leagueExportUrl(cache) {
      if (!cache) return HUNT_PAGE + '#liga';
      const params = new URLSearchParams({ dados: JSON.stringify(leagueExportData(cache)) });
      return HUNT_PAGE + '#liga?' + params.toString();
    }

    function syncLeagueExport() {
      const host = document.querySelector('.modal.open :is(.t5-pc, .gy-shell)');
      const sheet = document.querySelector('.modal.open .lab.lab-own[data-lab-dex]');
      const mechanics = document.querySelector('.modal.open .mc-e4');
      const market = document.querySelector('.modal.open .mk .mk-main');
      if (!host && !sheet && !mechanics && !market && !document.querySelector('.modal.open .bag-card[data-card]')) return;
      const cache = leagueObserveVisible();
      if (!cache) return;
      const target = host?.querySelector('.t5-sec-h, .gy-case') ?? sheet?.querySelector('.lab-foot-btns') ?? mechanics?.parentElement
        ?? market?.querySelector('.mk-tools-bar, .mk-spec');
      if (!target) return;
      let actions = [...target.children].find(node => node.hasAttribute('data-pafk-league-export'));
      if (!actions) {
        actions = document.createElement('span');
        actions.dataset.pafk = '';
        actions.dataset.pafkLeagueExport = '';
        actions.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;margin:3px 0';
        const open = document.createElement('a');
        open.className = 'mw-btn small';
        open.textContent = 'Abrir Guia da Liga';
        open.target = '_blank';
        open.rel = 'noopener noreferrer';
        open.href = HUNT_PAGE + '#liga';
        const refreshLink = () => { open.href = leagueExportUrl(leagueObserveVisible()); };
        for (const event of ['click', 'auxclick', 'contextmenu']) open.addEventListener(event, refreshLink);
        const copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'mw-btn small';
        copy.textContent = 'Copiar para Liga';
        const status = document.createElement('small');
        status.setAttribute('role', 'status');
        copy.addEventListener('click', async () => {
          try {
            const visible = leagueObserveVisible();
            if (!visible) { status.textContent = 'Nenhum treinador encontrado na aba.'; return; }
            await navigator.clipboard.writeText(JSON.stringify(leagueExportData(visible)));
            status.textContent = 'Dados copiados';
          } catch (error) {
            status.textContent = 'Falha ao copiar: ' + error.message;
          }
        });
        actions.append(open, copy, status);
        target.append(actions);
      }
    }

    if (typeof GM_registerMenuCommand === 'function' && typeof GM_openInTab === 'function') {
      GM_registerMenuCommand('Abrir Guia da Liga', () => GM_openInTab(leagueExportUrl(leagueObserveVisible()), { active: true }));
    }

    // ==== src/tiers/observer.js ====
    // Sincronização com a tela do jogo: um único MutationObserver para mercado, MAPA, ficha e PC.
    function syncAll() {
      if (document.querySelector('.mk, .modal .mx-row, .modal .mx-card, .mc-hunts, .lab[data-lab-dex], .t5-pc')) ensureStyles();
      decorateMap();
      decorateSheet();
      decorateNatures();
      decoratePc();
      syncLeagueExport();
      decorateHuntGuide();
      syncMarket();
    }

    // O jogo redesenha a janela inteira (`modal.innerHTML`) a cada atualização, inclusive a cada
    // Pokémon derrotado na hunt em segundo plano. Antes guarda o scroll de cada `[data-scroll-key]` e
    // `.body` e, depois, devolve o mesmo valor (wEe/yEe em main-*.js, vistas em 2026-12-05), já sem o
    // conteúdo do script. Sem ele a janela fica mais curta, e o navegador corta o scroll: perto do fim
    // da ficha, do mercado ou do PC a tela voltava para cima a cada kill. Por isso: quando uma dessas
    // áreas foi trocada, o observador sincroniza na hora (antes de a tela ser pintada) e o scroll cortado
    // volta ao último valor do jogador; a ancoragem de scroll do navegador fica desligada nelas (styles.js),
    // senão pôr o conteúdo de volta acima do ponto visível empurraria a tela.
    const SCROLLERS = ':is(.modal, .mk) :is([data-scroll-key], .body)';
    const scrollMemory = new Map(); // área de scroll já sincronizada -> { key, top }
    const scrollerKey = element => element.dataset.scrollKey ?? 'body';
    document.addEventListener('scroll', ({ target }) => {
      const memory = scrollMemory.get(target);
      if (memory && target.isConnected) memory.top = target.scrollTop;
    }, { capture: true, passive: true });

    function scrollerReplaced() {
      for (const element of scrollMemory.keys()) if (!element.isConnected) return true;
      return false;
    }

    function syncKeepingScroll() {
      const replaced = [...scrollMemory].filter(([element]) => !element.isConnected);
      const rescue = [];
      if (replaced.length) {
        for (const element of document.querySelectorAll(SCROLLERS)) {
          if (scrollMemory.has(element)) continue;
          const key = scrollerKey(element);
          const index = replaced.findIndex(([, memory]) => memory.key === key);
          if (index < 0) continue;
          const [[, memory]] = replaced.splice(index, 1);
          const restored = element.scrollTop;
          if (restored < memory.top && restored >= element.scrollHeight - element.clientHeight - 1) {
            rescue.push([element, memory.top]);
          }
        }
      }
      syncAll();
      for (const [element, top] of rescue) element.scrollTop = top;
      for (const element of scrollMemory.keys()) if (!element.isConnected) scrollMemory.delete(element);
      for (const element of document.querySelectorAll(SCROLLERS)) {
        if (!scrollMemory.has(element)) scrollMemory.set(element, { key: scrollerKey(element), top: element.scrollTop });
      }
    }

    function syncMarket() {
      syncMarketView(document.querySelector('.mk > .mk-main'));
    }

    function syncMarketView(main) {
      if (document.querySelector('.mk')) {
        ensureStyles();
        decorateTierBadges();
      }
      if (main) decorateMarketOffers(main);
      syncPriceComparison(main);
      syncPriceBook(main);
      const speciesTools = main?.querySelector(':scope > .mk-offer-tools');
      const species = main?.querySelector(':scope > .mk-spec');
      const market = main?.parentElement;
      const isPokemonBrowse = market?.matches('[data-page="mons"]')
        && market.querySelector('[data-tkind="mons"][aria-pressed="true"]');
      const browseTools = isPokemonBrowse && main.querySelector(':scope > .mk-tools-bar');
      const dex = species?.querySelector('.mk-dexno')?.textContent.trim().match(/^#(\d+)$/)?.[1];
      const isSpecies = Boolean(speciesTools && dex);
      if (!isSpecies && !browseTools) {
        scope = null;
        recommendationDex = null;
        tierDialog?.close();
        panel.remove();
        return;
      }

      const grouped = browseTools && market.querySelector('[data-grouped][aria-pressed="true"]');
      const view = isSpecies ? 'species' : grouped ? 'grouped' : 'offers';
      const nextScope = isSpecies ? `species:${Number(dex)}` : (grouped ? null : 'all');

      if (isSpecies) {
        if (species.previousElementSibling !== panel) species.before(panel);
      } else if (browseTools.nextElementSibling !== panel) {
        browseTools.after(panel);
      }
      if (scope !== nextScope) {
        scope = nextScope;
        filters = nextScope ? readFilters(nextScope) : emptyFilters();
        loadForm(form, filters);
      }
      const nextDex = isSpecies ? Number(dex) : null;
      if (recommendationDex !== nextDex) {
        recommendationDex = nextDex;
        updateRecommendation(nextDex);
      }

      const speciesName = species?.querySelector('h2')?.textContent.trim();
      const heading = speciesName ? `Filtros de ${speciesName}` : 'Filtros de Pokémon';
      if (title.textContent !== heading) title.textContent = heading;
      form.hidden = !scope;
      const count = (isSpecies ? 0 : speciesFilterCount())
        + (grouped ? 0 : offerFilterCount() + Number(marketSearch.potential));
      const summary = `${count} ${count === 1 ? 'filtro ativo' : 'filtros ativos'}`;
      if (marketFilterSummary.textContent !== summary) marketFilterSummary.textContent = summary;
      marketFilterSummary.hidden = count === 0;
      const nativeNature = speciesTools?.querySelector('[aria-label="Natureza"]')?.textContent.trim();
      syncMarketSearch(view);
      showMarketResults(main, view, nativeNature);
    }

    // Market, MAPA and FICHA DO POKÉMON all live in game windows (.mk inside .modal).
    const WATCHED = '.mk, .modal';
    const observer = new MutationObserver(records => {
      const relevant = records.some(({ target, addedNodes, removedNodes }) => {
        const element = target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement;
        if (panel.contains(element) || tierDialog?.contains(element)) return false;
        if (element?.closest(`[data-pafk], .${TIER_BADGE}`)) return false;
        const changed = [...addedNodes, ...removedNodes];
        if (changed.length && changed.every(node => node.nodeType === Node.ELEMENT_NODE
          && (node.hasAttribute('data-pafk') || node.classList.contains(TIER_BADGE)))) return false;
        if (element?.closest(WATCHED)) return true;
        return changed.some(node => node.nodeType === Node.ELEMENT_NODE
          && (node.matches(WATCHED) || node.querySelector(WATCHED)));
      });
      if (!relevant) return;
      // O jogo trocou uma área de scroll: pôr o conteúdo do script de volta antes de a tela ser pintada.
      if (scrollerReplaced()) {
        syncKeepingScroll();
        return;
      }
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        syncKeepingScroll();
      });
    });
    observer.observe(document.body, {
      subtree: true, childList: true, characterData: true, attributes: true,
      attributeFilter: ['aria-pressed', 'data-page'],
    });
    syncKeepingScroll();
  })();

  if (moduleEnabled('monitor')) (() => {
    // ==== src/monitor.js ====
    // ---- Monitor de contas ----
    // Each game tab reads its own HUD (DOM only) and saves a small record in the userscript manager's
    // storage, which every tab shares, even across Firefox containers (localStorage and
    // BroadcastChannel are split per container). Every tab then shows all records in the panel.

    // ---- Settings ----
    const PREFIX = 'acct:';
    const NICKS_KEY = 'nicks';
    const HEARTBEAT = 20 * 1000;     // rewrite even without changes, so others know the tab is alive
    // No record for this long: "sem sinal". Chrome may run timers of a long-hidden tab only once a
    // minute; HUD changes still write right away.
    const STALE_AFTER = 150 * 1000;
    const LOW_BALLS = 50;
    const LOW_POTIONS = 20;
    const POSITION_STORAGE = 'pokeafk-monitor:pos';
    const OPEN_STORAGE = 'pokeafk-monitor:open';
    const COMPACT_KEY = 'ui:compact';   // shared by every tab, like the records
    // A phone on its side (the game asks for landscape) fits the four accounts only in the compact list.
    const SHORT_SCREEN = matchMedia('(max-height: 500px)');

    // Game images (same origin as the game).
    const IMG = {
      ball: '/assets/ui/hud-icons/24-poke-ball.png',
      afk: '/assets/items/afk-ball.png',
      potion: '/assets/ui/hud-icons/29-super-pocao.png',
      xp: '/assets/ui/v5/icones/experiencia.png',
      frame: '/assets/ui/hud-frame-a1.svg',
      front: dex => `/assets/mon/front/${dex}.png`,
      icon: dex => `/assets/mon/icon/${dex}.png`, // two 32×32 frames, one above the other
      typeBg: type => `/assets/ui/v5/fundos/${type}.webp`,
    };

    // Species by dex number, "Name:firstType": the DEX table in src/data/dex.js (build-data.mjs).
    // The HUD shows the wild Pokémon only by name, so its sprite comes from here.
    const nameKey = value => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toUpperCase().replace(/[^A-Z0-9♀♂]/g, '');
    let dexByName = null;
    function speciesByName(name) {
      if (!dexByName) {
        dexByName = new Map();
        DEX.forEach((entry, dex) => {
          if (!entry) return;
          const [species, type] = entry.split(':');
          dexByName.set(nameKey(species), { dex, type });
        });
      }
      return dexByName.get(nameKey(name)) ?? null;
    }

    // Storage: the manager's shared storage; without grants, localStorage (this container only).
    const hasGM = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
    const store = hasGM
      ? {
        get: (key, fallback) => GM_getValue(key, fallback),
        set: (key, value) => GM_setValue(key, value),
        del: key => GM_deleteValue(key),
        keys: () => GM_listValues(),
      }
      : {
        get: (key, fallback) => {
          try {
            const raw = localStorage.getItem(`pokeafk-monitor:${key}`);
            return raw === null ? fallback : JSON.parse(raw);
          } catch {
            return fallback;
          }
        },
        set: (key, value) => {
          try {
            localStorage.setItem(`pokeafk-monitor:${key}`, JSON.stringify(value));
          } catch {
            // Lost for this page only.
          }
        },
        del: key => {
          try {
            localStorage.removeItem(`pokeafk-monitor:${key}`);
          } catch {
            // Nothing to forget.
          }
        },
        keys: () => Object.keys(localStorage)
          .filter(key => key.startsWith('pokeafk-monitor:'))
          .map(key => key.slice('pokeafk-monitor:'.length)),
      };

    // ---- States ----
    // Color always comes with a text label (title emoji + word in the panel).
    const STATES = {
      battle: { label: 'Em batalha', dot: '🟣', color: '#7048e8' },
      hunting: { label: 'Caçando', dot: '🟢', color: '#2f9e44' },
      fishing: { label: 'Pescando', dot: '🟢', color: '#1098ad' },
      idle: { label: 'Parado', dot: '🟡', color: '#e8890c' },
      out: { label: 'Fora do jogo', dot: '⚪', color: '#868e96' },
      stale: { label: 'Sem sinal', dot: '⚪', color: '#868e96' },
      closed: { label: 'Aba fechada', dot: '⚪', color: '#adb5bd' },
    };

    // ---- Reading the HUD ----
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
    const text = element => element?.textContent.replace(/\s+/g, ' ').trim() ?? '';
    const count = value => Number(String(value ?? '').replace(/\D/g, '')) || 0;

    function isOn(button) {
      if (!button || button.hidden) return false;
      return button.classList.contains('on') || button.getAttribute('aria-pressed') === 'true'
        || /^parar/i.test(button.getAttribute('aria-label') ?? '') || /^parar/i.test(text($('.hud-act-l', button)));
    }

    // Potions last seen in the Bag, for accounts whose HUD has no automation panel.
    const AFK_BALL = 'afk-ball';
    let bagPotions = null;
    let lastFoe = null;

    function readHud() {
      const hud = $('.hud.world-hud');
      const name = text($('.hud-trainer-name [translate="no"]')) || text($('.hud-trainer-name'));
      if (!hud || !name) return null;

      const balls = $$('.capture-ball[data-capture-ball]').map(button => ({
        id: button.dataset.captureBall,
        label: button.getAttribute('title') || button.dataset.captureBall,
        n: count(text($('span', button))),
        auto: $(`.ax-pick[data-ball="${button.dataset.captureBall}"]`)?.classList.contains('on') ?? null,
      }));

      let heal = $$('.ax-pick[data-heal]').map(button => ({
        id: button.dataset.heal,
        label: text($('.ax-pick-n', button)) || button.dataset.heal,
        n: count(text($('b', button))),
      }));
      const bagCards = $$('.bag-card[data-card$="potion"]');
      if (bagCards.length) {
        bagPotions = bagCards.map(card => ({
          id: card.dataset.card, label: text($('.bag-nm', card)), n: count(text($('.bag-n', card))),
        }));
      }
      let potionsFrom = 'hud';
      if (!heal.length && bagPotions) {
        heal = bagPotions;
        potionsFrom = 'bag';
      }
      const potions = heal.filter(item => item.id !== 'berry');

      const hp = text($('.hud-hp-numbers')).match(/(\d+)\s*\/\s*(\d+)/);
      const activeButton = $('button.hud-active-button');
      const active = activeButton?.getAttribute('aria-label')?.match(/Resumo de (.+), nível (\d+)/i);
      const portrait = $('.hud-mon-portrait', activeButton ?? document);

      let state = 'idle';
      if ($('.in-arena') || $('.ah-result[data-result]')) state = 'battle';
      else if (isOn($('.hud-act.hunt[data-act="hunt"]')) || hud.classList.contains('hunting')) state = 'hunting';
      else if (isOn($('.hud-act.fish[data-act="fish"]')) || hud.classList.contains('fishing')) state = 'fishing';

      // The wild Pokémon on screen. Between fights the box goes away, so the last one is kept
      // while the account keeps hunting.
      const foeBox = $('.gba-healthbox.opponent');
      const foeName = foeBox ? ($('.name', foeBox)?.getAttribute('title') || text($('.name', foeBox))) : '';
      if (foeName) {
        const species = speciesByName(foeName);
        lastFoe = {
          name: foeName.charAt(0) + foeName.slice(1).toLowerCase(),
          level: Number(text($('.lv', foeBox)).match(/\d+/)?.[0] ?? 0) || null,
          dex: species?.dex ?? null,
          type: species?.type ?? null,
        };
      }
      if (state !== 'hunting' && state !== 'fishing') lastFoe = null;

      return {
        v: 1,
        name,
        state,
        balls,
        // Poké, Great, Super and Ultra Ball count as balls; the AFK Ball (kept for shinies) apart.
        ballsTotal: balls.filter(ball => ball.id !== AFK_BALL).reduce((sum, ball) => sum + ball.n, 0),
        afkBalls: balls.find(ball => ball.id === AFK_BALL)?.n ?? null,
        potions: heal.length ? potions : null,
        potionsTotal: heal.length ? potions.reduce((sum, item) => sum + item.n, 0) : null,
        potionsFrom,
        money: count(text($('.hud-wallet .hud-amt'))) || null,
        main: active ? {
          name: active[1].charAt(0) + active[1].slice(1).toLowerCase(),
          level: Number(active[2]),
          hp: hp ? Number(hp[1]) : null,
          hpMax: hp ? Number(hp[2]) : null,
          // Sprite, type background and type color exactly as the HUD shows them.
          front: $('img.front', portrait ?? document)?.getAttribute('src') ?? null,
          bg: $('img.hud-mon-bg', portrait ?? document)?.getAttribute('src') ?? null,
          color: portrait?.style.getPropertyValue('--tc').trim() || null,
        } : null,
        foe: lastFoe,
        xp: {
          trainer: readXp($('.hud-trainer-xp')),
          mon: readXp($('.hud-xp-line')),
        },
      };
    }

    // Exact XP from the HUD bars' tooltips, e.g. "511.795 / 549.646 XP de treinador neste nível.
    // XP total: 6.681.268." The total keeps growing across level-ups, so rates use it.
    function readXp(bar) {
      const title = bar?.getAttribute('title') ?? '';
      const level = title.match(/([\d.]+)\s*\/\s*([\d.]+)/);
      const total = title.match(/XP total:\s*([\d.]+)/i);
      if (!total) return null;
      return {
        total: count(total[1]),
        cur: level ? count(level[1]) : null,
        max: level ? count(level[2]) : null,
        rate: null,
      };
    }

    // ---- Daily checks: Indigo League, guild raid and vote bonus ----
    // The vote item lives in the trainer menu (#hud-pmenu), which stays in the DOM even closed, so it
    // is read live. The League and the raid only show inside game windows (Mecânicas → Indigo
    // Plateau, Guilda), so the last reading is kept in the account record with the game day.
    // The game's day turns at midnight in Brasília (UTC−3, no daylight saving), like its own clock.
    const gameDay = (ms = Date.now()) => new Date(ms - 3 * 3600 * 1000).toISOString().slice(0, 10);
    let checks = {};
    let checksFor = null;

    function parseRaid(label, sub) {
      const time = label.match(/(\d{1,2}:\d{2})/)?.[1] ?? sub.match(/Começa às (\d{1,2}:\d{2})/i)?.[1] ?? null;
      let status = 'none';
      if (/tranc/i.test(label)) status = 'locked';
      else if (/derrotad|venceu/i.test(label)) status = 'won';
      else if (/resist/i.test(label)) status = 'lost';
      else if (/em luta|acontecendo/i.test(label)) status = 'live';
      else if (/toca/i.test(label) && /abert/i.test(label)) status = 'lobby';
      else if (time) status = 'set';
      return { status, time };
    }

    function readChecks(name) {
      if (checksFor !== name) {
        checksFor = name;
        checks = { ...(store.get(PREFIX + name, null)?.checks ?? {}) };
      }
      const now = Date.now();
      const day = gameDay(now);

      // League: the "Indigo Plateau" line of the Mecânicas window ("Kanto: amanhã" = won today).
      const league = $('.mc-rail-i[data-mc-go="league"] small');
      if (league) {
        const label = text(league);
        checks.league = {
          day,
          done: league.classList.contains('is-wait') || /amanh/i.test(label),
          locked: league.classList.contains('is-lock') || /bloquead/i.test(label),
          label,
          seen: now,
        };
      }

      // Raid: the card on the guild's first tab, or the header of the Raid tab.
      let raid = null;
      const card = $('.gdz-card.is-raid');
      const stage = $('.gdz-gmax-stage');
      if (card) {
        const sub = text($('.gdz-card-x em', card));
        raid = parseRaid(text($('.gdz-card-x b', card)), sub);
        raid.boss = text($('.gdz-card-x small', card)).replace(/^Raid de hoje\s*·\s*/i, '');
        if (raid.status === 'set') raid.going = /você também/i.test(sub);
      } else if (stage) {
        raid = parseRaid(text($('.gdz-gmax-tag .mw-chip', stage)), '');
        raid.boss = text($('.gdz-gmax-name', stage)).replace(/★.*$/, '').trim();
      }
      if (raid) {
        const old = checks.raid?.day === day ? checks.raid : null;
        // The contributor list starts over after each raid won: an older reading no longer counts.
        if (raid.status === 'won' && old?.status !== 'won') checks.raidWonAt = now;
        checks.raid = {
          day,
          status: raid.status,
          time: raid.time ?? old?.time ?? null,
          // The Raid tab shows only "Lapras"; keep the card's "Lapras Gigantamax".
          boss: old?.boss && old.boss.startsWith(raid.boss) ? old.boss : raid.boss || old?.boss || '',
          going: raid.going ?? old?.going ?? null,
          seen: now,
        };
      }

      // Donation: the "Preparação da raid" panel of the Raid tab. ".grs-donors.is-on" = only
      // contributors (at least 1 Baú in the box) enter the Toca.
      const prep = $('.grs-prep');
      if (prep) {
        const donors = $('.grs-donors', prep);
        const me = name.toLowerCase();
        checks.donor = {
          need: !!donors?.classList.contains('is-on'),
          in: $$('.grs-by li b', prep).some(b => text(b).toLowerCase() === me),
          freeDay: /grátis/i.test(text(donors) + text($('.grs-goal', prep))) ? day : null,
          seen: now,
        };
      }

      // Vote on TopIdle: "+5% de XP ativo: faltam 9 h", "Vote e ganhe…", "Próximo voto em 3 h".
      const vote = $('#hud-pmenu .hud-pm-vote[data-act="vote"]');
      if (vote) {
        const label = text($('small', vote));
        const left = label.match(/faltam\s+(\d+)\s*(h|min)/i);
        const next = label.match(/Próximo voto em\s+(\d+)\s*(h|min)/i);
        const ms = match => (match ? Number(match[1]) * (/h/i.test(match[2]) ? 3600 : 60) * 1000 : null);
        checks.vote = {
          on: vote.classList.contains('active'),
          ready: vote.classList.contains('ready'),
          label,
          pct: text($('.hud-pm-vote-top em', vote)).match(/\d+/)?.[0] ?? null,
          // The game rounds up ("9 h" = up to 9 h), so this is the latest it can end.
          until: ms(left) !== null ? now + ms(left) : null,
          nextAt: ms(next) !== null ? now + ms(next) : null,
          seen: now,
        };
      }
      return checks;
    }

    // ---- XP per hour ----
    // Like the game's hunt analyzer ("ritmo atual"): XP gained over the last 10 minutes. Samples
    // stay in sessionStorage, so a reload of the tab does not start over.
    const XP_WINDOW = 10 * 60 * 1000;
    // Less history than this: still measuring. XP also arrives in bursts (mission rewards, +20 mil
    // at once), which would swing a one-minute rate.
    const XP_MIN_SPAN = 3 * 60 * 1000;
    const XP_SAMPLE_EVERY = 10 * 1000;
    const XP_STORAGE = 'pokeafk-monitor:xp';
    let xpSeries = {};
    try {
      xpSeries = JSON.parse(sessionStorage.getItem(XP_STORAGE) ?? '{}') ?? {};
    } catch {
      xpSeries = {};
    }

    // Adds a sample and returns XP per hour, or null while there is not enough history.
    function xpRate(name, key, total) {
      const now = Date.now();
      let series = xpSeries[name];
      const last = series?.samples.at(-1);
      // Another account, another main Pokémon or a total that went down: start over.
      if (!series || series.key !== key || (last && total < last[1])) {
        series = xpSeries[name] = { key, samples: [] };
      }
      const samples = series.samples;
      if (!samples.length || now - samples.at(-1)[0] >= XP_SAMPLE_EVERY) samples.push([now, total]);
      // Keep one sample at or just before the window start.
      while (samples.length > 2 && now - samples[1][0] >= XP_WINDOW) samples.shift();
      const first = samples[0];
      const span = now - first[0];
      if (span < XP_MIN_SPAN) return null;
      return Math.max(0, Math.round((total - first[1]) / span * 3600 * 1000));
    }

    function trackXp(record) {
      const { trainer, mon } = record.xp;
      if (trainer) trainer.rate = xpRate('trainer', record.name, trainer.total);
      if (mon) mon.rate = xpRate('mon', `${record.name}|${record.main?.name}|${record.main?.front}`, mon.total);
      try {
        sessionStorage.setItem(XP_STORAGE, JSON.stringify(xpSeries));
      } catch {
        // The rate starts over after a reload.
      }
    }

    // ---- Formatting ----
    const nf = new Intl.NumberFormat('pt-BR');
    const fmt = n => (n === null || n === undefined ? '—' : nf.format(n));
    // Short numbers for the tab title.
    const short = n => {
      if (n === null || n === undefined) return '?';
      if (n < 10000) return String(n);
      return `${Math.round(n / 1000)}k`;
    };
    function ago(ms) {
      const s = Math.max(0, Math.round(ms / 1000));
      if (s < 5) return 'agora';
      if (s < 60) return `há ${s} s`;
      const m = Math.round(s / 60);
      if (m < 60) return `há ${m} min`;
      const h = Math.floor(m / 60);
      if (h < 24) return `há ${h} h${m % 60 ? ` ${m % 60} min` : ''}`;
      return `há ${Math.floor(h / 24)} d`;
    }
    const nicks = () => store.get(NICKS_KEY, {}) ?? {};
    const displayName = name => nicks()[name] || name;
    const lowBalls = record => record.ballsTotal !== null && record.ballsTotal < LOW_BALLS;
    const lowPotions = record => record.potionsTotal !== null && record.potionsTotal < LOW_POTIONS;

    // What the viewer should see for a record, counting age and closed tabs.
    function viewState(record, now = Date.now()) {
      if (record.closed) return 'closed';
      if (now - record.at > STALE_AFTER) return 'stale';
      return record.state;
    }

    // ---- This tab: record, title and icon ----
    let me = null;           // last record read here
    let myName = null;       // account in this tab
    let stateSince = Date.now();
    let lastWrite = 0;
    let lastSaved = '';
    let wantedTitle = '';

    function compare(record) {
      // Fields that matter for "changed". HP counts in steps of 10%, so a fight does not write on
      // every hit; the heartbeat carries the exact value.
      const hpStep = record.main?.hpMax ? Math.round(record.main.hp / record.main.hpMax * 10) : null;
      const { league, raid, donor, vote } = record.checks ?? {};
      return JSON.stringify([record.state, record.ballsTotal, record.potionsTotal,
        record.afkBalls, record.money, record.main?.level, record.main?.name, record.main?.front, hpStep, record.foe?.name,
        Math.round((record.xp?.trainer?.rate ?? -1) / 5000), Math.round((record.xp?.mon?.rate ?? -1) / 5000),
        league && [league.day, league.done, league.locked], raid && [raid.day, raid.status, raid.time, raid.going],
        donor && [donor.need, donor.in, donor.freeDay], vote && [vote.on, vote.ready, vote.label]]);
    }

    function save(record, force = false) {
      const key = compare(record);
      const now = Date.now();
      if (!force && key === lastSaved && now - lastWrite < HEARTBEAT) return;
      lastSaved = key;
      lastWrite = now;
      store.set(PREFIX + record.name, { ...record, since: stateSince, at: now, closed: false });
    }

    function titleFor(record) {
      const state = STATES[record.state];
      const warn = lowBalls(record) || lowPotions(record) ? '⚠' : '';
      const doing = record.state === 'idle' || record.state === 'battle' ? ` · ${state.label.toLowerCase()}` : '';
      return `${state.dot}${warn} ${displayName(record.name)}${doing} · ◓${short(record.ballsTotal)} ✚${short(record.potionsTotal)}`;
    }

    function iconFor(stateKey, name) {
      const color = STATES[stateKey]?.color ?? '#868e96';
      const letter = (name || '?').trim().charAt(0).toUpperCase().replace(/[<>&"']/g, '?');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">`
        + `<circle cx="32" cy="32" r="30" fill="${color}" stroke="#fff" stroke-width="4"/>`
        + `<text x="32" y="44" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" `
        + `font-size="34" fill="#fff">${letter}</text></svg>`;
      return `data:image/svg+xml,${encodeURIComponent(svg)}`;
    }

    let iconLink = null;
    let wantedIcon = '';
    function applyTab() {
      if (wantedTitle && document.title !== wantedTitle) document.title = wantedTitle;
      if (!wantedIcon) return;
      // The game's own icon links are put aside while ours is set, and come back on reload.
      for (const link of $$('link[rel~="icon"]')) {
        if (link !== iconLink) link.remove();
      }
      if (!iconLink) {
        iconLink = document.createElement('link');
        iconLink.rel = 'icon';
        iconLink.type = 'image/svg+xml';
        iconLink.dataset.pafk = '';
      }
      if (iconLink.getAttribute('href') !== wantedIcon) iconLink.setAttribute('href', wantedIcon);
      if (!iconLink.isConnected) document.head.append(iconLink);
    }

    function tick() {
      const record = readHud();
      if (record) {
        if (!me) {
          // After a reload, keep counting from the saved record if the account is doing the same.
          const old = store.get(PREFIX + record.name, null);
          // A reload marks the tab closed for a moment; a tab closed for longer starts over.
          const recent = old && Date.now() - old.at < (old.closed ? 30 * 1000 : STALE_AFTER);
          stateSince = recent && old.state === record.state && old.since ? old.since : Date.now();
        } else if (me.state !== record.state) {
          stateSince = Date.now();
        }
        record.checks = readChecks(record.name);
        trackXp(record);
        me = record;
        if (myName && myName !== record.name) {
          // Another account logged in on this tab.
          const old = store.get(PREFIX + myName, null);
          if (old) store.set(PREFIX + myName, { ...old, closed: true, at: Date.now() });
        }
        myName = record.name;
        try {
          sessionStorage.setItem('pokeafk-monitor:name', myName);
        } catch {
          // Only used to label the tab while logged out.
        }
        save(record);
        wantedTitle = titleFor(record);
        wantedIcon = iconFor(record.state, displayName(record.name));
      } else {
        // Login screen, loading or another page of the site.
        let known = myName;
        try {
          known ||= sessionStorage.getItem('pokeafk-monitor:name');
        } catch {
          // Unknown account.
        }
        // Keep the account's record alive as "fora do jogo" (also right after a reload).
        if (me) {
          me = null;
          stateSince = Date.now();
          lastWrite = 0;
        }
        const now = Date.now();
        if (known && now - lastWrite >= HEARTBEAT) {
          const old = store.get(PREFIX + known, null);
          if (old) {
            if (old.state !== 'out') stateSince = now;
            lastWrite = now;
            lastSaved = '';
            store.set(PREFIX + known, { ...old, state: 'out', since: old.state === 'out' ? old.since : stateSince, at: now, closed: false });
          }
        }
        wantedTitle = known ? `${STATES.out.dot} ${displayName(known)} · fora do jogo` : '';
        wantedIcon = known ? iconFor('out', displayName(known)) : '';
      }
      applyTab();
      renderChip();
      raidAlarm();
    }

    // ---- Sound 5 minutes before the raid ----
    // One alarm per raid time for all tabs: the first tab that can play claims it in the shared
    // storage. Browsers only let a page play sound after the player clicked or typed in it, so the
    // audio starts at the first real click or key in each tab (listening only; nothing is sent).
    const RAID_WARN = 5 * 60 * 1000;
    const SOUND_KEY = 'ui:raidSound';
    const ALARM_KEY = 'raidAlarm';
    let audio = null;
    const soundOn = () => store.get(SOUND_KEY, true) !== false;

    function unlockAudio() {
      try {
        audio ??= new AudioContext();
        if (audio.state === 'suspended') audio.resume();
      } catch {
        audio = null;
      }
    }
    for (const type of ['pointerdown', 'keydown']) {
      addEventListener(type, event => {
        if (event.isTrusted) unlockAudio();
      }, { capture: true, passive: true });
    }

    // Three rising double beeps, about 2.5 s.
    function playAlarm() {
      if (!audio || audio.state !== 'running') return false;
      const start = audio.currentTime + 0.05;
      for (let i = 0; i < 6; i += 1) {
        const at = start + Math.floor(i / 2) * 0.8 + (i % 2) * 0.22;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = 'square';
        osc.frequency.value = i % 2 ? 1175 : 880;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
        osc.connect(gain).connect(audio.destination);
        osc.start(at);
        osc.stop(at + 0.2);
      }
      return true;
    }

    // Raid times (Brasília) still ahead today, from every account's record.
    function raidAlarm() {
      if (!soundOn() || !audio || audio.state !== 'running') return;
      const now = Date.now();
      const day = gameDay(now);
      for (const record of records()) {
        const raid = record.checks?.raid;
        if (raid?.day !== day || raid.status !== 'set' || !raid.time) continue;
        const at = Date.parse(`${day}T${raid.time.padStart(5, '0')}:00-03:00`);
        if (now < at - RAID_WARN || now >= at) continue;
        const key = `${day} ${raid.time}`;
        if (store.get(ALARM_KEY, null)?.key === key) return;
        store.set(ALARM_KEY, { key, at: now });
        playAlarm();
        return;
      }
    }

    // The game may set its own title or icon; put ours back right away.
    new MutationObserver(applyTab).observe(document.head, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['href'] });

    // HUD changes trigger a read soon after; the interval covers anything missed and the heartbeat.
    // Background tabs keep receiving DOM updates (checked in the game), and their timers still run
    // at least about once a second.
    let pending = 0;
    function soon() {
      if (pending) return;
      pending = setTimeout(() => {
        pending = 0;
        tick();
      }, 400);
    }
    new MutationObserver(mutations => {
      if (mutations.every(m => (m.target instanceof Element ? m.target : m.target.parentElement)?.closest('#pafk-monitor'))) return;
      soon();
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'data-running', 'aria-label'] });
    setInterval(tick, 5000);

    addEventListener('pagehide', () => {
      let name = myName;
      try {
        name ||= sessionStorage.getItem('pokeafk-monitor:name');
      } catch {
        // Unknown account.
      }
      if (!name) return;
      const old = store.get(PREFIX + name, null);
      if (old) store.set(PREFIX + name, { ...old, closed: true, at: Date.now() });
    });
    addEventListener('pageshow', event => {
      if (!event.persisted) return;
      lastSaved = '';
      tick();
    });

    // ---- Panel ----
    // Visual language of the game's HUD: the same pixel frame (hud-frame-a1.svg), "HUD Pixel" font,
    // navy text, hard 2–3 px shadow and pixelated sprites on the type background. Each state keeps
    // one color and always comes with its name (color is never the only cue).
    const box = document.createElement('section');
    box.id = 'pafk-monitor';
    box.dataset.pafk = '';
    box.dataset.mode = 'full';
    box.setAttribute('aria-label', 'Monitor de contas');
    box.innerHTML = `
      <button type="button" class="pafk-mon-chip" aria-expanded="false" data-mon-toggle title="Contas abertas (arraste para mover)">
        <span>CONTAS</span><span class="pafk-mon-dots" data-mon-dots></span>
      </button>
      <div class="pafk-mon-body" hidden data-mon-body>
        <header>
          <strong title="Arraste para mover; clique duas vezes para voltar ao lugar">CONTAS <small data-mon-count></small></strong>
          <div class="pafk-mon-seg" role="group" aria-label="Modo de exibição">
            <button type="button" data-mon-mode="full" aria-pressed="true">Completo</button>
            <button type="button" data-mon-mode="compact" aria-pressed="false">Compacto</button>
          </div>
          <button type="button" class="pafk-mon-x" aria-label="Fechar" data-mon-toggle>✕</button>
        </header>
        <ul class="pafk-mon-list" data-mon-list></ul>
        <p class="pafk-mon-empty" hidden data-mon-empty>Nenhuma conta ainda. Abra o jogo em outras abas com este script ligado.</p>
        <p class="pafk-mon-foot">⚠ com menos de ${LOW_BALLS} bolas ou ${LOW_POTIONS} poções.<span class="pafk-mon-hover-hint"> Passe o mouse nos números para ver cada tipo.</span></p>
        <p class="pafk-mon-foot">Liga e raid: o que a conta viu por último em Mecânicas → Indigo Plateau e na Guilda (aba Raid para a doação).</p>
        <p class="pafk-mon-foot pafk-mon-sound"><button type="button" data-mon-sound aria-pressed="true"></button><button type="button" data-mon-sound-test>Testar</button></p>
      </div>`;
    const body = $('[data-mon-body]', box);
    const list = $('[data-mon-list]', box);
    const empty = $('[data-mon-empty]', box);
    const dots = $('[data-mon-dots]', box);
    const countEl = $('[data-mon-count]', box);

    const NAVY = '#14206b';
    const MUTED = '#55638f';
    const style = document.createElement('style');
    style.dataset.pafk = '';
    style.textContent = `
      #pafk-monitor {
        position: fixed; right: 170px; top: 72px; z-index: 41;
        display: flex; flex-direction: column; align-items: flex-end;
        font: 12px/1.35 system-ui, sans-serif; color: ${NAVY};
      }
      #pafk-monitor [hidden] { display: none !important; }
      #pafk-monitor button { font: inherit; color: inherit; cursor: pointer; }
      #pafk-monitor img, #pafk-monitor .pafk-mon-foe-ic { image-rendering: pixelated; }
      #pafk-monitor .pafk-mon-pixel, #pafk-monitor .pafk-mon-chip, #pafk-monitor header strong,
      #pafk-monitor .pafk-mon-name b, #pafk-monitor .pafk-mon-pill, #pafk-monitor .pafk-mon-n,
      #pafk-monitor .pafk-mon-foe-n, #pafk-monitor .pafk-mon-monname { font-family: "HUD Pixel", system-ui, sans-serif; }
      #pafk-monitor .pafk-mon-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

      /* Chip, framed like the game's AUTO button */
      #pafk-monitor .pafk-mon-chip {
        display: flex; align-items: center; gap: 8px; height: 34px; box-sizing: border-box; padding: 0 10px 0 11px;
        border: 4px solid transparent; border-image: url("${IMG.frame}") 10 fill / 4px; background: none;
        box-shadow: 2px 3px 0 rgb(7 26 63 / .33); font-size: 15px; letter-spacing: .02em;
      }
      #pafk-monitor .pafk-mon-dots { display: flex; gap: 4px; }
      #pafk-monitor .pafk-mon-dots i {
        width: 9px; height: 9px; border-radius: 2px; display: block; box-shadow: inset 0 0 0 1px rgb(0 0 0 / .22);
      }
      #pafk-monitor .pafk-mon-dots i[data-warn] { outline: 2px solid #d9480f; outline-offset: 1px; }
      #pafk-monitor :is(.pafk-mon-chip, .pafk-mon-body > header) { cursor: grab; touch-action: none; user-select: none; }
      #pafk-monitor[data-dragging] :is(.pafk-mon-chip, .pafk-mon-body > header) { cursor: grabbing; }

      /* Panel */
      #pafk-monitor .pafk-mon-body {
        box-sizing: border-box; width: min(380px, calc(100vw - 24px)); margin-top: 6px;
        border: 6px solid transparent; border-image: url("${IMG.frame}") 10 fill / 6px;
        box-shadow: 2px 3px 0 rgb(7 26 63 / .33); padding: 6px 6px 8px; display: grid; gap: 8px;
        max-height: calc(100vh - 130px); overflow: auto; overscroll-behavior: contain;
      }
      #pafk-monitor[data-mode="compact"] .pafk-mon-body { width: min(350px, calc(100vw - 24px)); }
      #pafk-monitor header { display: flex; align-items: center; gap: 8px; padding: 0 2px; }
      #pafk-monitor header strong { font-size: 16px; font-weight: 400; margin-right: auto; letter-spacing: .02em; }
      #pafk-monitor header strong small { font-size: 13px; color: ${MUTED}; }
      #pafk-monitor .pafk-mon-seg { display: flex; border: 1px solid #b7c6db; border-radius: 6px; overflow: hidden; }
      #pafk-monitor .pafk-mon-seg button { border: 0; background: #fff; padding: 2px 8px; font-size: 11px; font-weight: 600; }
      #pafk-monitor .pafk-mon-seg button + button { border-left: 1px solid #b7c6db; }
      #pafk-monitor .pafk-mon-seg button[aria-pressed="true"] { background: ${NAVY}; color: #fff; }
      #pafk-monitor .pafk-mon-x { border: 0; background: none; color: ${MUTED}; padding: 2px 4px; border-radius: 4px; }
      #pafk-monitor .pafk-mon-x:hover { background: #e9eef8; color: ${NAVY}; }
      #pafk-monitor p { margin: 0; }
      #pafk-monitor .pafk-mon-foot, #pafk-monitor .pafk-mon-empty { color: ${MUTED}; font-size: 11px; padding: 0 2px; }
      #pafk-monitor .pafk-mon-list { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
      #pafk-monitor[data-mode="compact"] .pafk-mon-list { gap: 0; border: 1px solid #d5deee; border-radius: 8px; background: #fff; overflow: hidden; }

      /* Shared pieces */
      #pafk-monitor .pafk-mon-pic {
        position: relative; display: block; overflow: hidden; border-radius: 6px;
        background: var(--tc, #dfe6f2) center / cover no-repeat; box-shadow: inset 0 0 0 1px rgb(20 32 107 / .18);
      }
      #pafk-monitor .pafk-mon-pic img { position: absolute; inset: 0; width: 100%; height: 100%; }
      #pafk-monitor .pafk-mon-name { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
      #pafk-monitor .pafk-mon-name b { font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #pafk-monitor .pafk-mon-name small { color: ${MUTED}; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #pafk-monitor .pafk-mon-age { color: ${MUTED}; font-size: 11px; white-space: nowrap; font-variant-numeric: tabular-nums; }
      #pafk-monitor .pafk-mon-pill {
        display: inline-flex; align-items: center; gap: 5px; padding: 1px 7px 1px 6px; border-radius: 99px;
        color: var(--c); background: color-mix(in srgb, var(--c) 13%, #fff); font-size: 13px; white-space: nowrap;
      }
      #pafk-monitor .pafk-mon-pill i { width: 7px; height: 7px; border-radius: 2px; background: var(--c); }
      #pafk-monitor .pafk-mon-muted { color: ${MUTED}; }
      #pafk-monitor .pafk-mon-n { display: inline-flex; align-items: center; gap: 3px; font-size: 14px; white-space: nowrap; font-variant-numeric: tabular-nums; }
      #pafk-monitor .pafk-mon-n img { width: 18px; height: 18px; }
      #pafk-monitor .pafk-mon-n[data-low] { color: #c92a2a; }
      #pafk-monitor .pafk-mon-money { font-size: 12px; color: ${MUTED}; }
      #pafk-monitor .pafk-mon-foe { display: inline-flex; align-items: center; gap: 4px; min-width: 0; }
      #pafk-monitor .pafk-mon-foe-n { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #pafk-monitor .pafk-mon-foe small { color: ${MUTED}; font-size: 11px; white-space: nowrap; }
      #pafk-monitor .pafk-mon-foe-ic {
        --s: 32px; flex: none; width: var(--s); height: var(--s); margin: -4px -2px;
        background: 0 0 / var(--s) calc(var(--s) * 2) no-repeat; animation: pafk-mon-bob .6s infinite;
      }
      @keyframes pafk-mon-bob { 0%, 49.9% { background-position: 0 0; } 50%, 100% { background-position: 0 calc(var(--s) * -1); } }
      @media (prefers-reduced-motion: reduce) { #pafk-monitor .pafk-mon-foe-ic { animation: none; } }
      /* Touch screens have no hover, so the per-type tooltips never show. */
      @media (hover: none) { #pafk-monitor .pafk-mon-hover-hint { display: none; } }
      /* On a phone the game's windows (market, MAPA, ficha) fill the screen; stay under them. */
      @media (max-height: 500px) { body:has(.hud .modal.open) #pafk-monitor { display: none; } }
      #pafk-monitor .pafk-mon-hp {
        position: relative; flex: 1; min-width: 40px; height: 6px; border-radius: 99px;
        background: #e6edf6; box-shadow: inset 0 0 0 1px #b7c6db; overflow: hidden;
      }
      #pafk-monitor .pafk-mon-hp i { position: absolute; inset: 0 auto 0 0; border-radius: 99px; background: #2fb344; }
      #pafk-monitor .pafk-mon-hp i[data-mid] { background: #f2b705; }
      #pafk-monitor .pafk-mon-hp i[data-low] { background: #e03131; }
      #pafk-monitor :is(.pafk-mon-card, .pafk-mon-row):is([data-state="stale"], [data-state="closed"]) :is(.pafk-mon-pic, .pafk-mon-foe-ic) { filter: grayscale(1); opacity: .6; }
      #pafk-monitor .pafk-mon-meta { display: flex; align-items: center; gap: 1px; }
      #pafk-monitor .pafk-mon-meta .pafk-mon-age { margin-right: 4px; }
      #pafk-monitor .pafk-mon-meta button { border: 0; background: none; color: ${MUTED}; padding: 0 4px; font-size: 12px; border-radius: 4px; line-height: 20px; }
      #pafk-monitor .pafk-mon-meta button:hover { background: #e9eef8; color: ${NAVY}; }
      #pafk-monitor .pafk-mon-name input {
        width: 100%; box-sizing: border-box; font: 13px system-ui, sans-serif; font-weight: 700; color: ${NAVY};
        border: 1px solid #b7c6db; border-radius: 6px; padding: 1px 6px;
      }
      #pafk-monitor :focus-visible { outline: 2px solid #2459aa; outline-offset: 1px; }

      /* Full mode: one card per account */
      #pafk-monitor .pafk-mon-card {
        display: grid; grid-template-columns: 60px minmax(0, 1fr) auto; gap: 3px 10px; align-items: center;
        padding: 8px 8px 7px 10px; background: #fff; border: 1px solid #d5deee; border-radius: 8px;
        box-shadow: inset 3px 0 0 var(--c);
      }
      #pafk-monitor .pafk-mon-card[data-me] { border-color: #8fa6d6; }
      #pafk-monitor .pafk-mon-card .pafk-mon-pic { width: 60px; height: 60px; }
      #pafk-monitor .pafk-mon-card .pafk-mon-name b { font-size: 16px; }
      #pafk-monitor .pafk-mon-status { grid-column: 2 / 4; display: flex; align-items: center; gap: 6px; min-width: 0; }
      #pafk-monitor .pafk-mon-status small { color: ${MUTED}; font-size: 11px; white-space: nowrap; }
      #pafk-monitor .pafk-mon-mon { grid-column: 2 / 4; display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 11px; color: ${MUTED}; }
      #pafk-monitor .pafk-mon-xp { grid-column: 2 / 4; display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 11px; color: ${MUTED}; }
      #pafk-monitor .pafk-mon-xp:empty { display: none; }
      #pafk-monitor .pafk-mon-xp img { width: 16px; height: 16px; }
      #pafk-monitor .pafk-mon-xplbl { font-weight: 700; color: ${NAVY}; }
      #pafk-monitor .pafk-mon-xpcell { display: inline-flex; align-items: baseline; gap: 4px; min-width: 0; white-space: nowrap; }
      #pafk-monitor .pafk-mon-xpcell + .pafk-mon-xpcell::before { content: "·"; margin-right: 2px; }
      #pafk-monitor .pafk-mon-xpcell b { font-weight: 400; font-size: 13px; color: ${NAVY}; }
      #pafk-monitor .pafk-mon-monname { font-size: 13px; color: ${NAVY}; white-space: nowrap; }
      #pafk-monitor .pafk-mon-cardfoot {
        grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 6px 10px; flex-wrap: wrap;
        margin-top: 4px; padding-top: 6px; border-top: 1px dashed #d5deee; min-height: 24px;
      }
      #pafk-monitor .pafk-mon-doing { display: flex; align-items: center; gap: 6px; min-width: 0; flex: 1 1 140px; }
      #pafk-monitor .pafk-mon-counts { display: flex; align-items: center; gap: 10px; margin-left: auto; }

      /* Compact mode: one line per account */
      #pafk-monitor .pafk-mon-row {
        display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; gap: 0 10px; align-items: center;
        padding: 4px 8px; box-shadow: inset 3px 0 0 var(--c);
      }
      #pafk-monitor .pafk-mon-row + .pafk-mon-row { border-top: 1px solid #e3e9f4; }
      #pafk-monitor .pafk-mon-row[data-me] { background: #f5f8fe; }
      #pafk-monitor .pafk-mon-row .pafk-mon-pic { width: 34px; height: 34px; border-radius: 5px; }
      #pafk-monitor .pafk-mon-row .pafk-mon-name b { font-size: 14px; }
      #pafk-monitor .pafk-mon-row .pafk-mon-name .pafk-mon-age { margin-left: auto; padding-left: 6px; }
      #pafk-monitor .pafk-mon-row .pafk-mon-foe small { display: none; }
      #pafk-monitor .pafk-mon-line { display: flex; align-items: center; gap: 5px; min-width: 0; font-size: 11px; color: ${MUTED}; white-space: nowrap; }
      #pafk-monitor .pafk-mon-line .pafk-mon-dot { width: 7px; height: 7px; border-radius: 2px; background: var(--c); flex: none; }
      #pafk-monitor .pafk-mon-line b { font-weight: 600; color: var(--c); }
      #pafk-monitor .pafk-mon-row .pafk-mon-foe-ic { --s: 22px; margin: -3px -1px; }
      #pafk-monitor .pafk-mon-row .pafk-mon-foe-n { font-size: 12px; color: ${NAVY}; }
      #pafk-monitor .pafk-mon-row .pafk-mon-counts { display: grid; grid-template-columns: auto auto; justify-items: end; gap: 0 8px; }
      #pafk-monitor .pafk-mon-row .pafk-mon-xpn { font-size: 12px; }
      #pafk-monitor .pafk-mon-afk[data-zero] { color: ${MUTED}; }
      #pafk-monitor .pafk-mon-afk[data-zero] img { opacity: .55; }
      #pafk-monitor .pafk-mon-row .pafk-mon-n { font-size: 13px; }
      #pafk-monitor .pafk-mon-row .pafk-mon-n img { width: 15px; height: 15px; }

      #pafk-monitor .pafk-mon-sound { display: flex; gap: 6px; align-items: center; }
      #pafk-monitor .pafk-mon-sound button {
        border: 1px solid #b7c6db; background: #fff; border-radius: 5px; padding: 1px 7px; font-size: 11px; color: ${NAVY};
      }
      #pafk-monitor .pafk-mon-sound button[aria-pressed="false"] { color: ${MUTED}; }
      #pafk-monitor .pafk-mon-sound button:hover { background: #e9eef8; }

      /* Daily checks: League square, raid time + donation, vote bonus */
      #pafk-monitor .pafk-mon-checks { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 4px; min-width: 0; }
      #pafk-monitor .pafk-mon-checks:empty { display: none; }
      #pafk-monitor .pafk-mon-card .pafk-mon-checks { grid-column: 1 / -1; padding-top: 6px; border-top: 1px dashed #d5deee; }
      #pafk-monitor .pafk-mon-row .pafk-mon-checks { grid-column: 2 / 4; margin-top: 2px; }
      #pafk-monitor .pafk-mon-chk {
        --k: #868e96; display: inline-flex; align-items: center; gap: 4px; height: 18px; box-sizing: border-box;
        padding: 0 6px; border-radius: 4px; border: 1px solid color-mix(in srgb, var(--k) 45%, #fff);
        background: color-mix(in srgb, var(--k) 10%, #fff); color: var(--k);
        font-size: 11px; font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; cursor: default;
      }
      #pafk-monitor .pafk-mon-chk[data-t="ok"] { --k: #2b8a3e; }
      #pafk-monitor .pafk-mon-chk[data-t="todo"] { --k: #c76a00; }
      #pafk-monitor .pafk-mon-chk[data-t="alert"] { --k: #c92a2a; background: color-mix(in srgb, var(--k) 14%, #fff); }
      #pafk-monitor .pafk-mon-chk[data-t="info"] { --k: #2459aa; }
      #pafk-monitor .pafk-mon-chk[data-t="off"] { --k: #6b7590; font-weight: 600; }
      #pafk-monitor .pafk-mon-chk[data-t="unknown"] { --k: #868e96; border-style: dashed; background: #fff; font-weight: 600; }
      #pafk-monitor .pafk-mon-sq {
        position: relative; flex: none; width: 10px; height: 10px; box-sizing: border-box;
        border: 1.5px solid currentColor; border-radius: 2px; background: #fff;
      }
      #pafk-monitor .pafk-mon-chk[data-t="unknown"] .pafk-mon-sq { border-style: dashed; }
      #pafk-monitor .pafk-mon-sq[data-on] { background: currentColor; }
      #pafk-monitor .pafk-mon-sq[data-on]::after {
        content: ""; position: absolute; left: 2px; top: 0; width: 3px; height: 5px;
        border: solid #fff; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg);
      }
    `;
    document.head.append(style);
    document.body.append(box);

    // Typing a nickname must not reach the game's hotkeys.
    for (const type of ['keydown', 'keyup', 'keypress']) {
      box.addEventListener(type, event => {
        if (event.target instanceof HTMLInputElement) event.stopPropagation();
      });
    }

    function records() {
      return store.keys()
        .filter(key => key.startsWith(PREFIX))
        .map(key => store.get(key, null))
        .filter(record => record && record.name);
    }

    function renderChip() {
      const now = Date.now();
      const all = records().sort(byName);
      dots.replaceChildren(...all.map(record => {
        const state = viewState(record, now);
        const dot = document.createElement('i');
        dot.style.background = STATES[state]?.color ?? '#868e96';
        const warn = state !== 'closed' && state !== 'stale' && (lowBalls(record) || lowPotions(record));
        if (warn) dot.dataset.warn = '';
        dot.title = `${displayName(record.name)}: ${STATES[state]?.label ?? state}${warn ? ' (pouco estoque)' : ''}`;
        return dot;
      }));
      if (!body.hidden) renderList(all, now);
    }

    function byName(a, b) {
      return displayName(a.name).localeCompare(displayName(b.name), 'pt-BR', { sensitivity: 'base' });
    }

    // ---- Pieces of a row (HTML strings; values escaped) ----
    const esc = value => String(value).replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
    const clock = ms => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    function picHtml(main) {
      const bg = main?.bg ? `background-image:url('${esc(main.bg)}');` : '';
      const tint = main?.color ? `--tc:${esc(main.color)};` : '';
      const img = main?.front ? `<img src="${esc(main.front)}" alt="" draggable="false">` : '';
      return `<span class="pafk-mon-pic" style="${tint}${bg}" title="${esc(main ? `${main.name} Nv. ${main.level}` : '')}">${img}</span>`;
    }

    function foeHtml(foe) {
      if (!foe) return '';
      const icon = foe.dex
        ? `<i class="pafk-mon-foe-ic" style="background-image:url('${IMG.icon(foe.dex)}')" aria-hidden="true"></i>` : '';
      return `<span class="pafk-mon-foe" title="Pokémon selvagem na tela">${icon}`
        + `<span class="pafk-mon-foe-n">${esc(foe.name)}</span>${foe.level ? `<small>Nv. ${foe.level}</small>` : ''}</span>`;
    }

    // What the account is doing, besides the state name.
    function doingHtml(record, state, compact) {
      if (state === 'closed') return `<span class="pafk-mon-muted">Fechada às ${clock(record.at)}</span>`;
      if (state === 'stale') return `<span class="pafk-mon-muted">Última leitura às ${clock(record.at)}</span>`;
      if ((state === 'hunting' || state === 'fishing') && record.foe) return foeHtml(record.foe);
      if (state === 'hunting' || state === 'fishing') return '<span class="pafk-mon-muted">Procurando selvagens…</span>';
      if (state === 'battle') return '<span>Luta em andamento</span>';
      if (state === 'out') return '<span class="pafk-mon-muted">Na tela de entrada</span>';
      return compact ? '' : '<span class="pafk-mon-muted">Sem caçar nem lutar</span>';
    }

    function countsHtml(record, withMoney) {
      const ballList = (record.balls ?? []).filter(ball => ball.id !== AFK_BALL && (ball.n > 0 || ball.auto))
        .map(ball => `${ball.label}: ${fmt(ball.n)}${ball.auto ? ' (captura automática)' : ''}`).join('\n');
      const potionList = (record.potions ?? []).map(potion => `${potion.label}: ${fmt(potion.n)}`).join('\n');
      const cell = (img, n, unit, title, low) => `<span class="pafk-mon-n" title="${esc(title)}"${low ? ' data-low' : ''}>`
        + `<img src="${img}" alt="" draggable="false">${low ? '⚠' : ''}${n}<span class="pafk-mon-sr"> ${unit}</span></span>`;
      const balls = cell(IMG.ball, fmt(record.ballsTotal), 'bolas', ballList || 'Sem bolas', lowBalls(record));
      const potions = record.potionsTotal === null
        ? cell(IMG.potion, '?', 'poções', 'O HUD desta conta não mostra as poções; abra a Bolsa uma vez.', false)
        : cell(IMG.potion, fmt(record.potionsTotal), 'poções', potionList, lowPotions(record));
      const money = withMoney && record.money ? `<span class="pafk-mon-money pafk-mon-pixel" title="Dinheiro">₽${fmt(record.money)}</span>` : '';
      const afk = record.afkBalls === null || record.afkBalls === undefined ? ''
        : cell(IMG.afk, fmt(record.afkBalls), 'AFK Balls', 'AFK Ball (separada das outras bolas; costuma ser usada nos shinies)', false)
          .replace('class="pafk-mon-n"', `class="pafk-mon-n pafk-mon-afk"${record.afkBalls ? '' : ' data-zero'}`);
      return `${balls}${potions}${afk}${money}`;
    }

    const nfc = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
    function eta(xp) {
      if (!xp?.rate || xp.max === null || xp.cur === null) return '';
      const minutes = Math.ceil((xp.max - xp.cur) / xp.rate * 60);
      if (minutes > 99 * 60) return '';
      const time = minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
      return `próximo nível em ~${time}`;
    }
    // One XP rate: "348 mil/h", "medindo…" or "—" (old record).
    function rateText(xp, live) {
      if (!xp) return '—';
      if (!live) return '—';
      return xp.rate === null ? 'medindo…' : `${nfc.format(xp.rate)}/h`;
    }
    function rateTitle(label, xp, live) {
      if (!xp) return `${label}: sem dados`;
      const parts = [`${label}: ${live && xp.rate !== null ? `${fmt(xp.rate)} XP/h nos últimos 10 min` : 'XP/h ainda sem medida'}`];
      if (xp.max !== null) parts.push(`${fmt(xp.cur)} / ${fmt(xp.max)} XP neste nível`);
      const next = live ? eta(xp) : '';
      if (next) parts.push(next);
      return parts.join('\n');
    }

    function xpHtml(record, state, compact) {
      const live = state !== 'stale' && state !== 'closed' && state !== 'out';
      const trainer = record.xp?.trainer;
      const mon = record.xp?.mon;
      if (!trainer && !mon) return '';
      const icon = `<img src="${IMG.xp}" alt="" draggable="false">`;
      if (compact) {
        const title = [rateTitle('Treinador', trainer, live), rateTitle(record.main?.name ?? 'Pokémon', mon, live)].join('\n\n');
        return `<span class="pafk-mon-n pafk-mon-xpn" title="${esc(title)}">${icon}${esc(rateText(trainer, live))}<span class="pafk-mon-sr"> XP do treinador</span></span>`;
      }
      const cell = (label, xp) => `<span class="pafk-mon-xpcell" title="${esc(rateTitle(label, xp, live))}">`
        + `<span>${esc(label)}</span><b class="pafk-mon-pixel">${esc(rateText(xp, live))}</b></span>`;
      return `${icon}<span class="pafk-mon-xplbl">XP/h</span>${cell('Treinador', trainer)}${cell(record.main?.name ?? 'Pokémon', mon)}`;
    }

    function hpHtml(main) {
      if (!main) return '';
      const name = `<span class="pafk-mon-monname">${esc(main.name)}</span><span>Nv. ${main.level}</span>`;
      if (main.hp === null || !main.hpMax) return name;
      const ratio = Math.max(0, Math.min(1, main.hp / main.hpMax));
      const level = ratio <= 0.2 ? ' data-low' : ratio <= 0.5 ? ' data-mid' : '';
      return `${name}<span class="pafk-mon-hp" title="HP ${main.hp}/${main.hpMax}"><i${level} style="width:${Math.round(ratio * 100)}%"></i></span>`
        + `<span>${main.hp}/${main.hpMax}</span>`;
    }

    // Daily checks line. Tones: ok (done or active), todo (still to do today), alert (act now),
    // info (scheduled), off (nothing to do) and unknown (not seen yet). Each always has a word.
    const leftText = ms => (ms >= 3600 * 1000 ? `${Math.ceil(ms / 3600 / 1000)} h` : `${Math.max(1, Math.ceil(ms / 60 / 1000))} min`);
    const seenText = ms => `visto ${ago(Date.now() - ms)} (${new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })})`;

    function checkPill(tone, html, title, extra = '') {
      return `<span class="pafk-mon-chk" data-t="${tone}" title="${esc(title)}">${extra}${html}</span>`;
    }

    function leagueCheck(league, day) {
      const box = on => `<i class="pafk-mon-sq"${on ? ' data-on' : ''} aria-hidden="true"></i>`;
      if (!league) {
        return checkPill('unknown', 'Liga ?', 'Liga Indigo: ainda não vista nesta conta.\nAbra Mecânicas → Indigo Plateau uma vez.', box(false));
      }
      const when = seenText(league.seen);
      if (league.locked) return checkPill('off', 'Liga', `Liga Indigo bloqueada (faltam insígnias).\n${when}`, box(false));
      if (league.done && league.day === day) {
        return checkPill('ok', 'Liga', `Liga Indigo vencida hoje (${league.label}).\n${when}`, box(true));
      }
      const why = league.done ? 'Vencida em outro dia; o dia virou à meia-noite de Brasília.' : `Aberta (${league.label}).`;
      return checkPill('todo', 'Liga', `Liga Indigo: ainda não vencida hoje.\n${why}\n${when}`, box(false));
    }

    function raidCheck(checksOf, day, now) {
      const { raid, donor, raidWonAt } = checksOf;
      const parts = [];
      let tone = 'unknown';
      let label = 'Raid ?';
      const today = raid?.day === day ? raid : null;
      if (!raid) parts.push('Raid da guilda: ainda não vista nesta conta. Abra a Guilda uma vez.');
      else if (!today) parts.push('Horário de hoje ainda não visto. Abra a Guilda.', `Última leitura: ${seenText(raid.seen)}`);
      else {
        const boss = today.boss ? ` (${today.boss})` : '';
        const at = today.time ? Date.parse(`${day}T${today.time.padStart(5, '0')}:00-03:00`) : null;
        if (today.status === 'won') [tone, label] = ['ok', 'Raid ✓'];
        else if (today.status === 'lost') [tone, label] = ['off', 'Raid ✗'];
        else if (today.status === 'locked') [tone, label] = ['off', 'Raid trancada'];
        else if (today.status === 'live') [tone, label] = ['alert', 'Raid agora'];
        else if (today.status === 'lobby') [tone, label] = ['alert', `Toca ${today.time ?? 'aberta'}`];
        else if (today.status === 'set') {
          // The last half hour before the raid counts as "now".
          [tone, label] = [at && now >= at - 30 * 60 * 1000 ? 'alert' : 'info', `Raid ${today.time}`];
        } else [tone, label] = ['off', 'Raid sem horário'];
        const what = { won: 'derrotado hoje', lost: 'resistiu hoje', locked: 'trancada', live: 'em luta agora',
          lobby: 'a Toca está aberta', set: `hoje às ${today.time}`, none: 'sem horário ainda' }[today.status];
        parts.push(`Raid da guilda${boss}: ${what}.`);
        if (today.going !== null) parts.push(today.going ? 'Você marcou que vai.' : 'Você não marcou que vai.');
        parts.push(seenText(today.seen));
      }

      // Donation only matters while the raid is still ahead.
      let gift = '';
      const ahead = !today || ['set', 'lobby', 'none', 'live'].includes(today.status);
      if (ahead && donor) {
        const valid = donor.seen > (raidWonAt ?? 0);
        if (donor.freeDay === day) gift = checkPill('ok', 'grátis', 'Hoje a raid é grátis: todo membro entra na Toca.');
        else if (!donor.need) {
          gift = donor.in && valid ? checkPill('ok', 'doou', 'Você está na lista de contribuidores (a guilda não exige).') : '';
        } else if (!valid) gift = checkPill('unknown', 'doação ?', `Uma raid foi vencida depois da última leitura e a lista recomeçou.\nAbra a aba Raid da guilda.\n${seenText(donor.seen)}`);
        else if (donor.in) gift = checkPill('ok', 'doou', `Na lista de contribuidores: pode entrar na Toca.\n${seenText(donor.seen)}`);
        else gift = checkPill('alert', 'doar', `Só quem contribuiu entra na Toca: ponha pelo menos 1 Baú na caixa.\n${seenText(donor.seen)}`);
      } else if (ahead && raid) {
        gift = checkPill('unknown', 'doação ?', 'Abra a aba Raid da guilda para ver se você está entre os contribuidores.');
      }
      return checkPill(tone, esc(label), parts.join('\n')) + gift;
    }

    function voteCheck(vote, now) {
      if (!vote) return '';
      const pct = vote.pct ? `+${vote.pct}%` : 'XP';
      const when = seenText(vote.seen);
      if (vote.on && (!vote.until || vote.until > now)) {
        const left = vote.until ? leftText(vote.until - now) : '';
        return checkPill('ok', `${pct}${left ? ` ${left}` : ''}`, `Bônus do voto ativo${left ? `: faltam até ${left}` : ''}.\n${vote.label}\n${when}`);
      }
      if (vote.ready || (vote.nextAt && vote.nextAt <= now) || (vote.on && vote.until <= now)) {
        return checkPill('todo', `Votar ${pct}`, `Voto no TopIdle disponível (menu do treinador).\n${when}`);
      }
      const left = vote.nextAt ? ` ${leftText(vote.nextAt - now)}` : '';
      return checkPill('off', `Voto${left}`, `${vote.label}\n${when}`);
    }

    function checksHtml(record, now) {
      const checksOf = record.checks;
      if (!checksOf) return '';
      const day = gameDay(now);
      return leagueCheck(checksOf.league, day) + raidCheck(checksOf, day, now) + voteCheck(checksOf.vote, now);
    }

    function setHtml(element, html) {
      if (element && element.dataset.html !== html) {
        element.dataset.html = html;
        element.innerHTML = html;
      }
    }

    // ---- Rows ----
    // Rows are kept per account and updated in place, so the buttons keep working while the
    // numbers change every second.
    const rows = new Map();
    let shownMode = null;
    let editing = null;
    const mode = () => (store.get(COMPACT_KEY, SHORT_SCREEN.matches) ? 'compact' : 'full');

    function makeRow(name, compact) {
      const item = document.createElement('li');
      if (compact) {
        item.className = 'pafk-mon-row';
        item.innerHTML = `
          <span data-f="pic"></span>
          <div style="min-width: 0">
            <div class="pafk-mon-name"><b data-f="name"></b><small data-f="sub"></small><span class="pafk-mon-age" data-f="age"></span></div>
            <div class="pafk-mon-line" data-f="line"></div>
          </div>
          <div class="pafk-mon-counts" data-f="counts"></div>
          <div class="pafk-mon-checks" data-f="checks"></div>`;
        return item;
      }
      item.className = 'pafk-mon-card';
      item.innerHTML = `
        <span data-f="pic" style="grid-row: 1 / 5; align-self: start"></span>
        <div class="pafk-mon-name"><b data-f="name"></b><small data-f="sub"></small></div>
        <div class="pafk-mon-meta">
          <span class="pafk-mon-age" data-f="age"></span>
          <button type="button" data-mon-rename title="Dar um apelido" aria-label="Dar um apelido a ${esc(name)}">✎</button>
          <button type="button" data-mon-forget title="Tirar da lista (volta quando a aba da conta atualizar)" aria-label="Tirar ${esc(name)} da lista">✕</button>
        </div>
        <div class="pafk-mon-status" data-f="status"></div>
        <div class="pafk-mon-mon" data-f="mon"></div>
        <div class="pafk-mon-xp" data-f="xp"></div>
        <div class="pafk-mon-cardfoot">
          <div class="pafk-mon-doing" data-f="doing"></div>
          <div class="pafk-mon-counts" data-f="counts"></div>
        </div>
        <div class="pafk-mon-checks" data-f="checks"></div>`;
      $('[data-mon-rename]', item).addEventListener('click', () => startRename(item, name));
      $('[data-mon-forget]', item).addEventListener('click', () => {
        store.del(PREFIX + name);
        if (name === myName) lastSaved = '';
        rows.delete(name);
        item.remove();
        renderChip();
      });
      return item;
    }

    function renderList(all, now) {
      const current = mode();
      if (current !== shownMode) {
        shownMode = current;
        box.dataset.mode = current;
        rows.clear();
        list.replaceChildren();
        for (const button of $$('[data-mon-mode]', box)) {
          button.setAttribute('aria-pressed', String(button.dataset.monMode === current));
        }
      }
      const compact = current === 'compact';
      empty.hidden = all.length > 0;
      countEl.textContent = all.length ? `(${all.length})` : '';
      const allNicks = nicks();
      const seen = new Set();
      all.forEach((record, index) => {
        seen.add(record.name);
        let item = rows.get(record.name);
        if (!item) {
          item = makeRow(record.name, compact);
          rows.set(record.name, item);
        }
        if (list.children[index] !== item) list.insertBefore(item, list.children[index] ?? null);
        const state = viewState(record, now);
        const info = STATES[state] ?? STATES.stale;
        item.dataset.state = state;
        item.style.setProperty('--c', info.color);
        item.toggleAttribute('data-me', record.name === myName);

        const nick = allNicks[record.name];
        if (editing !== record.name) {
          $('[data-f="name"]', item).textContent = nick || record.name;
          $('[data-f="sub"]', item).textContent = [nick ? record.name : '', record.name === myName ? 'esta aba' : '']
            .filter(Boolean).join(' · ');
        }
        setHtml($('[data-f="pic"]', item), picHtml(record.main));
        const age = $('[data-f="age"]', item);
        age.textContent = ago(now - record.at);
        age.title = `Última leitura: ${new Date(record.at).toLocaleString('pt-BR')}`;
        const since = state !== 'closed' && state !== 'stale' && record.since ? ago(now - record.since) : '';
        setHtml($('[data-f="counts"]', item), countsHtml(record, !compact) + (compact ? xpHtml(record, state, true) : ''));
        setHtml($('[data-f="checks"]', item), checksHtml(record, now));

        if (compact) {
          const doing = doingHtml(record, state, true);
          setHtml($('[data-f="line"]', item), `<i class="pafk-mon-dot"></i><b>${esc(info.label)}</b>`
            + (doing ? ` · ${doing}` : since ? ` · ${esc(since)}` : ''));
          return;
        }
        setHtml($('[data-f="status"]', item), `<span class="pafk-mon-pill"><i></i>${esc(info.label)}</span>`
          + (since ? `<small>${esc(since)}</small>` : ''));
        setHtml($('[data-f="mon"]', item), hpHtml(record.main));
        setHtml($('[data-f="xp"]', item), xpHtml(record, state, false));
        setHtml($('[data-f="doing"]', item), doingHtml(record, state, false));
      });
      for (const [name, item] of rows) {
        if (!seen.has(name)) {
          rows.delete(name);
          item.remove();
        }
      }
    }

    for (const button of $$('[data-mon-mode]', box)) {
      button.addEventListener('click', () => {
        store.set(COMPACT_KEY, button.dataset.monMode === 'compact');
        renderChip();
      });
    }

    const soundButton = $('[data-mon-sound]', box);
    function showSound() {
      const on = soundOn();
      soundButton.textContent = on ? '🔔 Som 5 min antes da raid: ligado' : '🔕 Som 5 min antes da raid: desligado';
      soundButton.setAttribute('aria-pressed', String(on));
    }
    soundButton.addEventListener('click', () => {
      store.set(SOUND_KEY, !soundOn());
      showSound();
    });
    $('[data-mon-sound-test]', box).addEventListener('click', () => {
      unlockAudio();
      // resume() may take a moment right after the click.
      if (!playAlarm()) setTimeout(playAlarm, 150);
    });
    showSound();

    function startRename(item, name) {
      editing = name;
      const target = $('.pafk-mon-name', item);
      const input = document.createElement('input');
      input.value = nicks()[name] ?? '';
      input.placeholder = name;
      input.maxLength = 24;
      input.setAttribute('aria-label', `Apelido de ${name} (vazio volta ao nome da conta)`);
      for (const child of target.children) child.hidden = true;
      target.append(input);
      input.focus();
      input.select();
      let done = false;
      const finish = keep => {
        if (done) return;
        done = true;
        input.remove();
        for (const child of target.children) child.hidden = false;
        if (keep) {
          const all = nicks();
          const value = input.value.trim();
          if (value) all[name] = value;
          else delete all[name];
          store.set(NICKS_KEY, all);
        }
        editing = null;
        tick();
      };
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter') finish(true);
        if (event.key === 'Escape') finish(false);
      });
      input.addEventListener('blur', () => finish(true));
    }

    // Changes from other tabs: listen to each account key as it appears.
    const listening = new Set();
    function listen() {
      if (typeof GM_addValueChangeListener !== 'function') return;
      for (const key of [NICKS_KEY, ...store.keys().filter(key => key.startsWith(PREFIX))]) {
        if (listening.has(key)) continue;
        listening.add(key);
        GM_addValueChangeListener(key, (_key, _old, _value, remote) => {
          if (!remote) return;
          if (key === NICKS_KEY && me) {
            wantedTitle = titleFor(me);
            wantedIcon = iconFor(me.state, displayName(me.name));
            applyTab();
          }
          renderChip();
        });
      }
    }
    listen();
    setInterval(listen, 5000);
    // While the panel is open, refresh the ages every second.
    setInterval(() => {
      if (!body.hidden) renderChip();
    }, 1000);

    // ---- Opening, position and dragging ----
    function setOpen(open) {
      body.hidden = !open;
      $('.pafk-mon-chip', box).setAttribute('aria-expanded', String(open));
      try {
        localStorage.setItem(OPEN_STORAGE, open ? '1' : '0');
      } catch {
        // Remembered for this page only.
      }
      if (open) renderChip();
    }

    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(POSITION_STORAGE) ?? 'null');
    } catch {
      saved = null;
    }
    function clampPosition({ right, top }) {
      const width = $('.pafk-mon-chip', box).offsetWidth || 90;
      return {
        right: Math.min(Math.max(0, right), Math.max(0, innerWidth - width)),
        top: Math.min(Math.max(0, top), Math.max(0, innerHeight - 40)),
      };
    }
    // Until dragged, it sits left of the game's AUTO button, over the map (the column under AUTO
    // holds the quick actions and the XP boost).
    function placeBox() {
      let position = saved ? clampPosition(saved) : null;
      if (!position) {
        const auto = $('.hud.world-hud .hud-auto-toggle')?.getBoundingClientRect();
        position = auto && auto.width > 0
          ? { top: Math.round(auto.top), right: Math.round(innerWidth - auto.left + 8) }
          : { top: 72, right: 170 };
      }
      box.style.top = `${position.top}px`;
      box.style.right = `${position.right}px`;
    }
    placeBox();
    setInterval(placeBox, 1000);
    addEventListener('resize', placeBox);

    let dragged = false;
    for (const handle of $$('.pafk-mon-chip, .pafk-mon-body > header', box)) {
      handle.addEventListener('pointerdown', event => {
        // Buttons inside the header (mode, close) are not drag handles; pointer capture would eat their click.
        if (event.button !== 0 || (event.target.closest('button') && event.target.closest('button') !== handle)) return;
        const start = { x: event.clientX, y: event.clientY };
        const origin = { right: parseFloat(box.style.right) || 0, top: parseFloat(box.style.top) || 0 };
        let moving = false;
        dragged = false;
        handle.setPointerCapture(event.pointerId);
        const move = moveEvent => {
          const dx = moveEvent.clientX - start.x;
          const dy = moveEvent.clientY - start.y;
          if (!moving && Math.hypot(dx, dy) < 5) return;
          moving = true;
          box.dataset.dragging = '';
          saved = clampPosition({ right: origin.right - dx, top: origin.top + dy });
          placeBox();
        };
        const end = () => {
          handle.removeEventListener('pointermove', move);
          handle.removeEventListener('pointerup', end);
          handle.removeEventListener('pointercancel', end);
          delete box.dataset.dragging;
          if (!moving) return;
          dragged = true;
          try {
            localStorage.setItem(POSITION_STORAGE, JSON.stringify(saved));
          } catch {
            // The position lasts only for this page.
          }
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', end);
        handle.addEventListener('pointercancel', end);
      });
    }
    $('.pafk-mon-body > header', box).addEventListener('dblclick', () => {
      saved = null;
      try {
        localStorage.removeItem(POSITION_STORAGE);
      } catch {
        // Nothing to forget.
      }
      placeBox();
    });
    for (const toggle of $$('[data-mon-toggle]', box)) {
      toggle.addEventListener('click', () => {
        if (dragged) {
          dragged = false;
          return;
        }
        setOpen(body.hidden);
      });
    }
    try {
      if (localStorage.getItem(OPEN_STORAGE) === '1') setOpen(true);
    } catch {
      // Starts closed.
    }

    // Menu of the userscript manager: nickname for this tab's account.
    if (typeof GM_registerMenuCommand === 'function') {
      GM_registerMenuCommand('Dar um apelido a esta conta', () => {
        if (!myName) {
          alert('Entre no jogo primeiro para o script saber qual é a conta.');
          return;
        }
        const value = prompt(`Apelido para ${myName} (vazio volta ao nome da conta):`, nicks()[myName] ?? '');
        if (value === null) return;
        const all = nicks();
        if (value.trim()) all[myName] = value.trim().slice(0, 24);
        else delete all[myName];
        store.set(NICKS_KEY, all);
        tick();
      });
      GM_registerMenuCommand('Mostrar ou esconder o painel de contas', () => setOpen(body.hidden));
    }

    tick();
  })();

  if (moduleEnabled('obs')) (() => {
    // ==== src/obs.js ====
    // ---- Widget do OBS ----
    // Sends this tab's account to the OBS widget (obs-widget/widget.html), shown on stream by an OBS
    // browser source. Only reads the page: the HUD and the game's own hunt analyzer ("ANÁLISE DA
    // CAÇA", which must stay open for kills, shinies and session time). Adds nothing to the page.
    // How the data travels: see "Sending" below.
    //
    // Totals per hunt (time, kills, captures, shinies seen and caught, AFK Balls) add up across
    // analyzer sessions: each reading adds what changed since the last one, and a session that
    // restarted (its clock or kills went down) counts from zero. Kept in the manager's storage
    // (obs:hunts:<account>), so they survive reloads and new sessions.
    //
    // Balls on the hunt's shiny from before the module counted (pedido do usuário, 2026-12-03): read
    // from the game's "Gerenciar captura" window, tab "Bolas lançadas em shinies", whenever it is open
    // (see readCapman), and kept per species in obs:capman:<account>.
    const OBS_PORT_KEY = 'obs:port';
    const OBS_DEFAULT_PORT = 8790;
    const SEND_EVERY = 2000;
    const HEARTBEAT_MS = 10000;
    const SHINY_WAIT = 30 * 1000;     // a shiny seen and not caught in this time escaped
    const MAX_EVENTS = 12;
    const GAP_LIMIT = 30 * 1000;      // longest wall-clock step counted while the analyzer is closed

    const hasStore = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
    const memory = new Map();
    const store = {
      get: (key, fallback) => (hasStore ? GM_getValue(key, fallback) : memory.has(key) ? memory.get(key) : fallback),
      set: (key, value) => (hasStore ? GM_setValue(key, value) : memory.set(key, value)),
    };
    const port = () => Number(store.get(OBS_PORT_KEY, OBS_DEFAULT_PORT)) || OBS_DEFAULT_PORT;

    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
    const text = element => element?.textContent.replace(/\s+/g, ' ').trim() ?? '';

    // "129.656" → 129656; "1,2 mil" → 1200; "3,4 mi" → 3400000; "—" → null.
    function parseNum(value) {
      const raw = String(value ?? '').trim();
      const match = raw.match(/(-?[\d.]+(?:,\d+)?)\s*(mil|mi|bi)?/i);
      if (!match) return null;
      const unit = (match[2] ?? '').toLowerCase();
      const number = Number(match[1].replace(/\./g, '').replace(',', '.'));
      const scale = { mil: 1e3, mi: 1e6, bi: 1e9 }[unit] ?? 1;
      return Number.isFinite(number) ? Math.round(number * scale) : null;
    }

    // "44:46:17", "67:53:22", "12:04" or "1d 03:12:11" → ms.
    function parseClock(value) {
      const raw = String(value ?? '');
      const days = Number(raw.match(/(\d+)\s*d/i)?.[1] ?? 0);
      const parts = (raw.replace(/\d+\s*d/i, '').match(/\d+(?::\d+)+/)?.[0] ?? '').split(':').map(Number);
      if (!parts.length || parts.some(Number.isNaN)) return null;
      while (parts.length < 3) parts.unshift(0);
      const [h, m, s] = parts.slice(-3);
      return (((days * 24 + h) * 60 + m) * 60 + s) * 1000;
    }

    const nameKey = value => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toUpperCase().replace(/[^A-Z0-9♀♂]/g, '');
    let dexByName = null;
    function dexOf(name) {
      if (!dexByName) {
        dexByName = new Map();
        DEX.forEach((entry, dex) => {
          if (entry) dexByName.set(nameKey(entry.split(':')[0]), dex);
        });
      }
      const direct = dexByName.get(nameKey(name));
      if (direct) return direct;
      // Hunt names like "Scyther" or "Larvitar (caverna)": try each word.
      for (const word of String(name ?? '').split(/[\s()·,/-]+/)) {
        const dex = dexByName.get(nameKey(word));
        if (dex) return dex;
      }
      return null;
    }
    const speciesName = dex => (DEX[dex] ?? '').split(':')[0] || null;

    // Sprite path in the HUD: /assets/mon/front/248.png, 248s.png (shiny), 3-mega.png…
    function spriteInfo(src) {
      const match = String(src ?? '').match(/\/mon\/front\/(\d+)(s?)(?:-([a-z0-9-]+?))?(s?)\.png/i);
      if (!match) return null;
      return { dex: Number(match[1]), shiny: Boolean(match[2] || match[4]), form: match[3] || null };
    }

    function isOn(button) {
      if (!button || button.hidden) return false;
      return button.classList.contains('on') || button.getAttribute('aria-pressed') === 'true'
        || /^parar/i.test(button.getAttribute('aria-label') ?? '');
    }

    function readHud() {
      const hud = $('.hud.world-hud');
      const name = text($('.hud-trainer-name [translate="no"]')) || text($('.hud-trainer-name'));
      if (!hud || !name) return null;
      const active = $('button.hud-active-button');
      const label = active?.getAttribute('aria-label')?.match(/Resumo de (.+), nível (\d+)/i);
      const front = $('.hud-mon-portrait img.front', active ?? document)?.getAttribute('src') ?? null;
      const sprite = spriteInfo(front);
      const hp = text($('.hud-hp-numbers')).match(/(\d+)\s*\/\s*(\d+)/);
      const afk = $('.capture-ball[data-capture-ball="afk-ball"] span');
      let state = 'idle';
      if ($('.in-arena') || $('.ah-result[data-result]')) state = 'battle';
      else if (isOn($('.hud-act.hunt[data-act="hunt"]')) || hud.classList.contains('hunting')) state = 'hunting';
      const foeBox = $('.gba-healthbox.opponent');
      const foe = foeBox ? ($('.name', foeBox)?.getAttribute('title') || text($('.name', foeBox))) : '';
      return {
        name,
        state,
        afk: afk ? parseNum(text(afk)) : null,
        foeDex: foe ? dexOf(foe) : null,
        hunter: label ? {
          name: label[1].charAt(0) + label[1].slice(1).toLowerCase(),
          level: Number(label[2]),
          dex: sprite?.dex ?? dexOf(label[1]),
          shiny: sprite?.shiny ?? false,
          form: sprite?.form ?? null,
          front,
          hp: hp ? Number(hp[1]) : null,
          hpMax: hp ? Number(hp[2]) : null,
          color: $('.hud-mon-portrait', active ?? document)?.style.getPropertyValue('--tc').trim() || null,
        } : null,
      };
    }

    // The game's hunt analyzer, only while its pane is open.
    function readAnalyzer() {
      const pane = $('.ha-pane');
      if (!pane || pane.hidden) return null;
      const where = $('.ha-where', pane);
      const place = where?.getAttribute('title') || text(where);
      const ms = parseClock(text($('[data-ha-clock]', pane)));
      if (!place || ms === null) return null;
      const titled = prefix => parseNum($(`[title^="${prefix}"]`, pane)?.getAttribute('title')?.slice(prefix.length));
      const kills = parseNum($('.ha-kills', pane)?.getAttribute('title')) ?? titled('Abates: ');
      const caps = parseNum($('.ha-catches', pane)?.getAttribute('title')) ?? titled('Capturas: ');
      // "Shiny: 69 vistos · 54 capturados" ("—" when not measured). Missing when the block is folded.
      const shinyTitle = $('.ha-shiny', pane)?.getAttribute('title') ?? '';
      const seen = shinyTitle ? parseNum(shinyTitle.match(/Shiny:\s*([^·]+)vistos/i)?.[1]) : null;
      const caught = shinyTitle ? parseNum(shinyTitle.match(/·\s*([^·]+)capturados/i)?.[1]) : null;
      // Shinies caught this session by species: "3 × Larvitar ★ · ₽…" in "Capturas da sessão".
      const shinyCaps = {};
      for (const row of $$('[data-ha-cap$="s"]', pane)) {
        const dex = Number(row.dataset.haCap.replace(/s$/, ''));
        const n = parseNum(row.getAttribute('title')?.split('×')[0]);
        if (dex && n) shinyCaps[dex] = n;
      }
      const rate = who => text($(`[data-ha-xp="${who}"] .ha-xp-rate b`, pane)) || null;
      return {
        place,
        hunting: $('.ha-state', pane)?.classList.contains('on') ?? null,
        ms,
        kills,
        caps,
        seen,
        caught,
        shinyBlock: Boolean(shinyTitle),
        shinyCaps,
        net: text($('.ha-profit-main strong', pane)) || null,
        netH: text($('.ha-profit-rate b', pane)) || null,
        xpMonH: rate('mon'),
        xpTrainerH: rate('trainer'),
      };
    }

    const blankHunt = now => ({ ms: 0, kills: 0, caps: 0, seen: 0, caught: 0, afk: 0, since: now, lastShinyAt: null, shinyCaps: {} });
    const ZERO = { ms: 0, kills: 0, caps: 0, seen: 0, caught: 0, shinyCaps: {} };
    const plus = (a, b) => Math.max(0, (a ?? 0) - (b ?? 0));

    let account = null;
    let hunts = {};
    let prev = {};
    let events = [];
    let capman = {};

    function load(name) {
      account = name;
      hunts = store.get(`obs:hunts:${name}`, {}) || {};
      prev = store.get(`obs:prev:${name}`, {}) || {};
      events = store.get(`obs:events:${name}`, []) || [];
      capman = store.get(`obs:capman:${name}`, {}) || {};
    }
    function persist() {
      store.set(`obs:hunts:${account}`, hunts);
      store.set(`obs:prev:${account}`, prev);
      store.set(`obs:events:${account}`, events);
      store.set(`obs:capman:${account}`, capman);
    }

    // ---- Gerenciar captura: balls thrown at each species' shiny, counted by the game's server ----
    // Read from the window (main-*.js, functions a4e/VAe, read on 2026-12-03) only while it is open on
    // the tab "Bolas lançadas em shinies" (.cmg.is-shiny):
    // - the list: one row per species, button.cmg-tr.shiny[data-cmg-dex], the exact total in the title
    //   of .cmg-total and "Capturado" (.cmg-pill.ok) if a shiny of it was ever caught. 25 per page;
    //   only the rows on screen are read.
    // - a species' detail (needs a calculator from Celadon): "Falhas desde a última captura shiny",
    //   the balls since the last shiny caught (the list's total counts every capture since 28/10/2026).
    // Balls thrown later are added from the HUD's AFK Ball count while hunting that species (extra),
    // until the window is read again. A capture of that shiny starts the count over.
    function readCapman() {
      const root = $('.cmg.is-shiny');
      if (!root) return null;
      const found = {};
      for (const row of $$('button.cmg-tr.shiny[data-cmg-dex]', root)) {
        const dex = Number(row.dataset.cmgDex);
        const thrown = parseNum($('.cmg-total', row)?.getAttribute('title'));
        if (dex > 0 && thrown !== null) found[dex] = { thrown, caught: Boolean($('.cmg-pill.ok', row)), run: null };
      }
      const hero = $('.cmg-calc-hero.shiny', root);
      const dex = hero ? Number(text($('.cmg-calc-number', hero)).replace('#', '')) : 0;
      if (dex > 0) {
        const metric = label => {
          const box = $$('.cmg-calc-metric', root).find(el => text($('.cmg-metric-label', el)) === label);
          return box ? parseNum(text($('strong', box))) : null; // "Indisponível" → null
        };
        const thrown = metric('Bolas lançadas');
        const caught = metric('Capturados');
        if (thrown !== null) found[dex] = { thrown, caught: caught === null ? null : caught > 0, run: metric('Falhas desde a última captura shiny') };
      }
      return Object.keys(found).length ? found : null;
    }

    function mergeCapman(found, now) {
      let changed = false;
      for (const [dex, read] of Object.entries(found)) {
        const old = capman[dex];
        const caught = read.caught ?? old?.caught ?? false;
        // The list has no streak: keep the one read in the detail, moved by the balls thrown since.
        let run = read.run;
        if (run === null && old?.run !== null && old?.run !== undefined && old.caught === caught && read.thrown >= old.thrown) {
          run = old.run + (read.thrown - old.thrown);
        }
        const next = { thrown: read.thrown, caught, run: run ?? null, extra: 0, at: now };
        if (!old || old.thrown !== next.thrown || old.caught !== next.caught || old.run !== next.run || old.extra) {
          capman[dex] = next;
          changed = true;
        } else {
          old.at = now;
        }
      }
      return changed;
    }

    // What the widget shows for the hunt's shiny: balls since the last one caught (all of them if
    // never caught), or the total when the streak is unknown.
    function targetBalls(dex) {
      const entry = dex ? capman[dex] : null;
      if (!entry) return null;
      const streak = entry.caught ? entry.run : entry.thrown;
      const known = streak !== null && streak !== undefined;
      return {
        balls: (known ? streak : entry.thrown) + (entry.extra ?? 0),
        streak: known, caught: Boolean(entry.caught), estimated: (entry.extra ?? 0) > 0, at: entry.at,
      };
    }

    function addEvent(event) {
      events.push(event);
      if (events.length > MAX_EVENTS) events = events.slice(-MAX_EVENTS);
    }

    function update(hud, an, now) {
      let changed = false;
      const place = an?.place ?? prev.place ?? null;
      if (place && place !== prev.place) {
        prev.place = place;
        changed = true;
      }
      const hunt = place ? (hunts[place] ??= blankHunt(now)) : null;
      hunt && (hunt.shinyCaps ??= {});

      // AFK Balls: the HUD count going down (buying more only goes up).
      if (hud.afk !== null) {
        if (hunt && prev.afkHud !== undefined && prev.afkHud !== null && hud.afk < prev.afkHud) {
          hunt.afk += prev.afkHud - hud.afk;
          const target = capman[dexOf(place)];
          if (target) target.extra = (target.extra ?? 0) + prev.afkHud - hud.afk;
          changed = true;
        }
        prev.afkHud = hud.afk;
      }

      if (an && hunt) {
        const last = prev.session;
        const restarted = !last || an.ms + 5000 < last.ms || (an.kills ?? 0) < (last.kills ?? 0)
          || (an.caps ?? 0) < (last.caps ?? 0);
        const base = restarted ? ZERO : last;
        const dMs = Math.max(0, plus(an.ms, base.ms) - (prev.gap ?? 0));
        const d = {
          kills: plus(an.kills, base.kills),
          caps: plus(an.caps, base.caps),
          // Shinies only when the "Atividade da sessão" block is open; otherwise keep the old count.
          seen: an.seen === null ? 0 : plus(an.seen, restarted ? 0 : base.seen),
          caught: an.caught === null ? 0 : plus(an.caught, restarted ? 0 : base.caught),
        };
        hunt.ms += dMs;
        hunt.kills += d.kills;
        hunt.caps += d.caps;
        hunt.seen += d.seen;
        hunt.caught += d.caught;
        const caughtSpecies = [];
        for (const [dex, n] of Object.entries(an.shinyCaps)) {
          const extra = plus(n, restarted ? 0 : base.shinyCaps?.[dex]);
          hunt.shinyCaps[dex] = (hunt.shinyCaps[dex] ?? 0) + extra;
          for (let i = 0; i < extra; i++) caughtSpecies.push(Number(dex));
        }
        // A shiny caught after the last reading of Gerenciar captura starts its streak over. Captures
        // of a first reading are older, and in a reading taken in the meantime they are already counted.
        for (const dex of last ? caughtSpecies : []) {
          const entry = capman[dex];
          if (!entry || entry.at > (prev.analyzerAt ?? 0)) continue;
          Object.assign(entry, { thrown: entry.thrown + (entry.extra ?? 0), extra: 0, caught: true, run: 0, at: now });
        }

        // Pair shinies seen with captures; a shiny not caught within SHINY_WAIT escaped. A first
        // reading, or one after the analyzer was closed for a while, only adds to the totals: its
        // shinies happened earlier, at unknown times.
        const bulk = !last || d.seen > 3 || d.caught > 3 || now - (prev.analyzerAt ?? 0) > 2 * 60 * 1000;
        prev.analyzerAt = now;
        prev.pending ??= [];
        if (bulk) {
          prev.pending = [];
          d.seen = 0;
          d.caught = 0;
        }
        if (d.seen) hunt.lastShinyAt = now;
        for (let i = 0; i < d.seen; i++) prev.pending.push(now);
        for (let i = 0; i < d.caught; i++) {
          prev.pending.pop(); // a capture comes with the shiny just seen
          const dex = caughtSpecies[i] ?? null;
          addEvent({ at: now, kind: 'caught', dex, name: dex ? speciesName(dex) : null, place });
          hunt.lastShinyAt = now;
        }
        prev.session = {
          ms: an.ms,
          kills: an.kills ?? 0,
          caps: an.caps ?? 0,
          seen: an.seen === null ? (restarted ? 0 : base.seen) : an.seen,
          caught: an.caught === null ? (restarted ? 0 : base.caught) : an.caught,
          shinyCaps: an.shinyCaps,
        };
        prev.gap = 0;
        changed ||= Boolean(dMs || d.kills || d.caps || d.seen || d.caught);
      } else if (hunt && hud.state === 'hunting' && prev.tickAt) {
        // Analyzer closed: count the clock while hunting, and take it back from the analyzer's
        // session time when it opens again.
        const dt = Math.min(GAP_LIMIT, Math.max(0, now - prev.tickAt));
        hunt.ms += dt;
        prev.gap = (prev.gap ?? 0) + dt;
        changed ||= dt > 0;
      }
      while (prev.pending?.length && now - prev.pending[0] > SHINY_WAIT) {
        prev.pending.shift();
        addEvent({ at: now, kind: 'escaped', dex: null, name: null, place });
        changed = true;
      }
      prev.tickAt = now;
      return changed;
    }

    function payload(hud, an, now) {
      const hunt = prev.place ? hunts[prev.place] : null;
      const targetDex = prev.place ? dexOf(prev.place) : null;
      return {
        v: 1,
        account,
        at: now,
        state: hud.state,
        analyzer: Boolean(an),
        shinyBlock: an ? an.shinyBlock : null,
        hunter: hud.hunter,
        afkLeft: hud.afk,
        foeDex: hud.foeDex,
        hunt: hunt ? {
          place: prev.place,
          targetDex,
          targetName: targetDex ? speciesName(targetDex) : null,
          ms: hunt.ms,
          kills: hunt.kills,
          caps: hunt.caps,
          seen: hunt.seen,
          caught: hunt.caught,
          afk: hunt.afk,
          since: hunt.since,
          lastShinyAt: hunt.lastShinyAt,
          shinyCaps: hunt.shinyCaps,
          target: targetBalls(targetDex),
        } : null,
        session: an ? {
          ms: an.ms, kills: an.kills, caps: an.caps, seen: an.seen, caught: an.caught,
          net: an.net, netH: an.netH, xpMonH: an.xpMonH, xpTrainerH: an.xpTrainerH,
        } : null,
        events: events.slice(-MAX_EVENTS),
      };
    }

    // ---- Sending ----
    // Two ways to reach the widget:
    // - "obs" (default, nothing to install): OBS's own WebSocket server (OBS 28+, Ferramentas →
    //   Configurações do servidor WebSocket). The obs-browser vendor request "emit_event" hands the
    //   data to every browser source as a window event "pokeafk-state", and the widget page (GitHub
    //   Pages) listens for it. The socket opens from the game page (the CSP has no connect-src).
    // - "node" (advanced): POST to obs-widget/server.mjs through the userscript manager.
    const OBS_EVENT = 'pokeafk-state';
    const SETUP_URL = 'https://keter45.github.io/pokeafk-tools/obs-widget/';
    const transport = () => (store.get('obs:transport', 'obs') === 'node' ? 'node' : 'obs');
    const wsPort = () => Number(store.get('obs:wsPort', 4455)) || 4455;
    const wsPassword = () => String(store.get('obs:wsPassword', '') ?? '');

    let lastSent = '';
    let lastSentAt = 0;
    let sending = false;
    let failures = 0;

    const link = { ws: null, ready: false, error: '', version: '', retryAt: 0, backoff: 5000, id: 0 };

    async function sha256b64(value) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
      return btoa(String.fromCharCode(...new Uint8Array(digest)));
    }

    function closeObs() {
      try {
        link.ws?.close();
      } catch {
        // Already closed.
      }
      link.ws = null;
      link.ready = false;
    }

    function connectObs() {
      if (link.ws || Date.now() < link.retryAt) return;
      let socket;
      try {
        socket = new WebSocket(`ws://127.0.0.1:${wsPort()}`);
      } catch (error) {
        link.error = `Não deu para abrir a conexão: ${error.message}`;
        link.retryAt = Date.now() + 60000;
        return;
      }
      link.ws = socket;
      socket.onmessage = async event => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        if (msg.op === 0) {
          // Hello: identify, with the password when OBS asks for one.
          link.version = msg.d?.obsWebSocketVersion ?? '';
          const identify = { rpcVersion: 1, eventSubscriptions: 0 };
          const auth = msg.d?.authentication;
          if (auth) {
            if (!wsPassword()) {
              link.error = 'O OBS pede senha. Copie a senha em Ferramentas → Configurações do servidor WebSocket → Mostrar informações de conexão, e cole em "Widget do OBS: senha do OBS".';
              link.retryAt = Date.now() + 60000;
              socket.close();
              return;
            }
            identify.authentication = await sha256b64(await sha256b64(wsPassword() + auth.salt) + auth.challenge);
          }
          socket.send(JSON.stringify({ op: 1, d: identify }));
        } else if (msg.op === 2) {
          link.ready = true;
          link.error = '';
          link.backoff = 5000;
          lastSent = '';
        } else if (msg.op === 7 && msg.d?.requestStatus && !msg.d.requestStatus.result) {
          link.error = `O OBS recusou o envio: ${msg.d.requestStatus.comment || `código ${msg.d.requestStatus.code}`}. O widget precisa do OBS 28 ou mais novo.`;
        }
      };
      socket.onclose = event => {
        if (link.ws !== socket) return;
        if (event.code === 4009) {
          link.error = 'Senha do OBS errada. Confira em "Widget do OBS: senha do OBS".';
          link.retryAt = Date.now() + 60000;
        } else {
          if (!link.ready && !link.error) link.error = 'O OBS está fechado ou o servidor WebSocket dele está desligado.';
          link.retryAt = Math.max(link.retryAt, Date.now() + link.backoff);
          link.backoff = Math.min(60000, link.backoff * 2);
        }
        link.ws = null;
        link.ready = false;
      };
      socket.onerror = () => {
        // onclose follows with the reason.
      };
    }

    function sendObs(data) {
      if (!link.ready) {
        connectObs();
        return false;
      }
      link.ws.send(JSON.stringify({
        op: 6,
        d: {
          requestType: 'CallVendorRequest',
          requestId: `pafk-${++link.id}`,
          requestData: { vendorName: 'obs-browser', requestType: 'emit_event', requestData: { event_name: OBS_EVENT, event_data: data } },
        },
      }));
      return true;
    }

    function sendNode(body, compareKey) {
      if (typeof GM_xmlhttpRequest !== 'function' || sending) return;
      // Server down: try less often, so a closed widget costs nothing.
      if (failures > 3 && Date.now() - lastSentAt < Math.min(60000, failures * 5000)) return;
      sending = true;
      lastSentAt = Date.now();
      const done = ok => {
        sending = false;
        if (ok) {
          failures = 0;
          lastSent = compareKey;
        } else {
          failures++;
        }
      };
      GM_xmlhttpRequest({
        method: 'POST',
        url: `http://127.0.0.1:${port()}/api/state`,
        headers: { 'content-type': 'application/json' },
        data: body,
        timeout: 4000,
        onload: response => done(response.status === 200),
        onerror: () => done(false),
        ontimeout: () => done(false),
      });
    }

    function send(data) {
      const body = JSON.stringify(data);
      const compareKey = body.replace(/"at":\d+/, '');
      if (compareKey === lastSent && Date.now() - lastSentAt < HEARTBEAT_MS) return;
      if (transport() === 'node') {
        closeObs();
        sendNode(body, compareKey);
      } else if (sendObs(data)) {
        lastSent = compareKey;
        lastSentAt = Date.now();
      }
    }

    function tick() {
      const hud = readHud();
      if (!hud) return;
      if (hud.name !== account) {
        if (account) persist();
        load(hud.name);
      }
      const now = Date.now();
      const an = readAnalyzer();
      const cm = readCapman();
      const fromCapman = cm ? mergeCapman(cm, now) : false;
      if (update(hud, an, now) || fromCapman) persist();
      else store.set(`obs:prev:${account}`, prev);
      send(payload(hud, an, now));
    }

    setInterval(tick, SEND_EVERY);
    tick();

    if (typeof GM_registerMenuCommand === 'function') {
      GM_registerMenuCommand('Widget do OBS: como colocar na live', () => {
        // The setup page: steps, address generator (with this account filled in) and a preview.
        const query = account ? `?conta=${encodeURIComponent(account)}` : '';
        const url = transport() === 'node' ? `http://127.0.0.1:${port()}/${query}` : `${SETUP_URL}${query}`;
        if (typeof GM_openInTab === 'function') GM_openInTab(url, { active: true });
        else prompt('Abra este endereço no navegador:', url);
      });
      GM_registerMenuCommand('Widget do OBS: senha do OBS', () => {
        const answer = prompt('Senha do servidor WebSocket do OBS (Ferramentas → Configurações do servidor WebSocket → '
          + 'Mostrar informações de conexão). Deixe vazio se a autenticação estiver desligada.', wsPassword());
        if (answer === null) return;
        store.set('obs:wsPassword', answer.trim());
        closeObs();
        Object.assign(link, { error: '', retryAt: 0, backoff: 5000 });
        lastSent = '';
      });
      GM_registerMenuCommand('Widget do OBS: testar conexão', () => {
        if (transport() === 'node') {
          return alert(failures ? `Sem resposta do servidor em 127.0.0.1:${port()}. Ele está rodando?`
            : `Enviando para o servidor em 127.0.0.1:${port()}.`);
        }
        if (link.ready) return alert(`Conectado ao OBS${link.version ? ` (obs-websocket ${link.version})` : ''}. Os dados de ${account ?? 'esta conta'} estão indo para o widget.`);
        Object.assign(link, { retryAt: 0 });
        connectObs();
        alert(link.error || 'Conectando ao OBS… Abra este menu de novo em alguns segundos.');
      });
      GM_registerMenuCommand('Widget do OBS: zerar a hunt atual', () => {
        if (!account || !prev.place) return alert('Abra o Analisador de caça numa hunt primeiro.');
        if (!confirm(`Zerar os números da hunt "${prev.place}" para ${account}? (tempo, abates, shinies e AFK Balls)`)) return;
        hunts[prev.place] = blankHunt(Date.now());
        events = events.filter(event => event.place !== prev.place);
        prev.pending = [];
        persist();
        lastSent = '';
      });
      GM_registerMenuCommand('Widget do OBS: servidor próprio (avançado)', () => {
        const node = transport() === 'node';
        const answer = prompt(node
          ? `Usando o servidor próprio (node obs-widget/server.mjs) na porta ${port()}. Digite outra porta, ou "obs" para voltar a mandar direto ao OBS:`
          : 'Hoje os dados vão direto ao OBS. Para usar o servidor próprio (node obs-widget/server.mjs), digite a porta dele:', node ? String(port()) : '8790');
        if (answer === null) return;
        if (answer.trim().toLowerCase() === 'obs') {
          store.set('obs:transport', 'obs');
        } else {
          const value = Number(answer);
          if (!Number.isInteger(value) || value <= 0 || value >= 65536) return alert('Porta inválida.');
          store.set(OBS_PORT_KEY, value);
          store.set('obs:transport', 'node');
        }
        failures = 0;
        lastSent = '';
      });
    }
  })();
})();
