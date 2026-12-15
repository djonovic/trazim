// Original Tražim copy for service and service+city pages.
// Price bands are typical ranges for a usual job in Montenegro, in EUR.
// The UI marks them as approximate: they are not quotes and not profile averages.
// {where} is a full phrase: "u Podgorici", "in Podgorica", "в г. Подгорица".

export type GuideLocale = "sr-Latn-ME" | "en" | "ru";

export type GuidePrice = {
  label: string;
  min: number;
  max: number;
  unit: string;
};

export type GuideFaq = { q: string; a: string };

export type ServiceGuide = {
  intro: string;
  prices: GuidePrice[];
  faq: GuideFaq[];
};

export type FallbackGuide = {
  /** One sentence prepended when the database already has a description. */
  lead: string;
  /** 2–3 sentences when there is no description yet. */
  intro: string;
  faq: GuideFaq[];
};

const row = (
  label: string,
  min: number,
  max: number,
  unit: string,
): GuidePrice => ({ label, min, max, unit });

function pack(
  me: ServiceGuide,
  en: ServiceGuide,
  ru: ServiceGuide,
): Record<GuideLocale, ServiceGuide> {
  return { "sr-Latn-ME": me, en, ru };
}

export const FALLBACK: Record<GuideLocale, FallbackGuide> = {
  "sr-Latn-ME": {
    lead: "{service} {where} možeš uporediti na Tražim i javiti se direktno, bez posrednika.",
    intro:
      "{service} {where} možeš pronaći na Tražim, uporediti profile i javiti se direktno. Šta ulazi u posao i koliko traje zavisi od zahtjeva, pa ukratko opiši šta ti treba prije dogovora. Okvirna cijena se razlikuje od majstora do majstora i od toga da li je posao hitan.",
    faq: [
      {
        q: "Kako da izaberem {service} {where}?",
        a: "Pogledaj recenzije, fotografije radova i da li osoba radi u tvom gradu. Za veći posao traži kratku ponudu i rok prije dogovora.",
      },
      {
        q: "Šta najviše mijenja cijenu?",
        a: "Obim posla, materijal, koliko je mjesto dostupno i da li ti treba dolazak isti dan. Pitaj šta je uračunato, a šta se plaća posebno.",
      },
      {
        q: "Da li mogu dobiti cijenu prije početka?",
        a: "Da. Pošalji opis, mjere ili fotografije i traži okvirnu ponudu. Konačan iznos dogovori prije nego što posao krene, posebno ako se usput pojavi dodatni rad.",
      },
      {
        q: "Kako se plaća i da li Tražim uzima proviziju?",
        a: "Plaćaš direktno pružaocu, po dogovoru koji sklopiš s njim. Tražim ne uzima proviziju i ne učestvuje u plaćanju.",
      },
      {
        q: "Šta da pripremim prije dolaska?",
        a: "Oslobodi pristup mjestu rada i pripremi mjere ili materijal koji već imaš. Ako te neće biti tu, dogovori ko dočekuje majstora.",
      },
    ],
  },
  en: {
    lead: "Compare {service} {where} on Tražim and get in touch directly, with no middleman.",
    intro:
      "You can find {service} {where} on Tražim, compare profiles and contact them directly. What the job includes and how long it takes depends on what you need, so describe it briefly before you book. A typical price varies by provider and by whether the visit is urgent.",
    faq: [
      {
        q: "How do I choose {service} {where}?",
        a: "Read reviews, look at photos of previous work and check that they cover your town. For a larger job, ask for a short quote and a date before you agree.",
      },
      {
        q: "What changes the price the most?",
        a: "The size of the job, materials, how easy the place is to reach and whether you need someone the same day. Ask what is included and what is extra.",
      },
      {
        q: "Can I get a price before the work starts?",
        a: "Yes. Send a description, measurements or photos and ask for a rough quote. Agree the final amount before work begins, especially if extra tasks come up.",
      },
      {
        q: "How do I pay, and does Tražim take a fee?",
        a: "You pay the provider directly, however you agree. Tražim does not take a commission and does not handle the payment.",
      },
      {
        q: "What should I prepare before they arrive?",
        a: "Clear the work area and have any measurements or materials you already bought ready. If you will not be there, agree who lets them in.",
      },
    ],
  },
  ru: {
    lead: "{service} {where} можно сравнить на Tražim и написать напрямую, без посредника.",
    intro:
      "{service} {where} можно найти на Tražim, сравнить профили и связаться напрямую. Что входит в работу и сколько она длится, зависит от задачи, поэтому коротко опишите её до договорённости. Ориентир по цене разный у каждого мастера и зависит от того, срочный ли вызов.",
    faq: [
      {
        q: "Как выбрать {service} {where}?",
        a: "Посмотрите отзывы, фото работ и убедитесь, что человек работает в вашем городе. На крупный заказ попросите короткую оценку и срок до того, как договоритесь.",
      },
      {
        q: "Что сильнее всего меняет цену?",
        a: "Объём, материалы, насколько легко добраться до места и нужен ли выезд в тот же день. Уточните, что входит в сумму, а что оплачивается отдельно.",
      },
      {
        q: "Можно ли узнать цену до начала работы?",
        a: "Да. Пришлите описание, размеры или фото и попросите ориентир. Окончательную сумму фиксируйте до старта, особенно если по ходу добавится работа.",
      },
      {
        q: "Как платить и берёт ли Tražim комиссию?",
        a: "Вы платите исполнителю напрямую, как договоритесь. Tražim не берёт комиссию и не участвует в оплате.",
      },
      {
        q: "Что подготовить до приезда?",
        a: "Освободите доступ к месту работы и держите под рукой размеры или материалы, которые уже купили. Если вас не будет, договоритесь, кто откроет дверь.",
      },
    ],
  },
};

export const SERVICE_GUIDES: Record<
  string,
  Record<GuideLocale, ServiceGuide>
> = {
  vodoinstalater: pack(
    {
      intro:
        "Tražiš pouzdanog vodoinstalatera {where}? Majstor dolazi zbog curenja, začepljenog odvoda, zamjene slavine, kotlića ili bojlera, i kad treba razvesti vodu pri renoviranju. Prije dogovora pošalji kratak opis ili fotografiju, da zna šta da ponese i koliko posao otprilike traje.",
      prices: [
        row("Sitna intervencija, curenje ili slavina", 20, 40, "po poslu"),
        row("Odgušenje odvoda", 30, 70, "po poslu"),
        row("Zamjena bojlera, samo rad", 40, 90, "po poslu"),
        row("Čišćenje kamenca u bojleru", 30, 55, "po poslu"),
        row("Razvod vode u kupatilu, samo rad", 150, 400, "po poslu"),
      ],
      faq: [
        {
          q: "Da li vodoinstalater može doći isti dan?",
          a: "Za pucanje cijevi i jače curenje neki izlaze isti dan, a vikend i noć se obično plaćaju više. Dok čekaš, zatvori ventil ispod elementa ili glavni ventil kod vodomjera.",
        },
        {
          q: "Da li su slavina i cijevi uračunate u cijenu rada?",
          a: "Najčešće nijesu. Rad je posebno, a slavinu, bojler ili cijev plaćaš kao materijal, osim ako nije dogovoreno da majstor sve nabavi.",
        },
        {
          q: "Koliko traje zamjena bojlera?",
          a: "Kad se novi kači na postojeće priključke, posao često stane u jedno prije ili poslijepodne. Duže traje ako treba mijenjati ventile, nosač ili dovod u zidu.",
        },
        {
          q: "Šta da kažem majstoru kad zovem?",
          a: "Reci da li curi, ne odvodi ili nema tople vode, i pošalji fotografiju. Tako zna da li nosi alat za odgušenje, slavinu ili dijelove za bojler.",
        },
        {
          q: "Da li se isplati čistiti bojler od kamenca?",
          a: "Kad bojler šumi, sporo grije ili često izbacuje osigurač, kamenac je čest uzrok, posebno na primorju. Čišćenje je jeftinije od novog, ali stari i procurjeli aparat bolje je zamijeniti.",
        },
      ],
    },
    {
      intro:
        "Looking for a reliable plumber {where}? They come out for leaks, blocked drains, taps, toilet cisterns and electric boilers, and to run new pipes during a renovation. Send a short description or a photo before you agree a time, so they bring the right tools and can say how long it should take.",
      prices: [
        row("Small visit, leak or tap", 20, 40, "per job"),
        row("Unblocking a drain", 30, 70, "per job"),
        row("Replacing a boiler, labour only", 40, 90, "per job"),
        row("Descaling a boiler", 30, 55, "per job"),
        row("Bathroom pipework, labour only", 150, 400, "per job"),
      ],
      faq: [
        {
          q: "Can a plumber come the same day?",
          a: "For a burst pipe or a serious leak, some come the same day. Evenings and weekends usually cost more. While you wait, shut the valve under the fitting or the main valve by the meter.",
        },
        {
          q: "Are the tap and pipes included in the labour price?",
          a: "Usually not. Labour is separate, and you pay for the tap, boiler or pipe as materials, unless you agreed that the plumber supplies everything.",
        },
        {
          q: "How long does it take to replace a boiler?",
          a: "A straight swap onto the existing connections often fits into a morning or an afternoon. It takes longer if valves, the bracket or the pipe in the wall also need changing.",
        },
        {
          q: "What should I tell the plumber when I call?",
          a: "Say whether it leaks, will not drain or there is no hot water, and send a photo. Then they know whether to bring a drain tool, a tap or boiler parts.",
        },
        {
          q: "Is it worth descaling the boiler?",
          a: "If it rumbles, heats slowly or keeps tripping the breaker, limescale is a common cause, especially on the coast. Cleaning costs less than a new unit, but a leaking old boiler is better replaced.",
        },
      ],
    },
    {
      intro:
        "Ищете надёжного сантехника {where}? Мастер выезжает на протечки, засоры, замену смесителя, бачка или бойлера и на разводку воды при ремонте. До договорённости пришлите короткое описание или фото, чтобы он взял нужный инструмент и примерно сказал, сколько займёт работа.",
      prices: [
        row("Мелкий выезд, протечка или смеситель", 20, 40, "за работу"),
        row("Прочистка засора", 30, 70, "за работу"),
        row("Замена бойлера, только работа", 40, 90, "за работу"),
        row("Чистка бойлера от накипи", 30, 55, "за работу"),
        row("Разводка воды в ванной, только работа", 150, 400, "за работу"),
      ],
      faq: [
        {
          q: "Может ли сантехник приехать в тот же день?",
          a: "На прорванную трубу и сильную протечку некоторые выезжают в тот же день, а ночь и выходные обычно дороже. Пока ждёте, перекройте кран под прибором или главный кран у счётчика.",
        },
        {
          q: "Смеситель и трубы входят в стоимость работы?",
          a: "Обычно нет. Работа отдельно, а смеситель, бойлер или трубу вы оплачиваете как материал, если не договорились, что всё покупает мастер.",
        },
        {
          q: "Сколько длится замена бойлера?",
          a: "Если новый встаёт на старые подключения, часто хватает утра или дня. Дольше, когда нужно менять краны, крепление или подвод в стене.",
        },
        {
          q: "Что сказать мастеру по телефону?",
          a: "Скажите, течёт ли, не уходит ли вода или нет горячей, и пришлите фото. Так понятно, везти прочистку, смеситель или детали бойлера.",
        },
        {
          q: "Стоит ли чистить бойлер от накипи?",
          a: "Если он шумит, медленно греет или выбивает автомат, накипь — частая причина, особенно на побережье. Чистка дешевле нового, но старый потёкший бойлер лучше заменить.",
        },
      ],
    },
  ),
  elektricar: pack(
    {
      intro:
        "Tražiš električara {where}? Radi utičnice, rasvjetu, table sa osiguračima i priključke za šporet, bojler i klimu, i traži uzrok kad struja stalno iskače. Za veći posao traži spisak tačaka i da li je materijal uračunat, a priključak do brojila ostaje na distributeru.",
      prices: [
        row("Dolazak i pronalaženje kvara", 20, 40, "po poslu"),
        row("Utičnica ili prekidač", 8, 18, "po tački"),
        row("Montaža lustera", 15, 40, "po komadu"),
        row("Mala tabla sa osiguračima", 80, 180, "po poslu"),
        row("Nova instalacija stana, samo rad", 12, 22, "po m²"),
      ],
      faq: [
        {
          q: "Zašto iskače osigurač čim uključim klimu ili šporet?",
          a: "Starija instalacija često nema poseban vod za te uređaje, pa se linija preoptereti. Električar to izmjeri i, ako treba, doda poseban osigurač. Nemoj stavljati jači osigurač na staru žicu.",
        },
        {
          q: "Da li električar smije da dira brojilo?",
          a: "Brojilo i priključak do njega vodi distributer. Sve u stanu iza brojila, od table do utičnica, radi električar kojeg ti zoveš.",
        },
        {
          q: "Koliko traje zamjena utičnica u jednoj sobi?",
          a: "Nekoliko utičnica i prekidača u jednoj prostoriji često stane u par sati, ako su doze na mjestu. Duže je kad se kablovi vuku kroz zid.",
        },
        {
          q: "Šta utiče na cijenu nove instalacije?",
          a: "Broj utičnica i svjetala, da li kablovi idu u zid ili u kanalice, stanje stare žice i da li je materijal u ponudi. Za veći posao traži spisak tačaka napisan.",
        },
        {
          q: "Šta da pripremim prije dolaska električara?",
          a: "Oslobodi tablu i mjesto rada i uslikaj osigurače. Ako si kupio luster ili uređaj, neka bude tu, i reci gdje je glavni prekidač.",
        },
      ],
    },
    {
      intro:
        "Looking for an electrician {where}? They fit sockets, lights and fuse boards, connect a cooker, boiler or air conditioner, and find out why a breaker keeps tripping. For a bigger job, ask for a list of points and whether materials are included, because the supply up to the meter stays with the distributor.",
      prices: [
        row("Call-out and finding a fault", 20, 40, "per job"),
        row("Socket or switch", 8, 18, "per point"),
        row("Fitting a light", 15, 40, "per item"),
        row("Small fuse board", 80, 180, "per job"),
        row("New flat wiring, labour only", 12, 22, "per m²"),
      ],
      faq: [
        {
          q: "Why does the breaker trip when I turn on the AC or the cooker?",
          a: "Older wiring often has no dedicated circuit for those appliances, so the line overloads. An electrician can measure it and add a circuit if needed. Do not fit a stronger fuse on an old cable.",
        },
        {
          q: "Can the electrician touch the meter?",
          a: "The meter and the supply up to it belong to the distributor. Everything in the flat after the meter, from the board to the sockets, is work for the electrician you call.",
        },
        {
          q: "How long does it take to replace the sockets in one room?",
          a: "A few sockets and switches in one room often take a couple of hours if the boxes are already there. It takes longer when cables have to be pulled through the wall.",
        },
        {
          q: "What affects the price of new wiring?",
          a: "The number of sockets and lights, whether cables go inside the wall or in trunking, the state of the old wire and whether materials are in the quote. For a larger job, ask for the points in writing.",
        },
        {
          q: "What should I prepare before the electrician arrives?",
          a: "Clear the fuse board and the work area, and photograph the breakers. If you bought a light or an appliance, have it there, and say where the main switch is.",
        },
      ],
    },
    {
      intro:
        "Ищете электрика {where}? Он ставит розетки, свет и щиток, подключает плиту, бойлер и кондиционер и ищет причину, почему выбивает автомат. На крупную работу попросите список точек и входит ли материал в цену: ввод до счётчика остаётся у распределительной компании.",
      prices: [
        row("Выезд и поиск неисправности", 20, 40, "за работу"),
        row("Розетка или выключатель", 8, 18, "за точку"),
        row("Установка люстры", 15, 40, "за штуку"),
        row("Небольшой щиток", 80, 180, "за работу"),
        row("Новая проводка квартиры, только работа", 12, 22, "за м²"),
      ],
      faq: [
        {
          q: "Почему выбивает автомат, как только включаю кондиционер или плиту?",
          a: "В старой проводке часто нет отдельной линии на эти приборы, и она перегружается. Электрик измерит и при необходимости добавит автомат. Не ставьте более мощный автомат на старый провод.",
        },
        {
          q: "Может ли электрик трогать счётчик?",
          a: "Счётчик и ввод до него ведёт распределительная компания. Всё в квартире после счётчика, от щитка до розеток, делает электрик, которого вызываете вы.",
        },
        {
          q: "Сколько длится замена розеток в одной комнате?",
          a: "Несколько розеток и выключателей в одной комнате часто укладываются в пару часов, если подрозетники на месте. Дольше, когда кабель тянут в стене.",
        },
        {
          q: "От чего зависит цена новой проводки?",
          a: "От числа розеток и светильников, скрытой или открытой прокладки, состояния старого провода и того, входит ли материал в смету. На крупную работу просите список точек письменно.",
        },
        {
          q: "Что подготовить до приезда электрика?",
          a: "Освободите щиток и место работы и сфотографируйте автоматы. Если люстра или прибор уже куплены, пусть будут на месте, и скажите, где главный выключатель.",
        },
      ],
    },
  ),
  "kucni-majstor": pack(
    {
      intro:
        "Treba ti kućni majstor {where} za sitnice koje stoje mjesecima: policu, TV nosač, sklapanje namještaja, kvaku, silikon ili vrata koja zapinju? Najisplativije je skupiti više poslova za jedan dolazak i poslati spisak sa slikama. Za struju, vodu i gas ipak zovi majstora koji se time bavi.",
      prices: [
        row("Sat rada", 12, 22, "po satu"),
        row("Sklapanje ormara ili kreveta", 20, 45, "po komadu"),
        row("Kačenje TV nosača", 15, 35, "po komadu"),
        row("Više sitnica u jednom dolasku", 30, 70, "po dolasku"),
      ],
      faq: [
        {
          q: "Koje poslove bolje nije davati kućnom majstoru?",
          a: "Veće radove na struji, vodi i gasu, krov i sve što traži poseban alat. To prepusti majstoru koji se tim poslom bavi, a kućnom majstoru kačenje, montažu i sitne popravke.",
        },
        {
          q: "Da li mogu skupiti više stvari za jedan dolazak?",
          a: "Da, i to je najpametnije. Pošalji spisak sa slikama: polica, TV, ormar, kvaka, silikon. Majstor vidi koliko mu treba vremena i šta da ponese.",
        },
        {
          q: "Da li naplaćuje po satu ili po poslu?",
          a: "Ima i jednog i drugog. Dogovori to prije dolaska, i da li je dolazak uračunat. Kad ima više sitnica, cijena po dolasku umije biti jasnija od sata.",
        },
        {
          q: "Da li dolazi i kad nijesam kod kuće?",
          a: "Neki dolaze ako im neko otvori i pokaže šta treba. Dogovori ko će biti tu i ostavi broj na koji mogu da se jave ako nešto ne štima.",
        },
        {
          q: "Šta da imam spremno?",
          a: "Tiplove i šrafove majstor obično ima, ali polica, nosač i namještaj treba da budu na licu mjesta. Reci da li je zid cigla ili gips, da ponese pravi tipl.",
        },
      ],
    },
    {
      intro:
        "Need a handyman {where} for the small jobs that sit for months: a shelf, a TV bracket, flat-pack furniture, a handle, silicone or a door that sticks? It is cheapest to bundle several tasks into one visit and send a list with photos. For wiring, plumbing and gas, call someone who specialises in that.",
      prices: [
        row("Hour of work", 12, 22, "per hour"),
        row("Assembling a wardrobe or bed", 20, 45, "per item"),
        row("Fitting a TV bracket", 15, 35, "per item"),
        row("Several small jobs, one visit", 30, 70, "per visit"),
      ],
      faq: [
        {
          q: "Which jobs are better not given to a handyman?",
          a: "Larger electrical, plumbing and gas work, roofs, and anything that needs specialist tools. Leave those to a tradesperson, and keep the handyman for hanging, assembly and small repairs.",
        },
        {
          q: "Can I save several jobs for one visit?",
          a: "Yes, and that is the sensible way. Send a list with photos: shelf, TV, wardrobe, handle, silicone. The handyman can see how long it will take and what to bring.",
        },
        {
          q: "Do they charge by the hour or by the job?",
          a: "Both exist. Agree which one before they come, and whether the trip is included. With several small tasks, a price per visit is often clearer than an hourly rate.",
        },
        {
          q: "Will they come if I am not at home?",
          a: "Some will, if someone lets them in and shows them the jobs. Agree who will be there and leave a number they can call if something does not look right.",
        },
        {
          q: "What should I have ready?",
          a: "They usually bring plugs and screws, but the shelf, bracket and furniture need to be on site. Say whether the wall is brick or plasterboard so they bring the right fixing.",
        },
      ],
    },
    {
      intro:
        "Нужен мастер на час {where} для мелочей, которые висят месяцами: полка, кронштейн для телевизора, сборка мебели, ручка, силикон или дверь, которая цепляет? Выгоднее собрать несколько дел на один визит и прислать список с фото. Электрику, воду и газ лучше отдать профильному мастеру.",
      prices: [
        row("Час работы", 12, 22, "в час"),
        row("Сборка шкафа или кровати", 20, 45, "за штуку"),
        row("Крепление кронштейна для ТВ", 15, 35, "за штуку"),
        row("Несколько мелочей за один визит", 30, 70, "за выезд"),
      ],
      faq: [
        {
          q: "Какие работы лучше не отдавать мастеру на час?",
          a: "Крупную электрику, сантехнику и газ, кровлю и всё, где нужен особый инструмент. Это профильному мастеру, а мастеру на час оставьте навеску, сборку и мелкий ремонт.",
        },
        {
          q: "Можно ли собрать несколько дел на один приезд?",
          a: "Да, так и выгоднее. Пришлите список с фото: полка, телевизор, шкаф, ручка, силикон. Мастер поймёт, сколько времени и какой инструмент взять.",
        },
        {
          q: "Он берёт по часам или за работу?",
          a: "Бывает и так, и так. Договоритесь до приезда и входит ли выезд. Когда мелочей несколько, цена за визит часто понятнее, чем почасовая.",
        },
        {
          q: "Приедет ли, если меня не будет дома?",
          a: "Некоторые приедут, если кто-то откроет и покажет, что делать. Договоритесь, кто будет на месте, и оставьте номер на случай, если что-то не сойдётся.",
        },
        {
          q: "Что должно быть готово?",
          a: "Дюбели и саморезы обычно есть у мастера, а полка, кронштейн и мебель должны быть на месте. Скажите, кирпич это или гипсокартон, чтобы взял нужный крепёж.",
        },
      ],
    },
  ),
  "servis-klima": pack(
    {
      intro:
        "Treba ti servis klime {where} prije ljeta ili kad uređaj slabo hladi, curi ili neobično miriše? Redovan servis obuhvata čišćenje filtera i provjeru rada, a dopuna gasa i montaža su poseban posao. Reci marku, koliko je unutrašnjih jedinica i na kom je spratu spoljna.",
      prices: [
        row("Standardni servis jedne unutrašnje jedinice", 25, 45, "po komadu"),
        row("Dubinsko pranje izmjenjivača", 40, 70, "po komadu"),
        row("Dopuna gasa", 40, 80, "po poslu"),
        row("Montaža split sistema, rad", 70, 140, "po komadu"),
      ],
      faq: [
        {
          q: "Koliko često treba servis klime?",
          a: "Jednom godišnje, prije ljeta, dovoljno je većini stanova. Ako klima slabo hladi, curi u sobu ili miriše na vlagu, nemoj čekati sezonu.",
        },
        {
          q: "Da li servis uključuje dopunu gasa?",
          a: "Obično ne. Servis je čišćenje filtera i provjera rada, a gas se dopunjava posebno i samo ako ga stvarno fali. Pitaj da izmjere, a ne da pune napamet.",
        },
        {
          q: "Da li isti majstor i montira klimu?",
          a: "Mnogi rade i servis i montažu, ali ne svi. Za novu klimu reci sprat, dužinu cijevi do spoljne jedinice i da li već ima pripremljen odvod.",
        },
        {
          q: "Šta da kažem kad zovem servis?",
          a: "Marku, da li hladi ili samo duva, ima li curenja i koliko je unutrašnjih jedinica. Fotografija naljepnice sa modelom uštedi pogrešan dolazak.",
        },
        {
          q: "Da li filter mogu oprati sam?",
          a: "Mrežicu na unutrašnjoj jedinici možeš isprati i osušiti. Dubinsko pranje izmjenjivača i provjera odvoda ipak traže majstora, posebno ako voda curi niz zid.",
        },
      ],
    },
    {
      intro:
        "Need an air-conditioning service {where} before summer, or because the unit cools poorly, drips or smells odd? A regular service covers cleaning the filters and checking that it runs, while a gas top-up and a new installation are separate jobs. Tell them the brand, how many indoor units you have and which floor the outdoor unit is on.",
      prices: [
        row("Standard service, one indoor unit", 25, 45, "per unit"),
        row("Deep clean of the exchanger", 40, 70, "per unit"),
        row("Gas top-up", 40, 80, "per job"),
        row("Split system installation, labour", 70, 140, "per unit"),
      ],
      faq: [
        {
          q: "How often does an air conditioner need a service?",
          a: "Once a year, before summer, is enough for most flats. If it cools poorly, drips into the room or smells damp, do not wait for the season.",
        },
        {
          q: "Does a service include a gas top-up?",
          a: "Usually not. A service is cleaning the filters and checking operation. Gas is added separately, and only if it is actually low. Ask them to measure it rather than refill by habit.",
        },
        {
          q: "Does the same person install a new unit?",
          a: "Many do both service and installation, but not all. For a new unit, say the floor, the pipe run to the outdoor unit and whether a drain is already prepared.",
        },
        {
          q: "What should I say when I call?",
          a: "The brand, whether it cools or only blows, any dripping, and how many indoor units there are. A photo of the model sticker saves a wasted visit.",
        },
        {
          q: "Can I wash the filter myself?",
          a: "You can rinse and dry the mesh on the indoor unit. A deep clean of the exchanger and a check of the drain still need a technician, especially if water runs down the wall.",
        },
      ],
    },
    {
      intro:
        "Нужно обслуживание кондиционера {where} перед летом или когда он плохо холодит, течёт или странно пахнет? Обычный сервис — это чистка фильтров и проверка работы, а дозаправка и монтаж считаются отдельно. Назовите марку, сколько внутренних блоков и на каком этаже наружный.",
      prices: [
        row("Стандартный сервис одного внутреннего блока", 25, 45, "за блок"),
        row("Глубокая мойка теплообменника", 40, 70, "за блок"),
        row("Дозаправка газом", 40, 80, "за работу"),
        row("Монтаж сплит-системы, работа", 70, 140, "за блок"),
      ],
      faq: [
        {
          q: "Как часто обслуживать кондиционер?",
          a: "Раз в год, перед летом, большинству квартир достаточно. Если плохо холодит, капает в комнату или пахнет сыростью, не ждите сезона.",
        },
        {
          q: "Входит ли дозаправка в сервис?",
          a: "Обычно нет. Сервис — это чистка фильтров и проверка работы, а газ доливают отдельно и только если его реально не хватает. Просите замер, а не заправку на глаз.",
        },
        {
          q: "Тот же мастер и устанавливает кондиционер?",
          a: "Многие делают и сервис, и монтаж, но не все. Для нового блока скажите этаж, длину трассы до наружного блока и есть ли готовый слив.",
        },
        {
          q: "Что сказать, когда звоните?",
          a: "Марку, холодит или только дует, есть ли течь и сколько внутренних блоков. Фото наклейки с моделью экономит пустой выезд.",
        },
        {
          q: "Можно ли промыть фильтр самому?",
          a: "Сетку внутреннего блока можно сполоснуть и высушить. Глубокую мойку теплообменника и проверку слива лучше оставить мастеру, особенно если вода течёт по стене.",
        },
      ],
    },
  ),
  ciscenje: pack(
    {
      intro:
        "Tražiš osobu ili ekipu za čišćenje {where}? Može da bude redovno održavanje stana, generalno spremanje poslije renoviranja ili jednokratno prije useljenja. Dogovori šta ulazi u cijenu, da li donose sredstva i koliko traje stan tvoje kvadrature.",
      prices: [
        row("Sat rada", 7, 12, "po satu"),
        row("Stan do 60 m²", 30, 55, "po poslu"),
        row("Generalno poslije radova", 2, 4, "po m²"),
        row("Peglanje, dodatno", 8, 15, "po satu"),
      ],
      faq: [
        {
          q: "Šta ulazi u čišćenje stana?",
          a: "Dogovori podove, kupatilo, kuhinju, prašinu i da li se mijenja posteljina. Prozori, rerna i unutrašnjost frižidera često se računaju posebno, pa to reci unaprijed.",
        },
        {
          q: "Da li ekipa donosi sredstva?",
          a: "Većina donosi svoja. Ako želiš određeni deterdžent ili imaš osjetljiv pod, reci to prije dolaska.",
        },
        {
          q: "Koliko traje stan od pedeset kvadrata?",
          a: "Održavanje stana te veličine često stane u dva do četiri sata, a generalno poslije farbe ili useljenja traje duže. Kvadratura i stanje mijenjaju rok.",
        },
        {
          q: "Da li mogu naručiti čišćenje jednom, bez ugovora?",
          a: "Da. Jednokratno spremanje pred slavlje ili poslije radova je uobičajeno. Redovna posjeta, recimo jednom sedmično, dogovara se posebno.",
        },
        {
          q: "Kako da pripremim stan?",
          a: "Skloni vrijedne i lomljive stvari i reci šta ne treba dirati. Ako ima psa ili alarma, javi to unaprijed.",
        },
      ],
    },
    {
      intro:
        "Looking for a cleaner {where}? It can be regular upkeep of a flat, a deep clean after renovation, or a one-off before you move in. Agree what the price covers, whether they bring products and how long a flat of your size takes.",
      prices: [
        row("Hour of work", 7, 12, "per hour"),
        row("Flat up to 60 m²", 30, 55, "per job"),
        row("Deep clean after building work", 2, 4, "per m²"),
        row("Ironing, extra", 8, 15, "per hour"),
      ],
      faq: [
        {
          q: "What does a flat clean include?",
          a: "Agree floors, bathroom, kitchen, dusting and whether bedding is changed. Windows, the oven and the inside of the fridge are often extra, so say so up front.",
        },
        {
          q: "Do they bring cleaning products?",
          a: "Most bring their own. If you want a specific product or have a delicate floor, say so before they arrive.",
        },
        {
          q: "How long does a fifty-square-metre flat take?",
          a: "A regular clean of that size often takes two to four hours. A deep clean after painting or a move-in takes longer. Size and how dirty it is change the time.",
        },
        {
          q: "Can I book a single clean, with no contract?",
          a: "Yes. A one-off before a party or after building work is common. A regular visit, for example once a week, is agreed separately.",
        },
        {
          q: "How should I prepare the flat?",
          a: "Put valuables and fragile items away and say what should not be touched. If there is a dog or an alarm, mention it beforehand.",
        },
      ],
    },
    {
      intro:
        "Ищете уборку {where}? Это может быть регулярная уборка квартиры, генеральная после ремонта или разовая перед заселением. Договоритесь, что входит в цену, привозят ли средства и сколько длится квартира вашей площади.",
      prices: [
        row("Час работы", 7, 12, "в час"),
        row("Квартира до 60 м²", 30, 55, "за уборку"),
        row("Генеральная после ремонта", 2, 4, "за м²"),
        row("Глажка, дополнительно", 8, 15, "в час"),
      ],
      faq: [
        {
          q: "Что входит в уборку квартиры?",
          a: "Договоритесь о полах, ванной, кухне, пыли и смене белья. Окна, духовка и холодильник внутри часто считаются отдельно, скажите об этом сразу.",
        },
        {
          q: "Бригада привозит средства?",
          a: "Большинство привозит свои. Если нужно конкретное средство или пол чувствительный, скажите до приезда.",
        },
        {
          q: "Сколько длится квартира в пятьдесят квадратов?",
          a: "Поддерживающая уборка такой площади часто занимает два–четыре часа, генеральная после покраски или заезда дольше. Площадь и состояние меняют срок.",
        },
        {
          q: "Можно заказать уборку один раз, без договора?",
          a: "Да. Разовая уборка перед праздником или после ремонта обычное дело. Регулярный визит, например раз в неделю, договаривается отдельно.",
        },
        {
          q: "Как подготовить квартиру?",
          a: "Уберите ценное и хрупкое и скажите, чего не трогать. Если есть собака или сигнализация, предупредите заранее.",
        },
      ],
    },
  ),
  "ciscenje-apartmana": pack(
    {
      intro:
        "Treba ti čišćenje apartmana {where} između gostiju ili na kraju sezone? Ekipa mijenja posteljinu, sređuje kupatilo i kuhinju i ostavlja smještaj spreman za sljedeći ulazak, često u kratkom roku. Dogovori broj kreveta, da li su peglanje i veš uključeni i kako ostavljaš ključ.",
      prices: [
        row("Studio ili garsonjera, između gostiju", 20, 35, "po poslu"),
        row("Jednosoban apartman", 30, 50, "po poslu"),
        row("Dvosoban apartman", 40, 70, "po poslu"),
        row("Kraj sezone, temeljnije", 50, 100, "po poslu"),
      ],
      faq: [
        {
          q: "Šta znači čišćenje između gostiju?",
          a: "Sređivanje za sljedeći ulazak: kreveti, peškiri, kupatilo, kuhinja i podovi, u roku koji staje između dvije rezervacije. Peglanje i pranje veša pitaj posebno.",
        },
        {
          q: "Kako da predam ključ?",
          a: "Dogovori sef, šifru ili komšiju. Reci do kada smještaj mora biti spreman i da li gost izlazi kasno, da ekipa ne čeka na vratima.",
        },
        {
          q: "Da li cijena zavisi od broja gostiju?",
          a: "Više zavisi od broja kreveta i kupatila i od toga koliko je prljavo. Više posteljine i peškira znači više posla.",
        },
        {
          q: "Da li rade i na dan smjene, usred sezone?",
          a: "Da, to im je najgušći posao, od juna do septembra na primorju. Stalnog partnera dogovori prije sezone, a jednokratno što ranije taj dan.",
        },
        {
          q: "Šta ako je apartman posebno prljav?",
          a: "Uobičajena smjena ima svoju cijenu. Jako zaprljan smještaj ili nered poslije više dana dogovara se kao dodatni posao, ne kao ista smjena.",
        },
      ],
    },
    {
      intro:
        "Need a holiday-rental clean {where} between guests or at the end of the season? The team changes the linen, does the bathroom and kitchen and leaves the place ready for the next arrival, often in a short window. Agree the number of beds, whether ironing and laundry are included and how you hand over the key.",
      prices: [
        row("Studio, between guests", 20, 35, "per job"),
        row("One-bedroom apartment", 30, 50, "per job"),
        row("Two-bedroom apartment", 40, 70, "per job"),
        row("End of season, deeper clean", 50, 100, "per job"),
      ],
      faq: [
        {
          q: "What does a changeover clean mean?",
          a: "Getting the place ready for the next arrival: beds, towels, bathroom, kitchen and floors, in the gap between two bookings. Ask separately about ironing and laundry.",
        },
        {
          q: "How do I hand over the key?",
          a: "Agree a lockbox, a code or a neighbour. Say what time the place must be ready and whether the guest checks out late, so the team is not waiting at the door.",
        },
        {
          q: "Does the price depend on how many guests stayed?",
          a: "It depends more on the number of beds and bathrooms and on how dirty it is. More linen and towels means more work.",
        },
        {
          q: "Do they work on changeover day in high season?",
          a: "Yes, that is their busiest work, from June to September on the coast. Agree a regular partner before the season, and book a one-off as early as you can that day.",
        },
        {
          q: "What if the apartment is unusually dirty?",
          a: "A normal changeover has its own price. A badly soiled place, or a mess after a longer stay, is an extra job, not the same changeover.",
        },
      ],
    },
    {
      intro:
        "Нужна уборка апартаментов {where} между гостями или в конце сезона? Бригада меняет бельё, приводит ванную и кухню и оставляет жильё готовым к следующему заезду, часто в короткое окно. Договоритесь о числе кроватей, входят ли глажка и стирка и как передаёте ключ.",
      prices: [
        row("Студия между гостями", 20, 35, "за уборку"),
        row("Однокомнатные апартаменты", 30, 50, "за уборку"),
        row("Двухкомнатные апартаменты", 40, 70, "за уборку"),
        row("Конец сезона, глубже", 50, 100, "за уборку"),
      ],
      faq: [
        {
          q: "Что такое уборка между гостями?",
          a: "Подготовка к следующему заезду: кровати, полотенца, ванная, кухня и полы, в паузе между двумя бронированиями. Глажку и стирку уточняйте отдельно.",
        },
        {
          q: "Как передать ключ?",
          a: "Договоритесь о сейфе, коде или соседе. Скажите, к какому часу жильё должно быть готово и поздно ли выезжает гость, чтобы бригада не ждала у двери.",
        },
        {
          q: "Цена зависит от числа гостей?",
          a: "Больше от числа кроватей и ванных и от того, насколько грязно. Больше белья и полотенец — больше работы.",
        },
        {
          q: "Работают ли в день смены в разгар сезона?",
          a: "Да, это самый плотный период, с июня по сентябрь на побережье. Постоянного партнёра договаривайте до сезона, разовую уборку — как можно раньше в тот день.",
        },
        {
          q: "Что если апартаменты сильно грязные?",
          a: "Обычная смена имеет свою цену. Сильно грязное жильё или беспорядок после долгого заезда — отдельная работа, а не та же смена.",
        },
      ],
    },
  ),
  moler: pack(
    {
      intro:
        "Tražiš molera {where} za krečenje, gletovanje ili osvježavanje fasade? Cijena po kvadratu zavisi od toga da li se samo farba ili se prvo popravljaju zidovi, i od visine i pristupa. Prije početka dogovori boju, broj slojeva i ko nabavlja materijal.",
      prices: [
        row("Krečenje zidova", 3, 5, "po m²"),
        row("Gletovanje i krečenje", 5, 9, "po m²"),
        row("Krečenje plafona", 3, 6, "po m²"),
        row("Fasada, samo rad", 10, 22, "po m²"),
      ],
      faq: [
        {
          q: "Da li je gletovanje uračunato u krečenje?",
          a: "Samo ako tako piše u dogovoru. Krečenje preko ravnog zida je jedno, a popravka rupa i glet prije farbe drugo i sporije.",
        },
        {
          q: "Ko kupuje farbu?",
          a: "Dogovori to na početku. Ako farbu biraš sam, pitaj molera koliko kanti treba i za koliko slojeva, da ne stane na pola zida.",
        },
        {
          q: "Koliko treba da se stan provjetri?",
          a: "Farba na vodenoj bazi se suši brže, ali miris i prašina od brušenja ostanu. Ako spavaš tu, pitaj kada je u redu da se vratiš, posebno ako ima djece.",
        },
        {
          q: "Da li moler radi i fasadu?",
          a: "Neki rade i unutra i vani. Fasada traži skelu ili platformu i zavisi od vremena, pa rok i cijena nijesu kao za sobu.",
        },
        {
          q: "Kako da pripremim prostor?",
          a: "Skloni ili skupi namještaj i skini slike. Reci ako ima vlage ili pukotina, da se to sredi prije farbe, a ne ofarba preko.",
        },
      ],
    },
    {
      intro:
        "Looking for a painter {where} for a repaint, skimming or a refresh of the facade? The price per square metre depends on whether it is paint only or the walls need repair first, and on height and access. Before you start, agree the colour, the number of coats and who buys the materials.",
      prices: [
        row("Painting walls", 3, 5, "per m²"),
        row("Skimming and painting", 5, 9, "per m²"),
        row("Painting a ceiling", 3, 6, "per m²"),
        row("Facade, labour only", 10, 22, "per m²"),
      ],
      faq: [
        {
          q: "Is skimming included in a repaint?",
          a: "Only if the agreement says so. Painting over a flat wall is one job. Filling holes and skimming before the paint is another, and it is slower.",
        },
        {
          q: "Who buys the paint?",
          a: "Agree that at the start. If you choose the paint yourself, ask how many tins and how many coats, so you do not run out halfway along a wall.",
        },
        {
          q: "How long before I can air the flat and sleep there?",
          a: "Water-based paint dries faster, but the smell and the dust from sanding linger. If you sleep there, ask when it is fine to come back, especially with children.",
        },
        {
          q: "Do painters also do facades?",
          a: "Some work indoors and outdoors. A facade needs scaffolding or a platform and depends on the weather, so the time and the price are not those of a room.",
        },
        {
          q: "How should I prepare the room?",
          a: "Move or cover the furniture and take pictures down. Mention damp or cracks so they are dealt with before the paint, not painted over.",
        },
      ],
    },
    {
      intro:
        "Ищете маляра {where} для покраски, шпаклёвки или обновления фасада? Цена за квадрат зависит от того, только ли это краска или стены сначала надо чинить, и от высоты и доступа. До начала договоритесь о цвете, числе слоёв и кто покупает материал.",
      prices: [
        row("Покраска стен", 3, 5, "за м²"),
        row("Шпаклёвка и покраска", 5, 9, "за м²"),
        row("Покраска потолка", 3, 6, "за м²"),
        row("Фасад, только работа", 10, 22, "за м²"),
      ],
      faq: [
        {
          q: "Шпаклёвка входит в покраску?",
          a: "Только если так записано. Покраска ровной стены — одно, заделка дыр и шпаклёвка перед краской — другое и медленнее.",
        },
        {
          q: "Кто покупает краску?",
          a: "Договоритесь в начале. Если краску выбираете сами, спросите, сколько вёдер и на сколько слоёв, чтобы не кончилась на середине стены.",
        },
        {
          q: "Когда можно проветрить и спать в квартире?",
          a: "Краска на водной основе сохнет быстрее, но запах и пыль от шлифовки остаются. Если спите там, спросите, когда можно вернуться, особенно с детьми.",
        },
        {
          q: "Маляр делает и фасад?",
          a: "Некоторые работают и внутри, и снаружи. Фасаду нужны леса или платформа, и он зависит от погоды, поэтому срок и цена не как у комнаты.",
        },
        {
          q: "Как подготовить комнату?",
          a: "Сдвиньте или накройте мебель и снимите картины. Скажите, если есть сырость или трещины, чтобы это убрали до краски, а не закрасили сверху.",
        },
      ],
    },
  ),
  keramicar: pack(
    {
      intro:
        "Tražiš keramičara {where} za kupatilo, kuhinju ili pod? Pločice se lijepe na spremnu podlogu, a u cijenu rada obično ne ulaze pločice, ljepilo i fuga ako to nije posebno dogovoreno. Pošalji kvadraturu i fotografije, da ponuda bude bliža stvarnom poslu.",
      prices: [
        row("Pločice na zid, samo rad", 14, 26, "po m²"),
        row("Pločice na pod, samo rad", 16, 30, "po m²"),
        row("Hidroizolacija kupatila, rad", 8, 15, "po m²"),
        row("Skidanje starih pločica", 6, 12, "po m²"),
      ],
      faq: [
        {
          q: "Da li keramičar kupuje pločice?",
          a: "Rijetko. Ti biraš pločice, a ljepilo i fugu donosi on ili ih stavlja na račun. Pitaj ko šta plaća i ostavi koji komad rezerve za lom.",
        },
        {
          q: "Šta mora biti gotovo prije lijepljenja?",
          a: "Podloga ravna i suva, a u kupatilu hidroizolacija tamo gdje hvata voda. Ako se to preskoči, pločica ne drži krivicu sama.",
        },
        {
          q: "Koliko traje jedno kupatilo?",
          a: "Manje kupatilo, kad je podloga spremna, često traje nekoliko dana, ne jedan. Fuga ide kad se ljepilo stvrdne, pa ne računaj da se tuširaš istog dana.",
        },
        {
          q: "Da li skida stare pločice?",
          a: "Mnogi rade i skidanje, odvoz šuta i poravnanje. To je poseban posao od lijepljenja novih i prlja više nego što se očekuje.",
        },
        {
          q: "Kako da izmjerim kvadraturu?",
          a: "Izmjeri zidove i pod u metrima i pomnoži, pa dodaj malo zbog rezanja. Fotografija prostorije i niša pomaže da ponuda ne bude napamet.",
        },
      ],
    },
    {
      intro:
        "Looking for a tiler {where} for a bathroom, kitchen or floor? Tiles go onto a prepared surface, and the labour price usually does not include tiles, adhesive and grout unless you agreed that. Send the area and photos so the quote is closer to the real job.",
      prices: [
        row("Wall tiles, labour only", 14, 26, "per m²"),
        row("Floor tiles, labour only", 16, 30, "per m²"),
        row("Bathroom waterproofing, labour", 8, 15, "per m²"),
        row("Removing old tiles", 6, 12, "per m²"),
      ],
      faq: [
        {
          q: "Does the tiler buy the tiles?",
          a: "Rarely. You choose the tiles, and they bring adhesive and grout or put them on the bill. Ask who pays for what, and keep a few spare tiles for breakages.",
        },
        {
          q: "What has to be finished before tiling?",
          a: "A flat, dry surface, and in a bathroom waterproofing where water hits. If that is skipped, the tile is not the only thing that fails.",
        },
        {
          q: "How long does one bathroom take?",
          a: "A small bathroom, once the surface is ready, often takes several days, not one. Grout goes on after the adhesive has set, so do not plan to shower the same day.",
        },
        {
          q: "Will they remove the old tiles?",
          a: "Many also strip, haul away the rubble and level the surface. That is a separate job from laying the new tiles, and it is messier than people expect.",
        },
        {
          q: "How do I measure the area?",
          a: "Measure the walls and floor in metres and multiply, then add a bit for cuts. A photo of the room and any niches keeps the quote from being a guess.",
        },
      ],
    },
    {
      intro:
        "Ищете плиточника {where} для ванной, кухни или пола? Плитку кладут на готовую основу, и в работу обычно не входят плитка, клей и затирка, если вы отдельно об этом не договорились. Пришлите площадь и фото, чтобы оценка была ближе к настоящей работе.",
      prices: [
        row("Плитка на стену, только работа", 14, 26, "за м²"),
        row("Плитка на пол, только работа", 16, 30, "за м²"),
        row("Гидроизоляция ванной, работа", 8, 15, "за м²"),
        row("Снятие старой плитки", 6, 12, "за м²"),
      ],
      faq: [
        {
          q: "Плиточник покупает плитку?",
          a: "Редко. Плитку выбираете вы, а клей и затирку привозит он или ставит в счёт. Уточните, кто что оплачивает, и оставьте запас на бой.",
        },
        {
          q: "Что должно быть готово до укладки?",
          a: "Ровная сухая основа, а в ванной гидроизоляция там, куда попадает вода. Если это пропустить, дело не только в плитке.",
        },
        {
          q: "Сколько длится одна ванная?",
          a: "Небольшая ванная, когда основа готова, часто занимает несколько дней, а не один. Затирка идёт после схватывания клея, в тот же день душ не планируйте.",
        },
        {
          q: "Снимает ли старую плитку?",
          a: "Многие делают и снятие, вывоз боя и выравнивание. Это отдельная работа от укладки новой, и грязи больше, чем кажется.",
        },
        {
          q: "Как посчитать площадь?",
          a: "Измерьте стены и пол в метрах и перемножьте, потом добавьте запас на подрезку. Фото комнаты и ниш помогает, чтобы оценка не была на глаз.",
        },
      ],
    },
  ),
  selidbe: pack(
    {
      intro:
        "Treba ti selidba {where} ili iz ovog grada ka drugom? Cijena zavisi od sprata, lifta, količine namještaja i toga da li ekipa rastavlja i pakuje. Napravi okviran spisak soba i reci ima li klavira, sefa ili uskih stepenica, pa će ponuda biti realnija.",
      prices: [
        row("Kombi i dva radnika", 25, 40, "po satu"),
        row("Stan u istom gradu", 80, 180, "po poslu"),
        row("Relacija do primorja", 150, 350, "po poslu"),
        row("Pakovanje, dodatno", 15, 25, "po satu"),
      ],
      faq: [
        {
          q: "Šta sve ulazi u cijenu selidbe?",
          a: "Radnike, kombi i nošenje do dogovorenog sprata. Rastavljanje ormara, pakovanje u kutije, klavir i usko stepenište bez lifta mijenjaju cijenu, pa to reci odmah.",
        },
        {
          q: "Da li moram sam spakovati stvari?",
          a: "Ne moraš, ali pakovanje se plaća. Ako pakuješ sam, kutije neka budu zatvorene, a lomljivo označeno, da se ne otvara na stepenicama.",
        },
        {
          q: "Koliko unaprijed da zovem?",
          a: "U istom gradu ponekad i koji dan ranije, a pred vikend i prvi u mjesecu termini odu brže. Selidba na relaciji traži dogovor ranije, da stigne kombi.",
        },
        {
          q: "Da li vozite i van grada?",
          a: "Većina vozi i na relaciji, recimo sa primorja u unutrašnjost. Cijena ide po kilometrima, spratu i količini, ne samo po satu u jednom gradu.",
        },
        {
          q: "Kako da ekipa zna koliki je stan?",
          a: "Reci broj soba, sprat, ima li lifta i šta je teško: frižider, kauč, sef. Par fotografija soba da bližu ponudu od same riječi da je stan dvosoban.",
        },
      ],
    },
    {
      intro:
        "Need a removal {where}, or a move out of this town? The price depends on the floor, the lift, how much furniture there is and whether the crew dismantles and packs. List the rooms roughly and say if there is a piano, a safe or a narrow staircase, and the quote will be closer to reality.",
      prices: [
        row("Van and two movers", 25, 40, "per hour"),
        row("A flat in the same town", 80, 180, "per job"),
        row("A run to the coast", 150, 350, "per job"),
        row("Packing, extra", 15, 25, "per hour"),
      ],
      faq: [
        {
          q: "What does a removal price include?",
          a: "The crew, the van and carrying up to the agreed floor. Taking wardrobes apart, packing boxes, a piano and a narrow staircase with no lift change the price, so say so at once.",
        },
        {
          q: "Do I have to pack myself?",
          a: "No, but packing is charged. If you pack yourself, close the boxes and mark anything fragile so it is not opened on the stairs.",
        },
        {
          q: "How far ahead should I call?",
          a: "In the same town, a few days is sometimes enough, but weekends and the first of the month fill up faster. A move between towns needs an earlier booking so a van is free.",
        },
        {
          q: "Do you also drive outside the town?",
          a: "Most crews do longer runs, for example between the coast and inland. The price follows the kilometres, the floor and the volume, not only an hourly rate in one town.",
        },
        {
          q: "How does the crew know how big the flat is?",
          a: "Say how many rooms, which floor, whether there is a lift and what is heavy: a fridge, a sofa, a safe. A few photos of the rooms beat the words two-bedroom on their own.",
        },
      ],
    },
    {
      intro:
        "Нужен переезд {where} или из этого города в другой? Цена зависит от этажа, лифта, количества мебели и того, разбирает ли бригада и упаковывает. Набросайте список комнат и скажите, есть ли пианино, сейф или узкая лестница, тогда оценка будет ближе к делу.",
      prices: [
        row("Фургон и два грузчика", 25, 40, "в час"),
        row("Квартира в том же городе", 80, 180, "за переезд"),
        row("Рейс до побережья", 150, 350, "за переезд"),
        row("Упаковка, дополнительно", 15, 25, "в час"),
      ],
      faq: [
        {
          q: "Что входит в цену переезда?",
          a: "Грузчики, фургон и подъём до оговорённого этажа. Разборка шкафов, упаковка в коробки, пианино и узкая лестница без лифта меняют цену, скажите об этом сразу.",
        },
        {
          q: "Нужно ли паковать самому?",
          a: "Не обязательно, но упаковка оплачивается. Если пакуете сами, закройте коробки и пометьте хрупкое, чтобы их не открывали на лестнице.",
        },
        {
          q: "За сколько звонить?",
          a: "В том же городе иногда хватает нескольких дней, но перед выходными и первым числом места уходят быстрее. Переезд между городами лучше бронировать раньше, чтобы был фургон.",
        },
        {
          q: "Ездите и за город?",
          a: "Большинство ездит и на дальние рейсы, например с побережья вглубь страны. Цена идёт от километров, этажа и объёма, а не только от часа в одном городе.",
        },
        {
          q: "Как бригаде понять размер квартиры?",
          a: "Скажите число комнат, этаж, есть ли лифт и что тяжёлое: холодильник, диван, сейф. Пара фото комнат даёт более близкую оценку, чем одно слово «двушка».",
        },
      ],
    },
  ),
  "casovi-engleskog-jezika": pack(
    {
      intro:
        "Tražiš časove engleskog {where}, uživo ili online? Nastavnici rade sa djecom, srednjoškolcima i odraslima, od razgovora do škole i ispita. Prije prvog časa reci nivo, cilj i da li ti više odgovara jedan čas sedmično ili kraći intenziv.",
      prices: [
        row("Individualni čas, uživo", 10, 18, "po času"),
        row("Čas za dijete, školski program", 10, 16, "po času"),
        row("Čas u paru", 14, 24, "po času"),
        row("Online čas", 8, 15, "po času"),
      ],
      faq: [
        {
          q: "Da li čas može online?",
          a: "Mnogi nastavnici rade i uživo i preko poziva. Online odgovara ako nijesi u istom gradu, a uživo ako ti je lakše da pričaš nekome preko puta.",
        },
        {
          q: "Kako se bira nivo?",
          a: "Nastavnik obično potroši prvi susret na kratak razgovor i vidi gdje zapinješ. Reci cilj: škola, posao, putovanje ili ispit, da čas ne bude opšti.",
        },
        {
          q: "Koliko često treba dolaziti?",
          a: "Jednom sedmično drži ritam, a pred test i češće. Duža pauza se osjeti više nego što jedan duži čas može nadoknaditi.",
        },
        {
          q: "Da li nastavnik radi sa djecom?",
          a: "Neki rade samo sa odraslima, neki i sa osnovcima. Pitaj uzrast i da li čas prati školsko gradivo ili je slobodan razgovor.",
        },
        {
          q: "Gdje se čas održava?",
          a: "Kod nastavnika, kod tebe ili online. Dolazak na kućnu adresu umije da se doda na cijenu časa, posebno ako nije u istom naselju.",
        },
      ],
    },
    {
      intro:
        "Looking for English lessons {where}, in person or online? Teachers work with children, secondary students and adults, from conversation to schoolwork and exams. Before the first lesson, say your level, your goal and whether you want one lesson a week or a shorter intensive.",
      prices: [
        row("One-to-one lesson, in person", 10, 18, "per lesson"),
        row("A child's school lesson", 10, 16, "per lesson"),
        row("A lesson for two", 14, 24, "per lesson"),
        row("Online lesson", 8, 15, "per lesson"),
      ],
      faq: [
        {
          q: "Can the lesson be online?",
          a: "Many teachers work both in person and over a call. Online suits you if you are not in the same town, and in person if you find it easier to talk to someone across the table.",
        },
        {
          q: "How is the level chosen?",
          a: "The teacher usually spends the first meeting on a short conversation and sees where you get stuck. Say the goal: school, work, travel or an exam, so the lesson is not generic.",
        },
        {
          q: "How often should I come?",
          a: "Once a week keeps the rhythm, and more often before a test. A long break shows more than one longer lesson can make up.",
        },
        {
          q: "Do teachers work with children?",
          a: "Some teach only adults, some also teach primary pupils. Ask about the age and whether the lesson follows schoolwork or is free conversation.",
        },
        {
          q: "Where does the lesson happen?",
          a: "At the teacher's place, at yours, or online. A visit to your home is often added to the lesson price, especially if it is not in the same neighbourhood.",
        },
      ],
    },
    {
      intro:
        "Ищете уроки английского {where}, очно или онлайн? Преподаватели занимаются с детьми, старшеклассниками и взрослыми: от разговора до школы и экзаменов. До первого урока скажите уровень, цель и удобнее ли один урок в неделю или короткий интенсив.",
      prices: [
        row("Индивидуальный урок очно", 10, 18, "за урок"),
        row("Урок ребёнку по школьной программе", 10, 16, "за урок"),
        row("Урок на двоих", 14, 24, "за урок"),
        row("Онлайн-урок", 8, 15, "за урок"),
      ],
      faq: [
        {
          q: "Урок может быть онлайн?",
          a: "Многие преподают и очно, и по звонку. Онлайн удобен, если вы не в одном городе, очно — если легче говорить с человеком напротив.",
        },
        {
          q: "Как определяют уровень?",
          a: "Преподаватель обычно тратит первую встречу на короткий разговор и видит, где вы спотыкаетесь. Скажите цель: школа, работа, поездка или экзамен, чтобы урок не был общим.",
        },
        {
          q: "Как часто заниматься?",
          a: "Раз в неделю держит ритм, перед тестом чаще. Длинный перерыв заметнее, чем один удлинённый урок может наверстать.",
        },
        {
          q: "Преподаватель работает с детьми?",
          a: "Кто-то только со взрослыми, кто-то и с младшими школьниками. Спросите возраст и идёт ли урок по школьной программе или это свободный разговор.",
        },
        {
          q: "Где проходит урок?",
          a: "У преподавателя, у вас или онлайн. Выезд на дом часто добавляют к цене урока, особенно если это не тот же район.",
        },
      ],
    },
  ),
  "casovi-matematike": pack(
    {
      intro:
        "Treba ti nastavnik matematike {where}? Časovi pomažu djeci u školi, srednjoškolcima pred maturu i studentima koji su zapeli na ispitu. Reci razred ili predmet i šta tačno ne ide, da prvi čas ode na problem, a ne na pogađanje gradiva.",
      prices: [
        row("Osnovna škola", 8, 15, "po času"),
        row("Srednja škola", 12, 20, "po času"),
        row("Priprema mature", 15, 25, "po času"),
        row("Fakultetski predmet", 15, 30, "po času"),
      ],
      faq: [
        {
          q: "Za koji razred ima smisla privatni čas?",
          a: "Kad zadaci stanu, ocjena padne ili se bliži kontrolni, a ne tek posljednje večeri. Nastavniku reci razred i koja oblast ne ide: razlomci, jednačine ili geometrija.",
        },
        {
          q: "Da li čas prati školu ili ide ispred?",
          a: "Može oboje. Ako želiš da prati kontrolne, pošalji udžbenik ili sliku zadatka. Ako želiš da ide ispred, reci to, da čas ne ostane samo na starom gradivu.",
        },
        {
          q: "Koliko traje jedan čas?",
          a: "Najčešće 60 minuta, ponekad 45 ili 90. Studentu pred ispit duži čas ima više smisla, jer se zadatak ne prekida na pola.",
        },
        {
          q: "Da li nastavnik dolazi kući?",
          a: "Neki dolaze, neki primaju kod sebe, neki rade online. Dolazak se često doda na cijenu, pa pitaj šta je uračunato u čas.",
        },
        {
          q: "Šta da ponesem na prvi čas?",
          a: "Svesku, zadatke koje nisi riješio i, ako imaš, kontrolni koji je loše prošao. Tako prvi čas ode na stvarni problem, a ne na nagađanje.",
        },
      ],
    },
    {
      intro:
        "Need a maths tutor {where}? Lessons help children at school, secondary students before the matura and university students stuck on an exam. Say the year or the subject and exactly what is not working, so the first hour goes on the problem rather than guessing the syllabus.",
      prices: [
        row("Primary school", 8, 15, "per lesson"),
        row("Secondary school", 12, 20, "per lesson"),
        row("Matura preparation", 15, 25, "per lesson"),
        row("A university subject", 15, 30, "per lesson"),
      ],
      faq: [
        {
          q: "When is a private lesson worth it?",
          a: "When the exercises stall, the grade drops or a test is coming, not on the evening before. Tell the tutor the year and the topic: fractions, equations or geometry.",
        },
        {
          q: "Does the lesson follow school or go ahead?",
          a: "It can do either. If you want it to follow tests, send the textbook or a photo of the exercise. If you want to go ahead, say so, so you are not only repeating old work.",
        },
        {
          q: "How long is one lesson?",
          a: "Usually 60 minutes, sometimes 45 or 90. Before a university exam a longer lesson makes more sense, because a problem is not cut in half.",
        },
        {
          q: "Does the tutor come to the house?",
          a: "Some visit, some teach at their place, some work online. Travel is often added to the price, so ask what the lesson includes.",
        },
        {
          q: "What should I bring to the first lesson?",
          a: "A notebook, exercises you could not solve and, if you have it, a test that went badly. Then the first hour goes on the real problem, not on guessing.",
        },
      ],
    },
    {
      intro:
        "Нужен репетитор по математике {where}? Уроки помогают детям в школе, старшеклассникам перед матурой и студентам, которые застряли на экзамене. Скажите класс или предмет и что именно не идёт, чтобы первый час ушёл на задачу, а не на угадывание программы.",
      prices: [
        row("Начальная школа", 8, 15, "за урок"),
        row("Средняя школа", 12, 20, "за урок"),
        row("Подготовка к матуре", 15, 25, "за урок"),
        row("Вузовский предмет", 15, 30, "за урок"),
      ],
      faq: [
        {
          q: "Когда имеет смысл частный урок?",
          a: "Когда задачи встали, оценка упала или близко контрольная, а не в последний вечер. Скажите класс и тему: дроби, уравнения или геометрия.",
        },
        {
          q: "Урок идёт по школе или вперёд?",
          a: "Можно и так, и так. Если нужно по контрольным, пришлите учебник или фото задачи. Если хотите идти вперёд, скажите, чтобы не повторять только старое.",
        },
        {
          q: "Сколько длится один урок?",
          a: "Чаще всего 60 минут, иногда 45 или 90. Студенту перед экзаменом длинный урок полезнее: задачу не обрывают на половине.",
        },
        {
          q: "Репетитор приезжает домой?",
          a: "Кто-то ездит, кто-то принимает у себя, кто-то работает онлайн. Дорогу часто добавляют к цене, спросите, что входит в урок.",
        },
        {
          q: "Что взять на первый урок?",
          a: "Тетрадь, задачи, которые не получились, и, если есть, контрольную, которая прошла плохо. Тогда первый час уйдёт на настоящую проблему, а не на догадки.",
        },
      ],
    },
  ),
  psiholog: pack(
    {
      intro:
        "Tražiš psihologa {where} za razgovor uživo ili online? Seansa je vrijeme za tebe: stres, porodica, posao ili period u kom ti je teško. Prije prvog susreta pitaj kako radi i koliko termin traje, jer hitno stanje nije za čekanje na zakazani termin.",
      prices: [
        row("Individualna seansa", 25, 45, "po terminu"),
        row("Seansa za par", 35, 60, "po terminu"),
        row("Online seansa", 20, 40, "po terminu"),
        row("Prvi razgovor", 20, 40, "po terminu"),
      ],
      faq: [
        {
          q: "Čime se razgovor kod psihologa razlikuje od savjeta prijatelja?",
          a: "Termin je tvoje vrijeme, bez obaveze da uzvratiš priču, i ostaje među vama. Psiholog ne rješava život umjesto tebe, ali pomaže da središ šta te tišti.",
        },
        {
          q: "Da li me prvi susret na nešto obavezuje?",
          a: "Ne. Prvi razgovor služi da vidiš da li ti odgovara način rada. Ako ne odgovara, normalno je potražiti drugu osobu.",
        },
        {
          q: "Da li seansa može online?",
          a: "Mnogi rade i online, što odgovara ako nijesi u istom gradu ili ti je lakše od kuće. Pitaj kako se plaća i koliko termin traje.",
        },
        {
          q: "Da li je razgovor povjerljiv?",
          a: "Ono što kažeš ostaje u tom razgovoru, osim kad zakon traži da se zaštiti neko ko je u opasnosti. To pitaj na početku, da znaš kako rade.",
        },
        {
          q: "Šta ako mi je jako loše odmah?",
          a: "Zakazana seansa nije hitna pomoć. Ako si u krizi ili u opasnosti, zovi hitnu službu ili nekog svog, a termin kod psihologa dogovori za dalji rad.",
        },
      ],
    },
    {
      intro:
        "Looking for a psychologist {where}, in person or online? A session is time for you: stress, family, work, or a stretch when things feel heavy. Before the first meeting, ask how they work and how long the appointment is, because an emergency is not something to wait on a booked slot for.",
      prices: [
        row("Individual session", 25, 45, "per session"),
        row("Session for a couple", 35, 60, "per session"),
        row("Online session", 20, 40, "per session"),
        row("First conversation", 20, 40, "per session"),
      ],
      faq: [
        {
          q: "How is a session different from advice from a friend?",
          a: "The appointment is your time, with no need to trade stories, and it stays between you. A psychologist does not live your life for you, but helps you sort what is weighing on you.",
        },
        {
          q: "Does the first meeting commit me to anything?",
          a: "No. The first conversation is there so you can see whether the way of working suits you. If it does not, it is normal to look for someone else.",
        },
        {
          q: "Can a session be online?",
          a: "Many work online as well, which helps if you are not in the same town or find it easier from home. Ask how payment works and how long the appointment is.",
        },
        {
          q: "Is the conversation confidential?",
          a: "What you say stays in that conversation, except where the law requires protecting someone who is in danger. Ask at the start so you know how they work.",
        },
        {
          q: "What if I feel very bad right now?",
          a: "A booked session is not emergency care. If you are in crisis or in danger, call the emergency services or someone close to you, and arrange the psychologist for the work that follows.",
        },
      ],
    },
    {
      intro:
        "Ищете психолога {where} для разговора очно или онлайн? Сессия — это время для вас: стресс, семья, работа или период, когда тяжело. До первой встречи спросите, как человек работает и сколько длится приём: острая ситуация — не повод ждать записанного часа.",
      prices: [
        row("Индивидуальная сессия", 25, 45, "за приём"),
        row("Сессия для пары", 35, 60, "за приём"),
        row("Онлайн-сессия", 20, 40, "за приём"),
        row("Первый разговор", 20, 40, "за приём"),
      ],
      faq: [
        {
          q: "Чем разговор с психологом отличается от совета друга?",
          a: "Час принадлежит вам, без обязанности отвечать своей историей, и остаётся между вами. Психолог не проживает жизнь за вас, но помогает разобрать, что давит.",
        },
        {
          q: "Первая встреча к чему-то обязывает?",
          a: "Нет. Первый разговор нужен, чтобы понять, подходит ли вам способ работы. Если нет, нормально искать другого человека.",
        },
        {
          q: "Сессия может быть онлайн?",
          a: "Многие работают и онлайн, это удобно, если вы не в одном городе или легче из дома. Спросите, как оплачивается и сколько длится приём.",
        },
        {
          q: "Разговор конфиденциален?",
          a: "То, что вы говорите, остаётся в этом разговоре, кроме случаев, когда закон требует защитить того, кто в опасности. Спросите об этом в начале.",
        },
        {
          q: "Что если мне очень плохо прямо сейчас?",
          a: "Записанная сессия — не скорая помощь. Если вы в кризисе или в опасности, звоните в экстренную службу или своим, а час у психолога договаривайте для дальнейшей работы.",
        },
      ],
    },
  ),
  frizer: pack(
    {
      intro:
        "Tražiš frizera {where} za šišanje, feniranje ili farbanje? Najlakše je poslati sliku željene frizure i reći koliko je kosa gusta i da li je već farbana, jer to mijenja i trajanje i cijenu. Za farbanje pitaj da li su farba i njega uračunate.",
      prices: [
        row("Muško šišanje", 7, 15, "po poslu"),
        row("Žensko šišanje", 10, 22, "po poslu"),
        row("Feniranje", 8, 15, "po poslu"),
        row("Farbanje, bez pramenova", 25, 55, "po poslu"),
      ],
      faq: [
        {
          q: "Da li da zakažem ili mogu da uđem s ulice?",
          a: "Za šišanje ponekad ima mjesta isti dan, a farbanje i pramenovi traže duži termin. Vikend se popuni ranije.",
        },
        {
          q: "Kako da objasnim kakvu frizuru hoću?",
          a: "Pošalji sliku i reci koliko želiš da se skrati. Kosa nije ista kao na fotografiji, pa pitaj šta je izvodljivo na tvojoj gustini i kovrdži.",
        },
        {
          q: "Da li je farba uračunata u cijenu?",
          a: "Pitaj prije nego što sjedneš. Neki uračunaju farbu, drugi je dodaju po dužini kose. Pramenovi i korekcija boje nijesu isto što i farbanje iz korijena.",
        },
        {
          q: "Koliko traje žensko šišanje i feniranje?",
          a: "Samo šišanje je kraće, a pranje, šišanje i feniranje često traju oko sat, i duže ako je kosa gusta. Farbanje traži više sati.",
        },
        {
          q: "Da li frizer dolazi na kućnu adresu?",
          a: "Neki dolaze na šišanje kod kuće ili u apartman, posebno pred slavlje. Dolazak i fen bez salonskog mjesta mijenjaju cijenu, pa to reci kad zoveš.",
        },
      ],
    },
    {
      intro:
        "Looking for a hairdresser {where} for a cut, a blow-dry or colour? The easiest start is a photo of the style you want, plus how thick your hair is and whether it is already coloured, because that changes both the time and the price. For colour, ask whether the dye and the care are included.",
      prices: [
        row("Men's cut", 7, 15, "per visit"),
        row("Women's cut", 10, 22, "per visit"),
        row("Blow-dry", 8, 15, "per visit"),
        row("Colour, without highlights", 25, 55, "per visit"),
      ],
      faq: [
        {
          q: "Should I book, or can I walk in?",
          a: "A cut sometimes has a slot the same day. Colour and highlights need a longer appointment. Weekends fill up earlier.",
        },
        {
          q: "How do I explain the haircut I want?",
          a: "Send a photo and say how much length you want off. Your hair is not the hair in the photo, so ask what is realistic for your thickness and curl.",
        },
        {
          q: "Is the dye included in the price?",
          a: "Ask before you sit down. Some include the colour, others add it by the length of the hair. Highlights and a colour correction are not the same as a root tint.",
        },
        {
          q: "How long is a women's cut and blow-dry?",
          a: "A cut alone is shorter. A wash, cut and blow-dry often takes about an hour, longer if the hair is thick. Colour takes several hours.",
        },
        {
          q: "Does the hairdresser come to the house?",
          a: "Some come to a home or an apartment, especially before a celebration. The trip, and a blow-dry without a salon setup, change the price, so say so when you call.",
        },
      ],
    },
    {
      intro:
        "Ищете парикмахера {where} на стрижку, укладку или окрашивание? Проще всего прислать фото желаемой стрижки и сказать, насколько волосы густые и были ли уже окрашены: от этого зависят и время, и цена. Для краски спросите, входят ли краситель и уход.",
      prices: [
        row("Мужская стрижка", 7, 15, "за визит"),
        row("Женская стрижка", 10, 22, "за визит"),
        row("Укладка", 8, 15, "за визит"),
        row("Окрашивание без мелирования", 25, 55, "за визит"),
      ],
      faq: [
        {
          q: "Записываться или можно зайти с улицы?",
          a: "На стрижку иногда есть место в тот же день, окрашивание и мелирование требуют более длинной записи. Выходные заполняются раньше.",
        },
        {
          q: "Как объяснить, какую стрижку хочу?",
          a: "Пришлите фото и скажите, сколько длины снять. Волосы не как на фотографии, спросите, что реально при вашей густоте и завитке.",
        },
        {
          q: "Краска входит в цену?",
          a: "Спросите до того, как сядете. Кто-то включает краску, кто-то добавляет по длине волос. Мелирование и коррекция цвета — не то же самое, что окрашивание корней.",
        },
        {
          q: "Сколько длится женская стрижка и укладка?",
          a: "Только стрижка короче, мытьё, стрижка и укладка часто около часа, дольше если волосы густые. Окрашивание занимает несколько часов.",
        },
        {
          q: "Парикмахер приезжает на дом?",
          a: "Некоторые приезжают домой или в апартаменты, особенно перед праздником. Выезд и укладка без салона меняют цену, скажите об этом, когда звоните.",
        },
      ],
    },
  ),
  masaza: pack(
    {
      intro:
        "Tražiš masažu {where}, opuštajuću, sportsku ili samo leđa i vrat? Reci šta te boli, da li imaš povredu i koliko vremena imaš, da terapeut izabere pritisak i trajanje. Masaža olakšava napor, ali nije zamjena za pregled ljekara kad bol traje.",
      prices: [
        row("Leđa ili vrat, 30 minuta", 15, 25, "po terminu"),
        row("Relaks, 60 minuta", 25, 40, "po terminu"),
        row("Sportska, 60 minuta", 30, 45, "po terminu"),
        row("Dolazak na kućnu adresu", 5, 15, "po dolasku"),
      ],
      faq: [
        {
          q: "Koju masažu da izaberem?",
          a: "Za umor i ukočen vrat najčešće ide opuštajuća ili djelimična, a poslije treninga sportska. Reci šta te boli i imaš li povredu, da pritisak ne bude jači nego što treba.",
        },
        {
          q: "Koliko traje termin?",
          a: "Leđa ili vrat stanu u 30 minuta, a cijelo tijelo u 60. Duži termin nije uvijek bolji ako ti je prvi put.",
        },
        {
          q: "Da li maser dolazi kući?",
          a: "Neki dolaze sa stolom. Pitaj šta treba da obezbijediš, koliko ima mjesta i da li se dolazak plaća posebno.",
        },
        {
          q: "Da li masaža liječi bol u kičmi?",
          a: "Može olakšati ukočenost i napor, ali nije pregled ni terapija. Ako bol traje, širi se u nogu ili se javio poslije povrede, prvo idi ljekaru.",
        },
        {
          q: "Šta da kažem prije termina?",
          a: "Reci trudnoću, pritisak, temperaturu ili svježu povredu. To mijenja da li se uopšte radi i koji dio tijela se preskače.",
        },
      ],
    },
    {
      intro:
        "Looking for a massage {where}, relaxing, sports, or just the back and neck? Say what hurts, whether you have an injury and how much time you have, so the therapist can choose the pressure and the length. Massage eases strain, but it is not a substitute for a doctor when pain persists.",
      prices: [
        row("Back or neck, 30 minutes", 15, 25, "per session"),
        row("Relaxation, 60 minutes", 25, 40, "per session"),
        row("Sports, 60 minutes", 30, 45, "per session"),
        row("Home visit", 5, 15, "per visit"),
      ],
      faq: [
        {
          q: "Which massage should I choose?",
          a: "For tiredness and a stiff neck, a relaxing or partial massage is the usual choice, and a sports massage after training. Say what hurts and whether you have an injury, so the pressure is not harder than it should be.",
        },
        {
          q: "How long is an appointment?",
          a: "Back or neck fits into 30 minutes, a full body into 60. A longer appointment is not always better if it is your first time.",
        },
        {
          q: "Does the therapist come to the house?",
          a: "Some come with a table. Ask what you need to provide, how much space there is and whether the trip is charged separately.",
        },
        {
          q: "Does massage treat back pain?",
          a: "It can ease stiffness and strain, but it is not an examination or treatment. If the pain lasts, spreads into the leg or started after an injury, see a doctor first.",
        },
        {
          q: "What should I say before the appointment?",
          a: "Mention pregnancy, blood pressure, a fever or a fresh injury. That changes whether the massage happens at all and which part of the body is skipped.",
        },
      ],
    },
    {
      intro:
        "Ищете массаж {where}: расслабляющий, спортивный или только спину и шею? Скажите, что болит, была ли травма и сколько у вас времени, чтобы терапевт выбрал силу и длительность. Массаж снимает напряжение, но не заменяет врача, если боль держится.",
      prices: [
        row("Спина или шея, 30 минут", 15, 25, "за сеанс"),
        row("Расслабляющий, 60 минут", 25, 40, "за сеанс"),
        row("Спортивный, 60 минут", 30, 45, "за сеанс"),
        row("Выезд на дом", 5, 15, "за выезд"),
      ],
      faq: [
        {
          q: "Какой массаж выбрать?",
          a: "При усталости и затёкшей шее чаще берут расслабляющий или частичный, после тренировки спортивный. Скажите, что болит и есть ли травма, чтобы давление не было сильнее нужного.",
        },
        {
          q: "Сколько длится сеанс?",
          a: "Спина или шея укладываются в 30 минут, всё тело в 60. Более длинный сеанс не всегда лучше, если вы в первый раз.",
        },
        {
          q: "Массажист приезжает домой?",
          a: "Некоторые приезжают со столом. Спросите, что нужно подготовить, сколько места и оплачивается ли выезд отдельно.",
        },
        {
          q: "Массаж лечит боль в спине?",
          a: "Он может снять скованность и нагрузку, но это не осмотр и не лечение. Если боль держится, отдаёт в ногу или появилась после травмы, сначала к врачу.",
        },
        {
          q: "Что сказать до сеанса?",
          a: "Скажите о беременности, давлении, температуре или свежей травме. От этого зависит, делают ли массаж вообще и какую часть тела пропускают.",
        },
      ],
    },
  ),
  automehanicar: pack(
    {
      intro:
        "Tražiš automehaničara {where} za servis, kočnice, dijagnostiku ili čudan zvuk? Prije dolaska reci marku, godište i šta auto radi, i pitaj da li je dijagnostika uračunata ako poslije radiš kod njih. Dijelovi se često naplaćuju posebno, pa traži da cijena rada i dijela budu odvojene.",
      prices: [
        row("Dijagnostika", 15, 35, "po poslu"),
        row("Mali servis, samo rad", 25, 50, "po poslu"),
        row("Zamjena kočionih pločica, rad", 20, 45, "po osovini"),
        row("Sat rada u servisu", 20, 35, "po satu"),
      ],
      faq: [
        {
          q: "Da li dijagnostika ulazi u cijenu popravke?",
          a: "Nekad da, nekad se plaća posebno, posebno ako poslije ne ostaviš auto kod njih. Pitaj prije nego što ga ostaviš.",
        },
        {
          q: "Da li dijelove kupujem ja ili servis?",
          a: "Može oboje. Ako servis nabavlja, traži da na ponudi piše cijena dijela i rada odvojeno, prije nego što se dio ugradi.",
        },
        {
          q: "Koliko traje mali servis?",
          a: "Zamjena ulja i filtera često stane u jedno prijepodne, ako su dijelovi tu. Ako se čeka narudžba, auto ostaje duže, pa pitaj da li to imaju na lageru.",
        },
        {
          q: "Šta da kažem kad auto pravi čudan zvuk?",
          a: "Reci kada se čuje: na hladno, u krivini ili pri kočenju. To suzi kvar više nego sama riječ da nešto lupa. Dodaj marku, godište i kilometražu.",
        },
        {
          q: "Da li rade i klimu i elektriku na autu?",
          a: "Osnovno da, a neki kvarovi idu kod auto-električara ili servisa klime. Ako taj dio ne rade, dobar servis će reći, a ne držati auto bez razloga.",
        },
      ],
    },
    {
      intro:
        "Looking for a mechanic {where} for a service, brakes, diagnostics or a strange noise? Before you go, say the make, the year and what the car is doing, and ask whether diagnostics are included if you have the repair done there. Parts are often charged separately, so ask for labour and parts as two lines.",
      prices: [
        row("Diagnostics", 15, 35, "per job"),
        row("Minor service, labour only", 25, 50, "per job"),
        row("Brake pads, labour", 20, 45, "per axle"),
        row("Workshop hour", 20, 35, "per hour"),
      ],
      faq: [
        {
          q: "Are diagnostics included in the repair price?",
          a: "Sometimes yes, sometimes they are charged separately, especially if you do not leave the car there afterwards. Ask before you hand the keys over.",
        },
        {
          q: "Do I buy the parts, or does the garage?",
          a: "Either can work. If the garage supplies them, ask for the part and the labour as separate lines on the quote, before the part is fitted.",
        },
        {
          q: "How long does a minor service take?",
          a: "An oil and filter change often fits into a morning if the parts are there. If they have to be ordered, the car stays longer, so ask whether they have them in stock.",
        },
        {
          q: "What should I say when the car makes a strange noise?",
          a: "Say when you hear it: when cold, in a corner, or when braking. That narrows the fault more than the word that something knocks. Add the make, year and mileage.",
        },
        {
          q: "Do they also do the air conditioning and the electrics?",
          a: "The basics, yes. Some faults go to an auto-electrician or an air-conditioning specialist. If they do not do that part, a good garage will say so rather than keep the car for no reason.",
        },
      ],
    },
    {
      intro:
        "Ищете автомеханика {where} на сервис, тормоза, диагностику или странный звук? До приезда скажите марку, год и что делает машина, и спросите, входит ли диагностика, если ремонт потом делают они. Запчасти часто считают отдельно, попросите цену работы и детали двумя строками.",
      prices: [
        row("Диагностика", 15, 35, "за работу"),
        row("Малый сервис, только работа", 25, 50, "за работу"),
        row("Замена колодок, работа", 20, 45, "за ось"),
        row("Час в сервисе", 20, 35, "в час"),
      ],
      faq: [
        {
          q: "Диагностика входит в цену ремонта?",
          a: "Иногда да, иногда её берут отдельно, особенно если машину потом не оставляете у них. Спросите до того, как отдадите ключи.",
        },
        {
          q: "Запчасти покупаю я или сервис?",
          a: "Можно и так, и так. Если покупает сервис, попросите в оценке отдельно цену детали и работы, до того как деталь поставят.",
        },
        {
          q: "Сколько длится малый сервис?",
          a: "Замена масла и фильтров часто укладывается в утро, если детали на месте. Если их заказывают, машина остаётся дольше, спросите, есть ли они на складе.",
        },
        {
          q: "Что сказать, если машина странно звучит?",
          a: "Скажите, когда слышно: на холодную, в повороте или при торможении. Это сужает неисправность лучше, чем одно слово «стучит». Добавьте марку, год и пробег.",
        },
        {
          q: "Делают ли кондиционер и электрику машины?",
          a: "Базовое да, а часть неисправностей идёт к автоэлектрику или сервису кондиционеров. Если этот кусок не их, хороший сервис так и скажет, а не будет держать машину без причины.",
        },
      ],
    },
  ),
  fotograf: pack(
    {
      intro:
        "Tražiš fotografa {where} za porodicu, vjenčanje, portret ili snimke za biznis? Dogovori trajanje, broj obrađenih fotografija i rok kad ih dobijaš, jer se tu cijene najviše razlikuju. Za vjenčanje i događaje termine zauzimaju mjesecima unaprijed, posebno ljeti na primorju.",
      prices: [
        row("Porodica ili portret, oko sat", 70, 150, "po poslu"),
        row("Vjenčanje, cijeli dan", 350, 800, "po poslu"),
        row("Snimanje za biznis ili jelovnik", 50, 140, "po poslu"),
        row("Dodatna obrađena fotografija", 3, 8, "po komadu"),
      ],
      faq: [
        {
          q: "Šta je uračunato u cijenu fotografisanja?",
          a: "Vrijeme na licu mjesta i određen broj obrađenih fotografija. Svaka dodatna, hitna obrada i album dogovaraju se posebno, pa traži taj broj napisan.",
        },
        {
          q: "Koliko unaprijed da zovem fotografa za vjenčanje?",
          a: "Ljetnji termini na primorju odlaze mjesecima ranije. Porodično fotografisanje može i koji dan unaprijed, ali vikend pred zalazak sunca se brzo popuni.",
        },
        {
          q: "Kada dobijam fotografije?",
          a: "Dogovori rok: nekoliko dana za manji posao, i duže za vjenčanje jer obrada traje. Pitaj u kom formatu stižu i da li smiješ da ih štampaš.",
        },
        {
          q: "Da li fotograf radi i u stanu ili samo napolju?",
          a: "I jedno i drugo. Za stan treba dnevno svjetlo ili njegova rasvjeta, a napolju dogovori mjesto i šta ako padne kiša.",
        },
        {
          q: "Kome pripadaju fotografije?",
          a: "Dogovori da li ih može staviti na svoj profil i da li dobijaš sve neobrađene. Za djecu i privatne prostore reci ako ne želiš da budu javne.",
        },
      ],
    },
    {
      intro:
        "Looking for a photographer {where} for a family, a wedding, a portrait or pictures for a business? Agree the duration, how many edited photos you receive and when they arrive, because that is where prices differ most. Weddings and events are booked months ahead, especially in summer on the coast.",
      prices: [
        row("Family or portrait, about an hour", 70, 150, "per job"),
        row("Wedding, full day", 350, 800, "per job"),
        row("Business or menu shoot", 50, 140, "per job"),
        row("Extra edited photo", 3, 8, "per photo"),
      ],
      faq: [
        {
          q: "What is included in the photography price?",
          a: "The time on site and a set number of edited photos. Every extra photo, a rush edit and an album are agreed separately, so ask for that number in writing.",
        },
        {
          q: "How far ahead should I book a wedding photographer?",
          a: "Summer dates on the coast go months earlier. A family shoot can sometimes be booked a few days ahead, but a weekend near sunset fills up quickly.",
        },
        {
          q: "When do I receive the photos?",
          a: "Agree a date: a few days for a smaller job, longer for a wedding because editing takes time. Ask which format they arrive in and whether you may print them.",
        },
        {
          q: "Does the photographer work indoors as well as outside?",
          a: "Both. Indoors you need daylight or their lights, and outdoors you should agree the place and what happens if it rains.",
        },
        {
          q: "Who owns the photos?",
          a: "Agree whether they can put them on their profile and whether you receive every unedited file. For children and private places, say if you do not want them public.",
        },
      ],
    },
    {
      intro:
        "Ищете фотографа {where} для семьи, свадьбы, портрета или съёмки для бизнеса? Договоритесь о длительности, числе обработанных фотографий и сроке, когда вы их получите: именно здесь цены расходятся сильнее всего. Свадьбы и события бронируют за месяцы, особенно летом на побережье.",
      prices: [
        row("Семья или портрет, около часа", 70, 150, "за съёмку"),
        row("Свадьба, целый день", 350, 800, "за съёмку"),
        row("Съёмка для бизнеса или меню", 50, 140, "за съёмку"),
        row("Дополнительное обработанное фото", 3, 8, "за штуку"),
      ],
      faq: [
        {
          q: "Что входит в цену съёмки?",
          a: "Время на месте и оговорённое число обработанных фотографий. Каждый лишний кадр, срочная обработка и альбом договариваются отдельно, попросите это число письменно.",
        },
        {
          q: "За сколько звонить фотографу на свадьбу?",
          a: "Летние даты на побережье уходят за месяцы. Семейную съёмку иногда можно заказать за несколько дней, но выходной на закате заполняется быстро.",
        },
        {
          q: "Когда я получу фотографии?",
          a: "Договоритесь о сроке: несколько дней на небольшую работу и дольше на свадьбу, потому что обработка занимает время. Спросите формат и можно ли печатать.",
        },
        {
          q: "Фотограф снимает и в квартире, или только на улице?",
          a: "И там, и там. В квартире нужен дневной свет или его свет, на улице договоритесь о месте и что будет, если пойдёт дождь.",
        },
        {
          q: "Кому принадлежат фотографии?",
          a: "Договоритесь, может ли он поставить их в профиль и получаете ли вы все необработанные файлы. Для детей и частных мест скажите, если не хотите, чтобы они были публичными.",
        },
      ],
    },
  ),
};
