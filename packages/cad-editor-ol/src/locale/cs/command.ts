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
