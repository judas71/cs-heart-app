(function () {
  const releases = [
    {
      version:"19-12-26",date:"19 decembrie 2026",current:true,
      changes:[{title:"Prezență: confirmare pe server și recuperare",description:"La salvare se păstrează o copie temporară pe dispozitiv. Listele diferite se salvează independent. Pentru aceeași listă, modificările concurente sunt oprite pentru verificare. Istoricul indică ultima salvare pentru listele noi sau corectate."}, {title:"Rapoarte: Prezență 100%",description:"Filtru pe lună și grupă pentru sportivii prezenți la toate antrenamentele înregistrate pentru ei."}],
      bestArad:"De preluat: salvarea independentă a prezenței și recuperarea pe telefon."
    },
    {
      version:"17-12-26",date:"17 decembrie 2026",current:false,
      changes:[{title:"Taxe: inactivii au listă separată",description:"La trecerea la inactiv alegi dacă păstrezi taxa lunii plecării sau renunți la partea neplătită. Renunțarea se consemnează în istoric. Încasările și restanțele vechi se păstrează."}],
      bestArad:"De preluat: alegerea taxei la dezactivare și filtrul Activi / Inactivi."
    },
    {
      version:"30-11-26",date:"30 noiembrie 2026",current:false,
      changes:[{title:"Prezență: antrenamente separate mai clare",description:"Tipul Mixt se numește Al doilea antrenament. Explicațiile arată cum se înregistrează al doilea antrenament al aceleiași grupe și diferențiază o prezență nouă de editarea uneia existente. Nu se modifică prezențele salvate."}],
      bestArad:"De preluat: denumirile și explicațiile din ecranul Prezență."
    },
    {
      version:"20-11-26",date:"20 noiembrie 2026",current:false,
      changes:[{title:"Renunțări la taxă, afișare compactă",description:"În același registru apare luna în română și Renunțare la taxă; motivul și istoricul se deschid prin Vezi motivul. Taxele deja zero pot fi consemnate explicit, cu sumă și motiv, fără o nouă scădere din sold și fără inventarea datei anulării inițiale."}],
      bestArad:"De preluat: afișarea compactă și consemnarea renunțărilor deja aplicate."
    },
    {
      version: "19-11-26", date: "19 noiembrie 2026", current: false,
      changes: [{title:"Luna acoperită de fiecare încasare și corectarea anulărilor", description:"Registrul arată luna taxei acoperită de fiecare plată. În istoricul taxelor se poate corecta luna unei anulări, cu motiv și audit, fără modificarea încasărilor. Corecția restabilește taxa în luna greșită și reduce taxa în luna corectă într-o singură salvare."}, {title: "Renunțări la încasare în același registru", description: "Taxele anulate cu motiv apar în Registru încasări, lângă încasări, cu data renunțării, luna taxei, suma, motivul și autorul. Nu intră în totalul încasat, numerar sau transfer bancar; totalul renunțărilor este separat. Filtrele și documentul pentru tipărire includ aceleași operațiuni. Denumirea Transfer devine Transfer bancar. Nu se schimbă solduri sau înregistrări existente."}, {title: "Filtru Sportiv în registrul încasărilor", description: "În Rapoarte → Încasări poți selecta un sportiv, inclusiv inactiv. Filtrul se combină cu intervalul, sursa, operatorul și modalitatea de plată. Tabelul, totalurile și documentul tipărit arată aceeași selecție. Încasările sunt identificate după sportiv, nu doar după nume; datele existente rămân neschimbate."}],
      bestArad: "De preluat: filtrul Sportiv, renunțările la încasare în același registru și denumirea Transfer bancar. Fără modificări ale datelor."
    },
    {
      version: "15-11-26", date: "15 noiembrie 2026", current: false,
      changes: [{ title: "Registre filtrabile pentru încasări și plăți", description: "În Rapoarte există un singur registru Încasări, cu filtru Taxe / Alte încasări / Toate, interval, operator și numerar/transfer. Înlocuiește rapoartele separate Încasări taxe și Încasări pe operator; fiecare operațiune este inclusă o singură dată. Plăți oferă interval, categorie și beneficiar, inclusiv salariile. Tipărire / PDF pentru selecția afișată, cu monede separate. Operatorii necunoscuți nu sunt deduși din ultimul editor. Datele existente nu sunt modificate." }],
      bestArad: "De preluat: registrele financiare și tipărirea selecției; fără migrarea datelor."
    },
    {
      version: "7-11-26", date: "7 noiembrie 2026", current: false,
      changes: [{ title: "Plată club fără sportivi sau acțiune", description: "În Alte încasări, butonul Plată club deschide direct o cheltuială către furnizor / beneficiar, cu Fără acțiune. Poți nota ce ai cumpărat, suma, data și metoda de plată. Înregistrarea nu modifică stocul și nu efectuează transferuri bancare. Datele existente rămân neschimbate." }, { title: "Sportivi din alte grupe la prezență", description: "La antrenamentul pe grupă sau mixt poți căuta după nume și adăuga separat un copil din altă grupă. Copilul apare nemarcat, fără schimbarea grupei sale. Participanții suplimentari sunt afișați separat și se păstrează la redeschiderea ședinței. Antrenamentele și prezențele existente nu sunt modificate." }],
      bestArad: "De preluat: căutarea sportivilor suplimentari și păstrarea identității ședințelor pe grupă cu invitați."
    },
    {
      version: "30-10-26", date: "30 octombrie 2026", current: false,
      changes: [{ title: "Alte încasări într-o singură pagină", description: "Căutarea, operațiunile și restanțierii acțiunii sunt accesibile împreună. Cardul Restanțieri de lângă Transfer include participanții fără plăți și calculează restul din întregul istoric al acțiunii, independent de filtrele încasărilor. Participanții și sumele se administrează prin Gestionează acțiunea. Încasările, confirmările și istoricul existent nu sunt modificate." }],
      bestArad: "De preluat: pagina unificată Alte încasări și cardul Restanțieri; nu necesită modificarea bazei de date."
    },
    {
      version: "7-10-26", date: "7 octombrie 2026", current: false,
      changes: [{ title: "Salvare verificată pe server", description: "Încasările pot fi confirmate după salvarea pe server. Erorile sunt afișate și blochează operarea până la rezolvare. O copie veche a registrului nu mai poate suprascrie modificările altui dispozitiv; la conflict se păstrează datele serverului și se poate descărca modificarea nesalvată. Memoria locală plină nu mai împiedică salvarea pe server." }],
      bestArad: "De preluat împreună: salvarea protejată și regulile de versiune din Firebase. Toate dispozitivele trebuie să reîncarce aplicația."
    },
    {
      version: "3-10-26", date: "3 octombrie 2026", current: false,
      changes: [{ title: "Operatorul direct lângă încasare", description: "În Taxe, apăsarea pe Cash sau Transfer arată încasările lunii și cine le-a operat. Istoricul plăților și Alte încasări separă operatorul inițial de ultimul editor. Confirmările nu mai prezintă ultimul editor drept autor al încasării. Pentru încasările vechi fără autor păstrat se afișează Operator neidentificat, fără atribuiri presupuse." }],
      bestArad: "De preluat: detaliile operatorului lângă încasări și etichetele corectate. Ora afișată aparține fiecărei plăți; ultima modificare a lunii nu mai apare sub încasări."
    },
    {
      version: "2-10-26", date: "2 octombrie 2026", current: false,
      changes: [{ title: "Valabilitate împuternicire", description: "Fișa sportivului afișează data expirării împuternicirii. Câmpul este opțional și poate fi completat, modificat sau golit din editarea sportivului. Viza medicală și împuternicirea se completează și se afișează în format românesc zi.lună.an. Datele existente rămân neschimbate." }],
      bestArad: "De preluat: câmpul Valabilitate împuternicire din fișa sportivului."
    },
    {
      version: "1-10-26", date: "1 octombrie 2026", current: false,
      changes: [{ title: "Împărțirea încasărilor după data plății", description: "În Taxe, baza împărțirii 60% / 40% și raportul încasărilor lunare includ banii primiți în luna selectată, chiar dacă sting datorii vechi sau sportivul este inactiv. Repartizarea pe datorii rămâne neschimbată. Datele și sumele încasărilor nu sunt modificate." }],
      bestArad: "De preluat: calculul încasărilor lunare și al împărțirii 60% / 40% după data plății."
    },
    {
      version: "29-9-26", date: "29 septembrie 2026", current: false,
      changes: [{title: "O singură fișă de echipamente pe sportiv", description: "În Predări, fiecare sportiv apare o singură dată, cu toate echipamentele, fotografiile și returnările sale. Poți preda mai multe articole din același formular. Salvarea este integrală: dacă stocul nu ajunge, nu se salvează parțial. Înregistrările existente sunt păstrate."}],
      bestArad: "De preluat: fișa de echipamente pe sportiv, predarea mai multor articole și stocul compact pe model și culoare."
    },
    {
      version: "28-9-26", date: "28 septembrie 2026", current: false,
      changes: [{ title: "Încasări lunare pe operator", description: "În Rapoarte se văd taxele și alte încasări pe persoană, separat cash/transfer și lei/euro, după data efectivă a încasării. Autorul încasărilor noi se păstrează la modificări. Încasările vechi fără autor inițial confirmat apar separat, fără atribuiri presupuse și fără modificarea sumelor." },
        { title: "Echipamente și materiale", description: "Fotografii opționale în miniatură (se măresc la apăsare), stoc separat pe culori și mărimi. Completarea pozei și culorii articolelor existente fără modificarea cantităților; ștergere reversibilă a articolelor introduse greșit. predări gratuite sau împrumuturi pentru sportivii clubului și externi, returnări parțiale și istoric de corectări. Nu se generează taxe. Stocul este salvat separat și inclus în backup; restaurarea unui backup vechi fără stoc nu îl șterge." }],
      bestArad: "De preluat: raportul pe operator și evidența echipamentelor, inclusiv fotografiile, culorile, regulile de acces Firebase și backup-ul."
    },
    {
      version: "24-9-26", date: "24 septembrie 2026", current: false,
      changes: [{ title: "Zile fără antrenament", description: "În Prezență poți marca o zi fără antrenament pentru grupele alese sau întregul club, cu motiv opțional. Marcajele apar în istoric și în fișa lunară a sportivului, fără absențe și fără influență asupra procentului. Prezențele existente nu sunt suprascrise." }],
      bestArad: "De preluat: marcarea zilelor fără antrenament."
    },
    {
      version: "17-9-26",
      date: "17 septembrie 2026",
      current: false,
      changes: [
        { title: "Plățile sting întâi datoriile vechi", description: "Încasările acoperă taxele începând cu cea mai veche lună neachitată. Regula se aplică și plăților existente, fără schimbarea sumelor, datelor sau confirmărilor." },
        { title: "Istoric recalculat pe luni", description: "În Taxe și în fișa încasărilor se vede ce luni acoperă fiecare plată și ce mai este de achitat. Anularea taxei ține cont de plățile repartizate acelei luni." }
      ],
      bestArad: "De preluat: repartizarea plăților pe cele mai vechi datorii și istoricul recalculat."
    },
    {
      version: "15-9-26",
      date: "15 septembrie 2026",
      current: false,
      changes: [
        {
          title: "Restanța este explicată pe luni",
          description: "În coloana «Restanță / Avans» se poate vedea exact din ce luni provine suma, iar butonul «Corectează» deschide direct luna aleasă pentru sportivul respectiv."
        },
        {
          title: "Taxa poate fi anulată cu istoric",
          description: "Din «Modifică taxa lunii» se poate anula partea rămasă din taxa acelei luni. Motivul, suma, data și persoana care a făcut anularea rămân în istoricul sportivului, iar încasările existente nu sunt modificate."
        },
        {
          title: "Datele existente sunt păstrate",
          description: "Noua funcție nu schimbă automat taxele sau încasările deja înregistrate; corectarea se face numai la alegerea utilizatorului."
        }
      ],
      bestArad: "De preluat: detalierea restanței pe luni și anularea taxei cu motiv păstrat în istoric."
    },
    {
      version: "6-9-26",
      date: "6 septembrie 2026",
      current: false,
      changes: [
        {
          title: "Taxele sunt mai ușor de folosit",
          description: "În lista sportivilor se văd doar taxa stabilită și butonul «Modifică taxa lunii». Variantele pentru primele antrenamente, continuarea lunii, jumătate de taxă sau fără taxă apar numai când sunt necesare."
        },
        {
          title: "Încasarea obișnuită rămâne simplă",
          description: "Pentru un sportiv cu taxa stabilită nu trebuie schimbat nimic: se folosește direct butonul «Încasează»."
        }
      ],
      bestArad: "De preluat: afișarea simplificată a taxei lunii și opțiunile ascunse până la apăsarea butonului de modificare."
    },
    {
      version: "5-9-26",
      date: "5 septembrie 2026",
      current: false,
      changes: [
        {
          title: "Numele sportivilor sunt uniformizate automat",
          description: "Părintele poate completa numele cu litere mici sau mari; în evidența sportivilor, numele și prenumele sunt salvate automat cu majuscule."
        },
        {
          title: "Grupele nu se mai dublează din cauza literelor",
          description: "Denumirea grupei este uniformizată automat, astfel încât «Alina», «alina» și «ALINA» sunt tratate ca aceeași grupă: ALINA."
        },
        {
          title: "Aceeași regulă la creare și editare",
          description: "Protecția se aplică sportivilor creați din cererile online, celor adăugați manual și modificărilor ulterioare din fișa sportivului."
        },
        {
          title: "Taxă diferită doar într-o anumită lună",
          description: "În Taxe se poate alege rapid primul antrenament (50 lei), primele două antrenamente (100 lei), continuarea lunii la taxa normală, jumătate de taxă sau fără taxă. Alegerea se aplică numai lunii alese, încasările deja făcute se scad automat, iar luna următoare revine automat la taxa normală a sportivului."
        },
        {
          title: "Editarea taxei lunii nu mai întrerupe scrierea",
          description: "Suma se salvează după ce este completată, astfel încât rândul sportivului nu mai sare în listă după introducerea primei cifre."
        }
      ],
      bestArad: "De preluat: uniformizarea automată a numelor și grupelor, plus etapele de taxare pentru primele antrenamente și excepțiile valabile doar în luna aleasă."
    },
    {
      version: "4-9-26",
      date: "4 septembrie 2026",
      changes: [
        {
          title: "Taxele sportivilor inactivi",
          description: "Se păstrează situația taxei din luna în care sportivul devine inactiv, iar lunile următoare nu mai generează cotizații. La o eventuală revenire, taxarea reîncepe din luna reactivării."
        },
        {
          title: "Rectificarea evidenței existente",
          description: "Au fost recalculate soldurile celor 19 sportivi inactivi, fără modificarea încasărilor, taxelor sau prezențelor deja înregistrate."
        },
        {
          title: "Luna inactivării",
          description: "În fișa sportivului a fost adăugat câmpul «Inactiv începând cu luna», pentru verificare și corectare ulterioară."
        }
      ],
      bestArad: "De preluat: aceeași regulă de oprire a taxării și câmpul pentru luna inactivării."
    },
    {
      version: "3-9-26",
      date: "3 septembrie 2026",
      changes: [
        {
          title: "Previzualizarea formularelor",
          description: "Formularul de înscriere și cel de actualizare pot fi citite integral înainte de a fi trimise părinților."
        },
        {
          title: "Condițiile cotizației",
          description: "Au fost adăugate plata cash sau prin transfer, contul bancar și recomandarea clubului pentru plata prin transfer."
        },
        {
          title: "Data aplicării noii cotizații",
          description: "A fost precizat că valoarea de 250 lei pe lună se aplică începând cu 01.10.2026."
        }
      ],
      bestArad: "De adaptat înainte de preluare: denumirea clubului, banca, contul și valoarea cotizației."
    }
  ];

  window.CSHeartReleaseHistory = {
    currentVersion: releases[0].version,
    releases
  };
})();
