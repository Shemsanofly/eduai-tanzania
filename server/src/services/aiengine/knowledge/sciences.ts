import { choice, numeric, trueFalse, type KnowledgeTopic } from './types.js';

export const sciences: KnowledgeTopic[] = [
  {
    id: 'photosynthesis', subject: 'Biology',
    keywords: ['photosynthesis', 'chlorophyll', 'usanisinuru', 'klorofili', 'how plants make food', 'plants make food', 'mimea hutengeneza'],
    en: {
      name: 'Photosynthesis',
      summary: 'Photosynthesis is how green plants make their own food. Chlorophyll, the green colour in the leaf, catches sunlight and uses its energy to turn water and carbon dioxide into sugar. Oxygen is released.',
      steps: ['Roots take in water, which travels up to the leaves.', 'Carbon dioxide enters the leaf through tiny holes called stomata.', 'Chlorophyll in the chloroplasts absorbs light energy.', 'The energy joins water and carbon dioxide into glucose.', 'Oxygen leaves through the stomata, and extra glucose is stored as starch.'],
      example: 'Maize in Iringa grows quickly in the sunny weeks after the rains, because it has both light and water. The same maize planted under a thick mango tree stays small and pale, because little light reaches it.',
      check: 'What would happen to a plant kept in a dark cupboard for two weeks, and why?', hint: 'Think about which of the needed things is missing.',
    },
    sw: {
      name: 'Usanisinuru',
      summary: 'Usanisinuru ni jinsi mimea ya kijani inavyojitengenezea chakula. Klorofili, rangi ya kijani ya jani, hunasa mwanga wa jua na kutumia nishati yake kubadilisha maji na kaboni dayoksaidi kuwa sukari. Oksijeni hutolewa.',
      steps: ['Mizizi hufyonza maji, ambayo husafiri hadi kwenye majani.', 'Kaboni dayoksaidi huingia kwenye jani kupitia vitundu vidogo viitwavyo stomata.', 'Klorofili iliyo ndani ya kloroplasti hufyonza nishati ya mwanga.', 'Nishati hiyo huunganisha maji na kaboni dayoksaidi kuwa glukosi.', 'Oksijeni hutoka kupitia stomata, na glukosi ya ziada huhifadhiwa kama wanga.'],
      example: 'Mahindi ya Iringa hukua haraka wiki za jua baada ya mvua, kwa sababu yana mwanga na maji. Mahindi hayohayo yakipandwa chini ya mwembe mnene hubaki madogo na ya njano, kwa sababu mwanga ni hafifu.',
      check: 'Nini kitatokea kwa mmea ukiwekwa kabatini gizani kwa wiki mbili, na kwa nini?', hint: 'Fikiria ni kitu gani kinachohitajika ambacho hakipo.',
    },
    questions: [
      choice(1, ['Which gas do plants take in for photosynthesis?', ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Hydrogen'], 'Carbon dioxide enters through the stomata.'],
        ['Mimea huchukua gesi gani wakati wa usanisinuru?', ['Oksijeni', 'Kaboni dayoksaidi', 'Naitrojeni', 'Haidrojeni'], 'Kaboni dayoksaidi huingia kupitia stomata.']),
      choice(0, ['Which part of the plant cell contains chlorophyll?', ['Chloroplast', 'Nucleus', 'Cell wall', 'Vacuole'], 'Chlorophyll is found in the chloroplasts.'],
        ['Sehemu gani ya seli ya mmea ina klorofili?', ['Kloroplasti', 'Kiini', 'Ukuta wa seli', 'Vakuoli'], 'Klorofili hupatikana ndani ya kloroplasti.']),
      trueFalse(false, ['Photosynthesis can take place in complete darkness.', 'Light is the source of energy for the process.'], ['Usanisinuru unaweza kufanyika gizani kabisa kwenye mimea.', 'Mwanga ndio chanzo cha nishati ya mchakato huu.']),
      choice(2, ['In what form do most plants store extra glucose?', ['Protein', 'Fat', 'Starch', 'Oxygen'], 'Glucose is joined into starch, which can be tested with iodine.'],
        ['Mimea mingi huhifadhi glukosi ya ziada katika hali gani?', ['Protini', 'Mafuta', 'Wanga', 'Oksijeni'], 'Glukosi huunganishwa kuwa wanga, unaoweza kupimwa kwa iodini.']),
      choice(3, ['Through which openings do gases enter and leave a leaf?', ['Veins', 'Roots', 'Petals', 'Stomata'], 'Stomata are mostly on the lower side of the leaf.'],
        ['Gesi huingia na kutoka kwenye majani kupitia wapi?', ['Mishipa', 'Mizizi', 'Petali', 'Stomata'], 'Stomata nyingi ziko upande wa chini wa jani.']),
    ],
  },
  {
    id: 'cell-structure', subject: 'Biology',
    keywords: ['cell structure', 'cell', 'nucleus', 'mitochondria', 'organelle', 'seli', 'kiini'],
    en: {
      name: 'Cell structure',
      summary: 'Every living thing is made of cells. A cell is like a small town: each part has its own job, and together they keep the town alive.',
      steps: ['Learn the parts all cells share: membrane, cytoplasm and nucleus.', 'Learn what each does: the membrane controls what enters, the nucleus gives instructions, and mitochondria release energy.', 'Learn the extras of plant cells: cell wall, chloroplasts and a large vacuole.', 'Draw both and label them side by side.'],
      example: 'Think of Kariakoo market. The gates are the membrane, the market office is the nucleus, and the generators are the mitochondria. A plant cell also has a strong outer fence, the cell wall.',
      check: 'Why does a muscle cell need more mitochondria than a skin cell?', hint: 'Which of the two uses more energy?',
    },
    sw: {
      name: 'Muundo wa seli',
      summary: 'Kila kiumbe hai kimeundwa kwa seli. Seli ni kama mji mdogo: kila sehemu ina kazi yake, na kwa pamoja huufanya mji uishi.',
      steps: ['Jifunze sehemu zilizo katika seli zote: utando, saitoplazimu na kiini.', 'Jifunze kazi ya kila moja: utando hudhibiti kinachoingia, kiini hutoa maelekezo, na mitokondria hutoa nishati.', 'Jifunze ziada za seli ya mmea: ukuta wa seli, kloroplasti na vakuoli kubwa.', 'Zichore zote mbili na uweke majina.'],
      example: 'Fikiria soko la Kariakoo. Mageti ni utando, ofisi ya soko ni kiini, na jenereta ni mitokondria. Seli ya mmea ina pia uzio imara wa nje, yaani ukuta wa seli.',
      check: 'Kwa nini seli ya msuli inahitaji mitokondria nyingi kuliko seli ya ngozi?', hint: 'Ipi kati ya hizo hutumia nishati zaidi?',
    },
    questions: [
      choice(2, ['Which part controls the activities of the cell?', ['Cell wall', 'Vacuole', 'Nucleus', 'Cytoplasm'], 'The nucleus holds the genetic instructions.'], ['Sehemu gani hudhibiti shughuli za seli?', ['Ukuta wa seli', 'Vakuoli', 'Kiini', 'Saitoplazimu'], 'Kiini hubeba maelekezo ya kijenetiki.']),
      choice(1, ['Which part is found in plant cells but not in animal cells?', ['Nucleus', 'Cell wall', 'Cell membrane', 'Mitochondria'], 'Animal cells have only a membrane, no wall.'], ['Sehemu ipi iko katika seli za mimea lakini si za wanyama?', ['Kiini', 'Ukuta wa seli', 'Utando wa seli', 'Mitokondria'], 'Seli za wanyama zina utando tu, hazina ukuta.']),
      trueFalse(true, ['Mitochondria release energy from food.', 'They are where respiration takes place.'], ['Mitokondria hutoa nishati kutoka kwenye chakula.', 'Ndipo upumuaji wa seli hufanyika.']),
      trueFalse(false, ['The cell membrane lets everything pass freely.', 'It is selective: it controls what enters and leaves.'], ['Utando wa seli huruhusu kila kitu kupita.', 'Huchagua: hudhibiti kinachoingia na kutoka.']),
    ],
  },
  {
    id: 'malaria', subject: 'Biology',
    keywords: ['malaria', 'mosquito', 'plasmodium', 'anopheles', 'mbu', 'homa', 'disease', 'infection'],
    en: {
      name: 'Malaria: cause and prevention',
      summary: 'Malaria is caused by a tiny parasite called Plasmodium. It is carried from person to person by the bite of the female Anopheles mosquito. Dirty water does not cause it, but still water lets mosquitoes breed.',
      steps: ['An infected mosquito bites and the parasite enters the blood.', 'The parasite grows in the liver, then in red blood cells.', 'Cells burst and the person gets fever and chills.', 'Another mosquito bites this person and carries the parasite on.', 'Prevention breaks this chain: treated nets, removing still water, and early testing and treatment.'],
      example: 'A village near Ifakara emptied old tyres and tins that held rain water and slept under treated nets. Mosquitoes had fewer places to breed and fewer people to bite, so the chain was broken in two places.',
      check: 'At which step of the chain does a treated net help?', hint: 'What does the net stop the mosquito from doing?',
    },
    sw: {
      name: 'Malaria: chanzo na kinga',
      summary: 'Malaria husababishwa na kimelea kidogo kiitwacho Plasmodium. Huambukizwa kwa kuumwa na mbu jike aina ya Anofelesi. Maji machafu hayasababishi malaria, lakini maji yaliyotuama ni mazalia ya mbu.',
      steps: ['Mbu mwenye vimelea huuma na vimelea huingia kwenye damu.', 'Vimelea hukua kwenye ini, kisha kwenye chembe nyekundu za damu.', 'Chembe hupasuka na mtu hupata homa na baridi.', 'Mbu mwingine humuuma mtu huyo na kubeba vimelea.', 'Kinga hukata mnyororo huu: vyandarua vyenye dawa, kuondoa maji yaliyotuama, na kupima na kutibu mapema.'],
      example: 'Kijiji karibu na Ifakara kilimwaga maji kwenye matairi na makopo ya zamani na kulala kwenye vyandarua vyenye dawa. Mbu walikosa mazalia na watu wa kuuma, hivyo mnyororo ulikatwa sehemu mbili.',
      check: 'Chandarua chenye dawa husaidia katika hatua ipi ya mnyororo?', hint: 'Chandarua humzuia mbu kufanya nini?',
    },
    questions: [
      choice(0, ['What causes malaria?', ['A Plasmodium parasite', 'A virus', 'Dirty water', 'Cold weather'], 'The mosquito only carries the parasite.'], ['Malaria husababishwa na nini?', ['Kimelea cha Plasmodium', 'Virusi', 'Maji machafu', 'Baridi'], 'Mbu hubeba tu kimelea hicho.']),
      choice(3, ['Which mosquito spreads malaria?', ['Male Anopheles', 'Female Culex', 'Male Aedes', 'Female Anopheles'], 'Females need blood to produce eggs.'], ['Mbu yupi hueneza malaria?', ['Anofelesi dume', 'Kyuleksi jike', 'Aedesi dume', 'Anofelesi jike'], 'Jike huhitaji damu ili kutaga mayai.']),
      trueFalse(true, ['Removing still water helps to prevent malaria.', 'Mosquitoes lay their eggs in still water.'], ['Kuondoa maji yaliyotuama husaidia kuzuia malaria.', 'Mbu hutaga mayai kwenye maji yaliyotuama.']),
      choice(2, ['Which blood cells does the parasite attack?', ['White blood cells', 'Platelets', 'Red blood cells', 'None'], 'Their bursting causes the fever.'], ['Vimelea hushambulia chembe gani za damu?', ['Chembe nyeupe', 'Chembe sahani', 'Chembe nyekundu', 'Hakuna'], 'Kupasuka kwake husababisha homa.']),
    ],
  },
  {
    id: 'density', subject: 'Physics',
    keywords: ['density', 'float', 'sink', 'mass', 'volume', 'msongamano', 'densiti', 'tungamo', 'ujazo', 'kuelea'],
    en: {
      name: 'Density',
      summary: 'Density tells you how much mass is packed into a space: density = mass ÷ volume. Objects less dense than water float, and denser ones sink.',
      steps: ['Measure the mass, for example with a beam balance.', 'Find the volume. For an odd shape, see how much water it pushes up in a measuring cylinder.', 'Divide mass by volume.', 'Compare with water, which is 1 g/cm³.'],
      example: 'A stone from the shore of Lake Victoria has a mass of 60 g and raises the water from 50 cm³ to 74 cm³. Its volume is 24 cm³, so its density is 60 ÷ 24 = 2.5 g/cm³. It is denser than water, so it sinks.',
      check: 'A block of wood has mass 30 g and volume 50 cm³. Will it float?', hint: 'Work out its density and compare it with 1 g/cm³.',
    },
    sw: {
      name: 'Msongamano (densiti)',
      summary: 'Msongamano huonyesha tungamo iliyomo katika nafasi: msongamano = tungamo ÷ ujazo. Vitu vyenye msongamano mdogo kuliko maji huelea, na vyenye mkubwa huzama.',
      steps: ['Pima tungamo, kwa mfano kwa mizani.', 'Tafuta ujazo. Kwa umbo lisilo la kawaida, angalia maji yanapanda kiasi gani kwenye silinda ya kupimia.', 'Gawanya tungamo kwa ujazo.', 'Linganisha na maji, ambayo ni g/cm³ 1.'],
      example: 'Jiwe kutoka ufukwe wa Ziwa Victoria lina tungamo ya g 60 na linapandisha maji kutoka cm³ 50 hadi 74. Ujazo wake ni cm³ 24, hivyo msongamano ni 60 ÷ 24 = g/cm³ 2.5. Ni mkubwa kuliko wa maji, hivyo linazama.',
      check: 'Kipande cha mbao kina tungamo ya g 30 na ujazo wa cm³ 50. Kitaelea?', hint: 'Tafuta msongamano wake na ulinganishe na g/cm³ 1.',
    },
    questions: [
      choice(0, ['Which formula gives density?', ['mass ÷ volume', 'mass × volume', 'volume ÷ mass', 'mass + volume'], 'Density is mass per unit of volume.'], ['Kanuni ipi hutoa msongamano?', ['tungamo ÷ ujazo', 'tungamo × ujazo', 'ujazo ÷ tungamo', 'tungamo + ujazo'], 'Msongamano ni tungamo kwa kila kizio cha ujazo.']),
      trueFalse(true, ['An object with density 0.8 g/cm³ floats in water.', 'It is less dense than water (1 g/cm³).'], ['Kitu chenye msongamano wa g/cm³ 0.8 huelea kwenye maji.', 'Ni mdogo kuliko wa maji (g/cm³ 1).']),
      choice(2, ['How can you find the volume of an irregular stone?', ['With a ruler', 'With a thermometer', 'By the water it displaces', 'By its colour'], 'The rise in water level equals the volume of the stone.'], ['Unawezaje kupata ujazo wa jiwe lisilo na umbo maalumu?', ['Kwa rula', 'Kwa kipimajoto', 'Kwa maji yanayosogezwa', 'Kwa rangi yake'], 'Kupanda kwa maji ni sawa na ujazo wa jiwe.']),
    ],
    generate: (i) => {
      const [d, v] = [2 + (i % 7), 5 * (2 + (i % 5))];
      return numeric(d, [`A metal block has mass ${d * v} g and volume ${v} cm³. Find its density in g/cm³.`, `${d * v} ÷ ${v} = ${d}.`], [`Kipande cha metali kina tungamo ya g ${d * v} na ujazo wa cm³ ${v}. Tafuta msongamano kwa g/cm³.`, `${d * v} ÷ ${v} = ${d}.`]);
    },
  },
  {
    id: 'forces', subject: 'Physics',
    keywords: ['newton', 'force', 'forces', 'motion', 'inertia', 'acceleration', 'kani', 'mwendo', 'mchapuko'],
    en: {
      name: "Forces and Newton's laws",
      summary: "A force is a push or a pull. Newton's laws say that things keep doing what they are doing until a force acts, that a bigger force gives a bigger acceleration (F = m × a), and that forces always come in pairs.",
      steps: ['First law: without an unbalanced force, rest stays rest and motion stays motion.', 'Second law: F = m × a, with force in newtons, mass in kilograms and acceleration in m/s².', 'Third law: when A pushes B, B pushes A equally hard in the opposite direction.', 'In a problem, draw the forces first, then choose the law.'],
      example: 'When a daladala brakes suddenly, the passengers lean forward. The bus stopped, but their bodies kept moving. That is the first law, and it is why seat belts matter.',
      check: 'A 50 kg load speeds up at 2 m/s². What force is needed?', hint: 'Use F = m × a.',
    },
    sw: {
      name: 'Kani na sheria za Newton',
      summary: 'Kani ni msukumo au mvuto. Sheria za Newton husema kitu huendelea kilivyo hadi kani itende, kani kubwa hutoa mchapuko mkubwa (F = m × a), na kani huja kwa jozi.',
      steps: ['Sheria ya kwanza: bila kani isiyosawazishwa, kilichotulia hubaki kimetulia na kinachotembea huendelea.', 'Sheria ya pili: F = m × a, kani kwa newton, tungamo kwa kilogramu na mchapuko kwa m/s².', 'Sheria ya tatu: A ikisukuma B, B huisukuma A kwa nguvu sawa upande wa pili.', 'Katika swali, chora kani kwanza, kisha chagua sheria.'],
      example: 'Daladala ikifunga breki ghafla, abiria huinama mbele. Basi limesimama lakini miili yao inaendelea. Hiyo ni sheria ya kwanza, na ndiyo sababu mkanda ni muhimu.',
      check: 'Mzigo wa kg 50 unaongeza mwendo kwa m/s² 2. Kani inayohitajika ni ngapi?', hint: 'Tumia F = m × a.',
    },
    questions: [
      numeric(20, ['What force in newtons gives a 4 kg mass an acceleration of 5 m/s²?', 'F = 4 × 5 = 20 N.'], ['Kani ya newton ngapi huipa tungamo ya kg 4 mchapuko wa m/s² 5?', 'F = 4 × 5 = N 20.']),
      choice(1, ['Passengers lean forward when a bus brakes. Which law explains this?', ["Newton's third law", "Newton's first law", "Hooke's law", "Ohm's law"], 'Their bodies tend to keep moving: inertia.'], ['Abiria huinama mbele basi linapofunga breki. Sheria ipi inaeleza?', ['Sheria ya tatu ya Newton', 'Sheria ya kwanza ya Newton', 'Sheria ya Hooke', 'Sheria ya Ohm'], 'Miili yao huelekea kuendelea na mwendo: inesha.']),
      trueFalse(true, ['Action and reaction forces are equal in size.', 'They are equal and act in opposite directions on different objects.'], ['Kani ya kitendo na ya mjibizo ni sawa kwa ukubwa.', 'Ni sawa na hutenda pande zinazopingana kwenye vitu tofauti.']),
      choice(3, ['What is the unit of force?', ['Joule', 'Kilogram', 'Watt', 'Newton'], 'One newton gives 1 kg an acceleration of 1 m/s².'], ['Kizio cha kani ni kipi?', ['Joule', 'Kilogramu', 'Watt', 'Newton'], 'Newton moja huipa kg 1 mchapuko wa m/s² 1.']),
    ],
  },
  {
    id: 'electricity', subject: 'Physics',
    keywords: ['ohm', 'electricity', 'current', 'voltage', 'resistance', 'circuit', 'umeme', 'mkondo', 'volteji', 'ukinzani', 'sakiti'],
    en: {
      name: "Electricity and Ohm's law",
      summary: "Electric current is the flow of charge. Voltage pushes it and resistance slows it. Ohm's law joins the three: V = I × R.",
      steps: ['Write down what you know: voltage V, current I or resistance R.', 'Choose the form you need: V = I × R, I = V ÷ R or R = V ÷ I.', 'Put in the numbers with their units.', 'In series, add resistances. In parallel, the total is smaller than the smallest one.'],
      example: 'Think of water in a pipe from a tank on a roof. A higher tank pushes harder (voltage), a narrow pipe slows the flow (resistance), and the water that comes out is the current. A 12 V solar battery across a 6 Ω lamp gives 12 ÷ 6 = 2 A.',
      check: 'What happens to the current if you replace the lamp with one of 12 Ω?', hint: 'The voltage is the same and the resistance is doubled.',
    },
    sw: {
      name: 'Umeme na sheria ya Ohm',
      summary: 'Mkondo wa umeme ni mtiririko wa chaji. Volteji huusukuma na ukinzani huupunguza. Sheria ya Ohm huunganisha vitu hivi vitatu: V = I × R.',
      steps: ['Andika unachokijua: volteji V, mkondo I au ukinzani R.', 'Chagua kanuni: V = I × R, I = V ÷ R au R = V ÷ I.', 'Weka namba pamoja na vizio.', 'Katika mfuatano, jumlisha ukinzani. Katika sambamba, jumla ni ndogo kuliko ukinzani mdogo zaidi.'],
      example: 'Fikiria maji kwenye bomba kutoka tangi la juu ya paa. Tangi la juu zaidi husukuma zaidi (volteji), bomba jembamba hupunguza (ukinzani), na maji yanayotoka ni mkondo. Betri ya sola ya V 12 kwenye taa ya Ω 6 hutoa 12 ÷ 6 = A 2.',
      check: 'Mkondo utakuwaje ukibadilisha taa na kuweka ya Ω 12?', hint: 'Volteji ni ileile na ukinzani umeongezeka mara mbili.',
    },
    questions: [
      choice(1, ['Which instrument measures current?', ['Voltmeter', 'Ammeter', 'Thermometer', 'Barometer'], 'An ammeter is connected in series.'], ['Kifaa gani hupima mkondo?', ['Voltimita', 'Amita', 'Kipimajoto', 'Barometa'], 'Amita huunganishwa kwa mfuatano.']),
      trueFalse(true, ['Doubling the voltage across a fixed resistor doubles the current.', 'I = V ÷ R, so I grows with V.'], ['Kuongeza volteji mara mbili kwenye kizuizi kilekile huongeza mkondo mara mbili.', 'I = V ÷ R, hivyo I huongezeka pamoja na V.']),
      numeric(9, ['Resistors of 4 Ω and 5 Ω are in series. Find the total in ohms.', '4 + 5 = 9.'], ['Vizuizi vya Ω 4 na Ω 5 viko kwa mfuatano. Tafuta jumla kwa ohm.', '4 + 5 = 9.']),
    ],
    generate: (i) => {
      const [current, r] = [1 + (i % 5), 3 + ((i * 2) % 8)];
      return numeric(current, [`A ${current * r} V battery is connected to a ${r} Ω resistor. Find the current in amperes.`, `I = V ÷ R = ${current * r} ÷ ${r} = ${current}.`], [`Betri ya V ${current * r} imeunganishwa na kizuizi cha Ω ${r}. Tafuta mkondo kwa ampea.`, `I = V ÷ R = ${current * r} ÷ ${r} = ${current}.`]);
    },
  },
  {
    id: 'acids-bases', subject: 'Chemistry',
    keywords: ['acid', 'acids', 'base', 'bases', 'alkali', 'ph', 'neutralisation', 'neutralization', 'litmus', 'asidi', 'besi', 'alkali', 'litimasi'],
    en: {
      name: 'Acids and bases',
      summary: 'Acids taste sour and turn blue litmus red. Bases feel slippery and turn red litmus blue. The pH scale runs from 0 (strong acid) through 7 (neutral) to 14 (strong base). Together they neutralise each other and make salt and water.',
      steps: ['Test with litmus: red means acid, blue means base.', 'Use universal indicator to find the pH.', 'Below 7 is acidic, 7 is neutral, above 7 is basic.', 'To neutralise, add the opposite a little at a time and test again.'],
      example: 'Farmers in Kagera add lime, a base, to soil that is too acidic. The lime neutralises the acid and the beans grow better. In your stomach, an antacid tablet does the same job.',
      check: 'Lemon juice has a pH of about 2. What colour will blue litmus become in it?', hint: 'Is a pH of 2 above or below 7?',
    },
    sw: {
      name: 'Asidi na besi',
      summary: 'Asidi zina ladha chachu na hubadilisha litimasi ya bluu kuwa nyekundu. Besi huteleza na hubadilisha litimasi nyekundu kuwa bluu. Kipimo cha pH huanzia 0 (asidi kali) kupitia 7 (katikati) hadi 14 (besi kali). Zikichanganywa husawazishana na kutoa chumvi na maji.',
      steps: ['Pima kwa litimasi: nyekundu ni asidi, bluu ni besi.', 'Tumia kionyeshi cha jumla kupata pH.', 'Chini ya 7 ni asidi, 7 ni katikati, juu ya 7 ni besi.', 'Kusawazisha, ongeza kinyume chake kidogokidogo na upime tena.'],
      example: 'Wakulima wa Kagera huweka chokaa, ambayo ni besi, kwenye udongo wenye asidi nyingi. Chokaa husawazisha asidi na maharage hustawi. Tumboni, dawa ya kiungulia hufanya kazi hiyohiyo.',
      check: 'Maji ya limau yana pH ya takriban 2. Litimasi ya bluu itakuwa rangi gani?', hint: 'pH ya 2 iko juu au chini ya 7?',
    },
    questions: [
      choice(0, ['What colour does blue litmus turn in an acid?', ['Red', 'Green', 'It stays blue', 'Yellow'], 'Acids turn blue litmus red.'], ['Litimasi ya bluu huwa rangi gani kwenye asidi?', ['Nyekundu', 'Kijani', 'Hubaki bluu', 'Njano'], 'Asidi hubadilisha litimasi ya bluu kuwa nyekundu.']),
      numeric(7, ['What is the pH of a neutral solution?', 'Pure water is neutral with a pH of 7.'], ['pH ya kimiminika kisicho asidi wala besi ni ngapi?', 'Maji safi yana pH ya 7.']),
      choice(2, ['An acid and a base react to give:', ['Only water', 'Only salt', 'Salt and water', 'Oxygen'], 'This is neutralisation.'], ['Asidi na besi zikichangamana hutoa:', ['Maji tu', 'Chumvi tu', 'Chumvi na maji', 'Oksijeni'], 'Huu ni usawazishaji.']),
      trueFalse(true, ['Lime can be used to treat acidic soil.', 'Lime is a base, so it neutralises the acid.'], ['Chokaa inaweza kutumika kutibu udongo wenye asidi.', 'Chokaa ni besi, hivyo husawazisha asidi.']),
    ],
  },
  {
    id: 'atomic-structure', subject: 'Chemistry',
    keywords: ['atom', 'atomic', 'proton', 'neutron', 'electron', 'periodic table', 'atomu', 'protoni', 'elektroni', 'nutroni', 'jedwali la elementi'],
    en: {
      name: 'Atomic structure',
      summary: 'Everything is made of atoms. In the centre is a tiny nucleus with positive protons and neutral neutrons. Light negative electrons move around it in shells.',
      steps: ['The atomic number is the number of protons. It decides which element it is.', 'In a neutral atom the electrons equal the protons.', 'Mass number minus atomic number gives the neutrons.', 'Fill the shells from the inside: 2, then 8, then 8 for the first 20 elements.'],
      example: 'Sodium, part of the salt from the Uvinza salt works, has atomic number 11 and mass number 23. So it has 11 protons, 11 electrons and 23 - 11 = 12 neutrons, arranged 2, 8, 1.',
      check: 'Chlorine has atomic number 17. How are its electrons arranged?', hint: 'Put 2 in the first shell, 8 in the second, and see how many are left.',
    },
    sw: {
      name: 'Muundo wa atomu',
      summary: 'Kila kitu kimeundwa kwa atomu. Katikati kuna kiini kidogo chenye protoni chanya na nutroni zisizo na chaji. Elektroni nyepesi zenye chaji hasi huzunguka katika mizingo.',
      steps: ['Namba ya atomu ni idadi ya protoni. Ndiyo huamua ni elementi gani.', 'Katika atomu isiyo na chaji, elektroni ni sawa na protoni.', 'Namba ya masi toa namba ya atomu hutoa nutroni.', 'Jaza mizingo kuanzia ndani: 2, kisha 8, kisha 8 kwa elementi 20 za kwanza.'],
      example: 'Sodiamu, sehemu ya chumvi ya Uvinza, ina namba ya atomu 11 na namba ya masi 23. Hivyo ina protoni 11, elektroni 11 na nutroni 23 - 11 = 12, zikipangwa 2, 8, 1.',
      check: 'Klorini ina namba ya atomu 17. Elektroni zake zimepangwaje?', hint: 'Weka 2 mzingo wa kwanza, 8 wa pili, kisha uone zimebaki ngapi.',
    },
    questions: [
      choice(1, ['Which particle has a negative charge?', ['Proton', 'Electron', 'Neutron', 'Nucleus'], 'Protons are positive and neutrons are neutral.'], ['Chembe ipi ina chaji hasi?', ['Protoni', 'Elektroni', 'Nutroni', 'Kiini'], 'Protoni ni chanya na nutroni hazina chaji.']),
      numeric(12, ['An atom has atomic number 11 and mass number 23. How many neutrons does it have?', '23 - 11 = 12.'], ['Atomu ina namba ya atomu 11 na namba ya masi 23. Ina nutroni ngapi?', '23 - 11 = 12.']),
      choice(3, ['What decides which element an atom is?', ['Its electrons', 'Its neutrons', 'Its mass', 'Its protons'], 'The atomic number is the number of protons.'], ['Nini huamua atomu ni ya elementi gani?', ['Elektroni zake', 'Nutroni zake', 'Masi yake', 'Protoni zake'], 'Namba ya atomu ni idadi ya protoni.']),
      trueFalse(false, ['The first electron shell can hold 8 electrons.', 'It holds at most 2.'], ['Mzingo wa kwanza unaweza kubeba elektroni 8.', 'Hubeba zisizozidi 2.']),
    ],
  },
];
