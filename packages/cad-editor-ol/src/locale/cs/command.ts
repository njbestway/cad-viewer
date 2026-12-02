export default {
  ACAD: {
    bsearch: {
      description: 'Chytré bloky: vyhledá shodnou geometrii a převede ji na bloky',
      prompt: 'Vyberte objekty k vyhledání'
    },
    bdetect: {
      description: 'Chytré bloky: vyhledá opakující se objekty ve výkresu a převede je na bloky'
    },
    hatch: {
      description: 'Vytváří šrafování pomocí kontextového pásu karet'
    },
    layer: {
      description: 'Správce vlastností hladin'
    },
    md: {
      description: 'Otevře paletu Chybějící / externí zdroje pro fonty, obrázky a externí reference'
    },
    xref: {
      description: 'Otevře paletu Chybějící / externí zdroje na kartě externích referencí'
    },
    properties: {
      description: 'Paleta vlastností objektu'
    },
    find: {
      description: 'Otevře paletu Hledat pro hledání textu, víceřádkového textu, atributů a textu v blocích, kótách, odkazech a tabulkách napříč layouty'
    },
    countlist: {
      description: 'Otevře paletu Počet pro zobrazení a správu počítaných bloků'
    },
    mem: {
      description: 'Otevře paletu Profil paměti pro analýzu využití paměti výkresem'
    },
    pttype: {
      description: 'Určuje styl zobrazení a velikost bodových objektů'
    },
    qselect: {
      description: 'Vytvoří výběrovou množinu filtrováním objektů podle typu a vlastností'
    },
    units: {
      description: 'Nastaví formát délkových a úhlových jednotek, přesnost, směr úhlů a jednotky měřítka vkládání'
    },
    style: {
      description: 'Vytváří, upravuje nebo určuje textové styly pro text a víceřádkový text'
    },
    mleaderstyle: {
      description: 'Vytváří a upravuje styly multiodkazů pro objekty multiodkazů'
    },
    attedit: {
      description: 'Upravuje hodnoty atributů a zobrazovací vlastnosti vloženého bloku'
    },
    attdef: {
      description: 'Vytvoří definici atributu pro blok'
    },
    classicgroup: {
      description: 'Otevře dialog Seskupování objektů pro vytváření a správu skupin'
    },
    matchprop: {
      description: 'Přenese vlastnosti vybraného zdrojového objektu na cílové objekty',
      writeRequired: 'Pro použití MATCHPROP otevřete výkres v režimu úprav',
      sourcePrompt: 'Vyberte zdrojový objekt: ',
      destPrompt: 'Vyberte cílové objekty nebo [Nastavení]: ',
      settingsKeyword: 'Nastavení',
      applied: 'Vlastnosti přeneseny na {count} objektů'
    },
    purge: {
      description: 'Odstraní nepoužívané položky, jako jsou definice bloků, hladiny, typy čar, textové styly a styly kót',
      writeRequired: 'Pro použití PURGE otevřete výkres v režimu úprav'
    },
    layerstate: {
      description: 'Ukládá, obnovuje a spravuje pojmenované stavy hladin'
    },
    selectsimilar: {
      description: 'Vybere všechny objekty stejného typu a hladiny jako vybrané objekty',
      prompt: 'Vyberte objekty k porovnání: ',
      selected: 'Vybráno {count} podobných objektů'
    },
    centermark: {
      description: 'Vytvoří středové značky ve středech vybraných kružnic a oblouků',
      writeRequired: 'Pro použití CENTERMARK otevřete výkres v režimu úprav',
      prompt: 'Vyberte kružnice nebo oblouky: ',
      none: 'Ve výběru nejsou žádné kružnice ani oblouky',
      created: 'Vytvořeno {count} středových značek'
    },
    centerline: {
      description: 'Vytvoří středovou čáru mezi dvěma kružnicemi, oblouky nebo rovnoběžkami',
      writeRequired: 'Pro použití CENTERLINE otevřete výkres v režimu úprav',
      prompt: 'Vyberte dvě kružnice, oblouky nebo rovnoběžky: ',
      needTwo: 'Vyberte přesně dva objekty',
      created: 'Středová čára vytvořena',
      invalid: 'Výběr musí obsahovat dvě kružnice/oblouky nebo dvě rovnoběžky'
    },
    break: {
      description: 'Rozdělí objekt ve dvou bodech a odstraní část mezi nimi',
      writeRequired: 'Pro použití BREAK otevřete výkres v režimu úprav',
      promptSelect: 'Vyberte objekt k rozdělení: ',
      invalidCurve: 'Vybraný objekt není dělitelná křivka',
      lockedLayer: 'Objekt leží na uzamčené hladině',
      promptSecond: 'Zadejte druhý bod rozdělení nebo',
      firstPoint: 'První bod',
      promptFirst: 'Zadejte první bod rozdělení: ',
      promptSecondPoint: 'Zadejte druhý bod rozdělení: ',
      done: 'Objekt rozdělen',
      noop: 'Body rozdělení neodstraní žádnou část objektu'
    },
    lengthen: {
      description: 'Mění délku objektů a vrcholový úhel oblouků',
      writeRequired: 'Pro použití LENGTHEN otevřete výkres v režimu úprav',
      promptSelect: 'Vyberte objekt nebo',
      promptSelectObject: 'Vyberte objekt k prodloužení: ',
      invalidCurve: 'Vybraný objekt není prodloužitelná křivka',
      lockedLayer: 'Objekt leží na uzamčené hladině',
      closedCurve: 'Uzavřené objekty nelze prodloužit',
      modeDelta: 'Přírůstek',
      modePercent: 'Procento',
      modeTotal: 'Celkem',
      promptDelta: 'Zadejte přírůstek délky: ',
      promptPercent: 'Zadejte délku v procentech: ',
      promptTotal: 'Zadejte celkovou délku: ',
      done: 'Objekt prodloužen',
      failed: 'Objekt nelze prodloužit na požadovanou hodnotu'
    },
    divide: {
      description: 'Rozmístí bodové objekty v rovnoměrných rozestupech podél objektu',
      writeRequired: 'Pro použití DIVIDE otevřete výkres v režimu úprav',
      promptSelect: 'Vyberte objekt k dělení: ',
      invalidCurve: 'Vybraný objekt není křivka',
      lockedLayer: 'Objekt leží na uzamčené hladině',
      promptSegments: 'Zadejte počet úseků: ',
      done: 'Umístěno {count} bodů'
    },
    measure: {
      description: 'Rozmístí bodové objekty v zadaných rozestupech podél objektu',
      writeRequired: 'Pro použití MEASURE otevřete výkres v režimu úprav',
      promptSelect: 'Vyberte objekt k odměření: ',
      invalidCurve: 'Vybraný objekt není křivka',
      lockedLayer: 'Objekt leží na uzamčené hladině',
      promptDistance: 'Zadejte délku úseku: ',
      tooMany: 'Délka úseku by vytvořila příliš mnoho bodů',
      done: 'Umístěno {count} bodů'
    },
    align: {
      description: 'Zarovná objekty s jinými objekty ve 2D',
      writeRequired: 'Pro použití ALIGN otevřete výkres v režimu úprav',
      promptSelect: 'Vyberte objekty: ',
      promptSrc1: 'Zadejte první zdrojový bod: ',
      promptDst1: 'Zadejte první cílový bod: ',
      promptSrc2: 'Zadejte druhý zdrojový bod nebo stiskněte ENTER: ',
      promptDst2: 'Zadejte druhý cílový bod: ',
      promptScale: 'Měnit měřítko objektů podle bodů zarovnání?',
      yes: 'Ano',
      no: 'Ne',
      done: 'Objekty zarovnány',
      degenerate: 'Zdrojové body nesmí splývat'
    },
    filter: {
      description: 'Filtruje objekty podle více podmínek vlastností a vytváří sadu výběru'
    },
    addselected: {
      description: 'Vytvoří nový objekt stejného typu a hladiny jako vybraný objekt',
      writeRequired: 'Pro použití ADDSELECTED otevřete výkres v režimu úprav',
      prompt: 'Vyberte zdrojový objekt: ',
      unsupported: 'Objekty typu „{type}“ nelze pomocí ADDSELECTED vytvořit'
    },
    draworder: {
      description: 'Změní pořadí zobrazení objektů – přesune je před nebo za jiné objekty',
      writeRequired: 'Pro použití DRAWORDER otevřete výkres v režimu úprav',
      promptSelect: 'Vyberte objekty: ',
      promptMode: 'Zadejte možnost řazení objektů',
      front: 'Dopředu',
      back: 'Dozadu',
      above: 'Nad objekt',
      under: 'Pod objekt',
      promptReference: 'Vyberte referenční objekt: ',
      done: 'Pořadí kreslení změněno pro {count} objektů'
    },
    boundary: {
      description: 'Vytvoří uzavřenou křivku z hranice obklopující vnitřní bod',
      writeRequired: 'Pro použití BOUNDARY otevřete výkres v režimu úprav',
      promptPoint: 'Zadejte vnitřní bod: ',
      noBoundary: 'Kolem zadaného bodu nebyla nalezena žádná hranice',
      done: 'Vytvořeno {count} hraničních křivek'
    },
    overkill: {
      description: 'Odstraní duplicitní nebo zcela se překrývající objekty',
      writeRequired: 'Pro použití OVERKILL otevřete výkres v režimu úprav',
      promptSelect: 'Vyberte objekty: ',
      none: 'Nebyly nalezeny žádné duplicitní objekty',
      done: 'Odstraněno {count} duplicitních objektů'
    },
    quickproperties: {
      description: 'Přepíná kompaktní plovoucí panel vlastností pro aktuální výběr'
    },
    activityinsights: {
      description: 'Otevře panel Přehled aktivit s časovou osou příkazů a změn výkresu'
    },
    bedit: {
      description: 'Otevře editor bloků pro úpravu definice bloku',
      writeRequired: 'Pro použití BEDIT otevřete výkres v režimu úprav',
      prompt: 'Vyberte odkaz na blok: ',
      notBlock: 'Vybraný objekt není odkaz na blok',
      notFound: 'Definice bloku nebyla nalezena',
      protected: 'Tuto definici bloku nelze upravovat',
      alreadyEditing: 'Editor bloků je již otevřen',
      started: 'Upravuje se blok „{name}“ — uložte nebo zahoďte změny na liště editoru'
    },
    dataextraction: {
      description: 'Extrahuje množství a vlastnosti objektů do tabulky Excel nebo CSV'
    }
  },
  USER: {}
}
