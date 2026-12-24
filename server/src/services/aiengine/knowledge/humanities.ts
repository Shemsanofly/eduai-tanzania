import { choice, trueFalse, type KnowledgeTopic } from './types.js';

export const humanities: KnowledgeTopic[] = [
  {
    id: 'rift-valley', subject: 'Geography',
    keywords: ['rift valley', 'rift', 'kilimanjaro', 'volcano', 'faulting', 'ngorongoro', 'lake tanganyika', 'bonde la ufa', 'volkano', 'mlima'],
    en: {
      name: 'The East African Rift Valley',
      summary: "The Rift Valley formed because the Earth's crust under East Africa is slowly pulling apart. The land between long cracks, called faults, sank and left a deep valley with steep sides. Molten rock rose through weak places and built volcanoes.",
      steps: ['Forces inside the Earth stretch the crust.', 'Long parallel cracks (faults) appear.', 'The block between them sinks and forms the valley floor.', 'Water collects in the lowest parts and makes lakes.', 'Magma escapes through weak lines and builds volcanic mountains.'],
      example: 'Tanzania shows every step. Lake Tanganyika fills a deep part of the western branch, Ngorongoro is a collapsed volcano beside the eastern branch, and Ol Doinyo Lengai is still active today.',
      check: 'Why are many Rift Valley lakes long and narrow?', hint: 'Think about the shape of the sunken block between two faults.',
    },
    sw: {
      name: 'Bonde la Ufa la Afrika Mashariki',
      summary: 'Bonde la Ufa liliundwa kwa sababu gamba la dunia chini ya Afrika Mashariki linavutwa polepole pande mbili. Ardhi kati ya nyufa ndefu ilididimia na kuacha bonde lenye kingo kali. Miamba iliyoyeyuka ilipanda sehemu dhaifu na kujenga volkano.',
      steps: ['Nguvu za ndani ya dunia huvuta gamba.', 'Nyufa ndefu sambamba hutokea.', 'Sehemu ya katikati hudidimia na kuwa sakafu ya bonde.', 'Maji hukusanyika sehemu za chini na kuunda maziwa.', 'Magma hutoka kupitia sehemu dhaifu na kujenga milima ya volkano.'],
      example: 'Tanzania inaonyesha kila hatua. Ziwa Tanganyika limejaza sehemu ya kina ya tawi la magharibi, Ngorongoro ni volkano iliyoporomoka karibu na tawi la mashariki, na Ol Doinyo Lengai bado ni hai leo.',
      check: 'Kwa nini maziwa mengi ya Bonde la Ufa ni marefu na membamba?', hint: 'Fikiria umbo la sehemu iliyodidimia kati ya nyufa mbili.',
    },
    questions: [
      choice(1, ['What process formed the Rift Valley?', ['Folding', 'Faulting', 'Erosion by wind', 'Glaciation'], 'Land sank between parallel faults.'], ['Mchakato gani uliunda Bonde la Ufa?', ['Mkunjo', 'Ufa (faulting)', 'Mmomonyoko wa upepo', 'Barafu'], 'Ardhi ilididimia kati ya nyufa sambamba.']),
      choice(0, ['Which Tanzanian volcano is still active?', ['Ol Doinyo Lengai', 'Kilimanjaro', 'Meru', 'Ngorongoro'], 'Ol Doinyo Lengai has erupted in recent decades.'], ['Volkano ipi ya Tanzania bado ni hai?', ['Ol Doinyo Lengai', 'Kilimanjaro', 'Meru', 'Ngorongoro'], 'Ol Doinyo Lengai imelipuka katika miongo ya karibuni.']),
      trueFalse(true, ['Lake Tanganyika lies in the western branch of the Rift Valley.', 'It fills a deep, long part of the western rift.'], ['Ziwa Tanganyika liko kwenye tawi la magharibi la Bonde la Ufa.', 'Limejaza sehemu ndefu na ya kina ya tawi hilo.']),
      choice(2, ['Ngorongoro is best described as:', ['A fold mountain', 'A river valley', 'A caldera', 'An oxbow lake'], 'The top of a large volcano collapsed.'], ['Ngorongoro inaelezwa vizuri kama:', ['Mlima wa mkunjo', 'Bonde la mto', 'Kaldera', 'Ziwa la pinde'], 'Kilele cha volkano kubwa kiliporomoka.']),
    ],
  },
  {
    id: 'maji-maji', subject: 'History',
    keywords: ['maji maji', 'majimaji', 'kinjekitile', 'german rule', 'colonial', 'independence', 'nyerere', 'uhuru', 'ukoloni', 'wajerumani'],
    en: {
      name: 'Maji Maji and the road to independence',
      summary: 'The Maji Maji war of 1905 to 1907 was a rising of many peoples in the south against German rule. It was defeated, but it showed that different communities could act together. That idea returned when TANU led Tanganyika to independence on 9 December 1961.',
      steps: ['Causes: forced cotton growing, taxes and harsh treatment.', 'Unity: Kinjekitile Ngwale of Ngarambe gave people the belief that sacred water, maji, would protect them.', 'Course: the rising spread from the Matumbi hills across the south.', 'Result: defeat, and a famine after crops were burnt.', 'Significance: later leaders learned the value of unity and chose a political struggle.'],
      example: 'Compare two moments. In 1905 communities joined through a shared belief. In the 1950s Julius Nyerere and TANU joined them through a shared party and a shared language, Kiswahili, and won without a war.',
      check: 'Was Maji Maji a failure? Give one argument for each side.', hint: 'Look at the result in 1907, and then at what people remembered later.',
    },
    sw: {
      name: 'Vita vya Maji Maji na safari ya uhuru',
      summary: 'Vita vya Maji Maji vya 1905 hadi 1907 vilikuwa upinzani wa makabila mengi ya kusini dhidi ya utawala wa Wajerumani. Vilishindwa, lakini vilionyesha kuwa jamii tofauti zinaweza kushirikiana. Wazo hilo lilirudi TANU ilipoiongoza Tanganyika kupata uhuru tarehe 9 Desemba 1961.',
      steps: ['Sababu: kulazimishwa kulima pamba, kodi na mateso.', 'Umoja: Kinjekitile Ngwale wa Ngarambe aliwapa watu imani kuwa maji yangewalinda.', 'Mwenendo: vita vilienea kutoka milima ya Matumbi hadi kusini yote.', 'Matokeo: kushindwa, na njaa baada ya mazao kuchomwa.', 'Umuhimu: viongozi wa baadaye walijifunza thamani ya umoja na wakachagua njia ya siasa.'],
      example: 'Linganisha nyakati mbili. Mwaka 1905 jamii ziliungana kwa imani moja. Miaka ya 1950 Julius Nyerere na TANU waliwaunganisha kwa chama kimoja na lugha moja, Kiswahili, wakashinda bila vita.',
      check: 'Je, Maji Maji ilikuwa kushindwa? Toa hoja moja kwa kila upande.', hint: 'Angalia matokeo ya 1907, kisha yale watu waliyokumbuka baadaye.',
    },
    questions: [
      choice(2, ['When did the Maji Maji war take place?', ['1884 to 1885', '1914 to 1918', '1905 to 1907', '1954 to 1961'], 'It began in July 1905 and ended in 1907.'], ['Vita vya Maji Maji vilitokea lini?', ['1884 hadi 1885', '1914 hadi 1918', '1905 hadi 1907', '1954 hadi 1961'], 'Vilianza Julai 1905 na kuisha 1907.']),
      choice(0, ['Who gave the movement its belief in sacred water?', ['Kinjekitile Ngwale', 'Julius Nyerere', 'Chief Mkwawa', 'Carl Peters'], 'Kinjekitile lived at Ngarambe.'], ['Nani alileta imani ya maji matakatifu?', ['Kinjekitile Ngwale', 'Julius Nyerere', 'Mtwa Mkwawa', 'Carl Peters'], 'Kinjekitile aliishi Ngarambe.']),
      trueFalse(true, ['Forced cotton growing was one cause of the war.', 'People had to work on cotton farms for very little pay.'], ['Kulazimishwa kulima pamba kulikuwa sababu mojawapo ya vita.', 'Watu walilazimishwa kulima pamba kwa malipo madogo sana.']),
      choice(1, ['On what date did Tanganyika become independent?', ['26 April 1964', '9 December 1961', '12 January 1964', '5 February 1967'], '26 April 1964 is the date of the Union with Zanzibar.'], ['Tanganyika ilipata uhuru tarehe gani?', ['26 Aprili 1964', '9 Desemba 1961', '12 Januari 1964', '5 Februari 1967'], '26 Aprili 1964 ni tarehe ya Muungano na Zanzibar.']),
    ],
  },
  {
    id: 'union-democracy', subject: 'Civics',
    keywords: ['union', 'democracy', 'government', 'constitution', 'citizenship', 'civics', 'election', 'muungano', 'demokrasia', 'serikali', 'katiba', 'uraia', 'uchaguzi'],
    en: {
      name: 'The Union and democracy',
      summary: 'The United Republic of Tanzania was formed on 26 April 1964, when Tanganyika and Zanzibar joined. In a democracy, citizens choose their leaders, and power is shared between three branches so that no one holds all of it.',
      steps: ['Parliament (Bunge) makes the laws.', 'The executive, led by the President, carries them out.', 'The judiciary (Mahakama) settles disputes and interprets the law.', 'Citizens take part by voting, speaking, and respecting the rights of others.'],
      example: 'A school works in a similar way. The student council proposes rules, the prefects help to carry them out, and the discipline committee hears complaints. If one person did all three, nobody could correct their mistakes.',
      check: 'Why is it useful that courts are separate from the government?', hint: 'Imagine a dispute between a citizen and the government.',
    },
    sw: {
      name: 'Muungano na demokrasia',
      summary: 'Jamhuri ya Muungano wa Tanzania iliundwa tarehe 26 Aprili 1964, Tanganyika na Zanzibar zilipoungana. Katika demokrasia, wananchi huchagua viongozi, na madaraka hugawanywa katika mihimili mitatu ili mtu mmoja asiwe na yote.',
      steps: ['Bunge hutunga sheria.', 'Serikali, ikiongozwa na Rais, hutekeleza sheria.', 'Mahakama hutatua migogoro na kutafsiri sheria.', 'Wananchi hushiriki kwa kupiga kura, kutoa maoni na kuheshimu haki za wengine.'],
      example: 'Shule hufanya kazi kwa njia inayofanana. Baraza la wanafunzi hupendekeza kanuni, viranja husaidia kuzitekeleza, na kamati ya nidhamu husikiliza malalamiko. Mtu mmoja angefanya yote, hakuna ambaye angeweza kurekebisha makosa yake.',
      check: 'Kwa nini ni vizuri mahakama kuwa tofauti na serikali?', hint: 'Fikiria mgogoro kati ya mwananchi na serikali.',
    },
    questions: [
      choice(3, ['When was the Union of Tanganyika and Zanzibar formed?', ['9 December 1961', '12 January 1964', '7 July 1954', '26 April 1964'], 'Union Day is celebrated on 26 April.'], ['Muungano wa Tanganyika na Zanzibar uliundwa lini?', ['9 Desemba 1961', '12 Januari 1964', '7 Julai 1954', '26 Aprili 1964'], 'Sikukuu ya Muungano ni 26 Aprili.']),
      choice(0, ['Which branch makes the laws?', ['Parliament', 'Judiciary', 'Police', 'Cabinet'], 'Parliament (Bunge) is the legislature.'], ['Muhimili upi hutunga sheria?', ['Bunge', 'Mahakama', 'Polisi', 'Baraza la Mawaziri'], 'Bunge ndilo hutunga sheria.']),
      trueFalse(true, ['The judiciary interprets the law.', 'Courts decide how the law applies to a case.'], ['Mahakama hutafsiri sheria.', 'Mahakama huamua jinsi sheria inavyotumika katika kesi.']),
      trueFalse(false, ['In a democracy, one leader should hold all the power.', 'Power is divided so that each branch can check the others.'], ['Katika demokrasia, kiongozi mmoja anapaswa kuwa na madaraka yote.', 'Madaraka hugawanywa ili kila muhimili udhibiti mingine.']),
    ],
  },
  {
    id: 'english-tenses', subject: 'English',
    keywords: ['tense', 'tenses', 'past tense', 'present perfect', 'grammar', 'verb', 'nyakati za kiingereza', 'sarufi ya kiingereza'],
    en: {
      name: 'English tenses',
      summary: 'A tense shows when something happens. Kiswahili changes a small part inside the verb: na-na-soma, ni-li-soma, ni-ta-soma. English changes the verb or adds a helper: I read, I read (past), I will read.',
      steps: ['Decide when the action happens: now, regularly, before or later.', 'Regular habit: present simple (She walks to school).', 'Happening now: present continuous (She is walking).', 'Finished at a known time: past simple (She walked yesterday).', 'Finished, with a result now: present perfect (She has arrived).'],
      example: '"Yesterday I go to Arusha" is a common mistake. "Yesterday" is a finished time, so use the past simple: "Yesterday I went to Arusha."',
      check: 'Correct this sentence: "She has finished her homework last night."', hint: '"Last night" is a finished time.',
    },
    sw: {
      name: 'Nyakati za Kiingereza',
      summary: 'Wakati huonyesha tendo linatokea lini. Kiswahili hubadilisha kiambishi ndani ya kitenzi: ninasoma, nilisoma, nitasoma. Kiingereza hubadilisha kitenzi au huongeza kitenzi kisaidizi: I read, I read (jana), I will read.',
      steps: ['Amua tendo linatokea lini: sasa, kila siku, zamani au baadaye.', 'Mazoea: present simple (She walks to school).', 'Linaendelea sasa: present continuous (She is walking).', 'Lilimalizika muda unaojulikana: past simple (She walked yesterday).', 'Limemalizika na matokeo yapo sasa: present perfect (She has arrived).'],
      example: '"Yesterday I go to Arusha" ni kosa la kawaida. "Yesterday" ni muda uliopita, hivyo tumia past simple: "Yesterday I went to Arusha."',
      check: 'Sahihisha sentensi hii: "She has finished her homework last night."', hint: '"Last night" ni muda uliokwisha.',
    },
    questions: [
      choice(1, ['Choose the correct sentence.', ['Yesterday I go to Arusha.', 'Yesterday I went to Arusha.', 'Yesterday I have gone to Arusha.', 'Yesterday I am going to Arusha.'], '"Yesterday" needs the past simple.'], ['Chagua sentensi sahihi ya Kiingereza.', ['Yesterday I go to Arusha.', 'Yesterday I went to Arusha.', 'Yesterday I have gone to Arusha.', 'Yesterday I am going to Arusha.'], '"Yesterday" huhitaji past simple.']),
      choice(2, ['She ___ to school every day.', ['walk', 'is walking', 'walks', 'walked'], 'A habit uses the present simple, with -s for she.'], ['Kamilisha: She ___ to school every day.', ['walk', 'is walking', 'walks', 'walked'], 'Mazoea hutumia present simple, na -s kwa "she".']),
      trueFalse(false, ['"I have seen him last week" is correct.', 'With "last week" use the past simple: I saw him last week.'], ['"I have seen him last week" ni sahihi.', 'Kwa "last week" tumia past simple: I saw him last week.']),
      choice(0, ['Look! The baby ___.', ['is sleeping', 'sleeps', 'slept', 'has sleep'], '"Look!" shows it is happening now.'], ['Kamilisha: Look! The baby ___.', ['is sleeping', 'sleeps', 'slept', 'has sleep'], '"Look!" huonyesha linatokea sasa.']),
    ],
  },
  {
    id: 'methali', subject: 'Kiswahili',
    keywords: ['methali', 'proverb', 'fasihi', 'nahau', 'fasihi simulizi', 'swahili proverbs', 'kiswahili'],
    en: {
      name: 'Swahili proverbs (methali)',
      summary: 'A methali is a short, fixed saying that carries wisdom through a picture. The words have a surface meaning and a deeper meaning, and exam questions usually ask for the deeper one.',
      steps: ['Read the proverb and picture it.', 'State the surface meaning.', 'Ask what it teaches about people.', 'Give a situation from daily life where it fits.'],
      example: '"Haba na haba hujaza kibaba." Surface: little by little fills the measure. Deeper: small, steady effort brings big results, like revising for twenty minutes every evening.',
      check: 'What does "Asiyefunzwa na mamaye hufunzwa na ulimwengu" teach?', hint: 'Who teaches you more gently, your family or the world?',
    },
    sw: {
      name: 'Methali',
      summary: 'Methali ni kauli fupi yenye hekima inayotumia taswira. Ina maana ya nje na maana ya ndani, na mitihani mara nyingi huuliza maana ya ndani.',
      steps: ['Soma methali na uione akilini.', 'Eleza maana ya nje.', 'Jiulize inafundisha nini kuhusu watu.', 'Toa mfano wa maisha ya kila siku unaoendana nayo.'],
      example: '"Haba na haba hujaza kibaba." Maana ya nje: kidogokidogo hujaza kipimo. Maana ya ndani: juhudi ndogo za kila siku huleta mafanikio makubwa, kama kujisomea dakika ishirini kila jioni.',
      check: '"Asiyefunzwa na mamaye hufunzwa na ulimwengu" inafundisha nini?', hint: 'Nani hukufundisha kwa upole zaidi, familia au ulimwengu?',
    },
    questions: [
      choice(1, ['What does "Haba na haba hujaza kibaba" teach?', ['To hurry', 'Small steady effort adds up', 'To share food', 'To avoid work'], 'Little by little fills the measure.'], ['"Haba na haba hujaza kibaba" inafundisha nini?', ['Kufanya haraka', 'Juhudi ndogo za mara kwa mara huleta mafanikio', 'Kugawana chakula', 'Kukwepa kazi'], 'Kidogokidogo hujaza kipimo.']),
      choice(2, ['Complete: "Kuuliza si ..."', ['kazi', 'rahisi', 'ujinga', 'vizuri'], 'Asking is not foolishness: it is how we learn.'], ['Kamilisha: "Kuuliza si ..."', ['kazi', 'rahisi', 'ujinga', 'vizuri'], 'Kuuliza ndiyo njia ya kujifunza.']),
      trueFalse(true, ['A methali has a surface meaning and a deeper meaning.', 'The picture is on the surface and the lesson is underneath.'], ['Methali ina maana ya nje na maana ya ndani.', 'Taswira iko nje na funzo liko ndani.']),
      choice(0, ['Which proverb is about unity?', ['Umoja ni nguvu, utengano ni udhaifu', 'Haraka haraka haina baraka', 'Mtaka cha mvunguni sharti ainame', 'Akiba haiozi'], 'Unity is strength, division is weakness.'], ['Methali ipi inahusu umoja?', ['Umoja ni nguvu, utengano ni udhaifu', 'Haraka haraka haina baraka', 'Mtaka cha mvunguni sharti ainame', 'Akiba haiozi'], 'Inasisitiza kushirikiana.']),
    ],
  },
];
