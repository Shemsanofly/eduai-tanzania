import { choice, numeric, trueFalse, type KnowledgeTopic } from './types.js';

export const mathematics: KnowledgeTopic[] = [
  {
    id: 'linear-equations', subject: 'Mathematics',
    keywords: ['linear equation', 'equation', 'solve for x', 'mlinganyo', 'milinganyo', 'algebra', 'aljebra', 'like terms', 'expression'],
    en: {
      name: 'Linear equations',
      summary: 'An equation is like a market scale that is balanced. Whatever you do to one side you must also do to the other, or it tips over. Solving means finding the number that keeps the scale balanced.',
      steps: ['Remove brackets and collect like terms on each side.', 'Move the letters to one side by adding or subtracting the same term on both sides.', 'Move the plain numbers to the other side in the same way.', 'Divide both sides by the number in front of the letter.', 'Put your answer back into the first equation to check it.'],
      example: 'Mama Neema sells mangoes at 500 shillings each. With a delivery fee of 2,000 shillings, the bill is 7,000. If x is the number of mangoes: 500x + 2,000 = 7,000. Subtract 2,000 from both sides: 500x = 5,000. Divide by 500: x = 10 mangoes.',
      check: 'If the bill had been 9,500 shillings, how many mangoes would it be?', hint: 'Take away the delivery fee first, then divide by the price of one mango.',
    },
    sw: {
      name: 'Milinganyo ya mstari',
      summary: 'Mlinganyo ni kama mizani ya sokoni iliyo sawa. Chochote unachofanya upande mmoja lazima ufanye na upande wa pili, la sivyo mizani itaelemea. Kutafuta jibu ni kupata namba inayoiweka mizani sawa.',
      steps: ['Ondoa mabano na ukusanye vipande vinavyofanana kila upande.', 'Peleka herufi upande mmoja kwa kujumlisha au kutoa kiasi kilekile pande zote mbili.', 'Peleka namba za kawaida upande wa pili kwa njia hiyohiyo.', 'Gawanya pande zote kwa namba iliyo mbele ya herufi.', 'Rudisha jibu kwenye mlinganyo wa mwanzo ili kuhakiki.'],
      example: 'Mama Neema anauza embe kwa shilingi 500 kila moja. Pamoja na nauli ya shilingi 2,000, jumla ni 7,000. Kama x ni idadi ya embe: 500x + 2,000 = 7,000. Toa 2,000 pande zote: 500x = 5,000. Gawanya kwa 500: x = embe 10.',
      check: 'Kama jumla ingekuwa shilingi 9,500, zingekuwa embe ngapi?', hint: 'Toa nauli kwanza, kisha gawanya kwa bei ya embe moja.',
    },
    questions: [
      choice(1, ['Solve 2x + 3 = 11.', ['x = 3', 'x = 4', 'x = 7', 'x = 14'], 'Subtract 3 from both sides: 2x = 8. Divide by 2: x = 4.'],
        ['Tafuta x: 2x + 3 = 11.', ['x = 3', 'x = 4', 'x = 7', 'x = 14'], 'Toa 3 pande zote: 2x = 8. Gawanya kwa 2: x = 4.']),
      choice(2, ['Simplify 5a + 2b - 3a.', ['4ab', '8a + 2b', '2a + 2b', '2a - 2b'], 'Only like terms can be combined: 5a - 3a = 2a.'],
        ['Rahisisha 5a + 2b - 3a.', ['4ab', '8a + 2b', '2a + 2b', '2a - 2b'], 'Vipande vinavyofanana pekee huunganishwa: 5a - 3a = 2a.']),
      trueFalse(false, ['x = 5 is the solution of 3x - 4 = 10.', '3 × 5 - 4 = 11, not 10.'], ['x = 5 ni jibu la 3x - 4 = 10.', '3 × 5 - 4 = 11, siyo 10.']),
      choice(0, ['A pen costs x shillings and a book costs 1,000 shillings more. Together they cost 3,000. Which equation is right?', ['x + (x + 1,000) = 3,000', 'x + 1,000 = 3,000', '2x = 3,000', '1,000x = 3,000'], 'The book costs x + 1,000, so the total is x + (x + 1,000).'],
        ['Kalamu ni shilingi x na kitabu ni shilingi 1,000 zaidi. Vyote ni 3,000. Mlinganyo upi ni sahihi?', ['x + (x + 1,000) = 3,000', 'x + 1,000 = 3,000', '2x = 3,000', '1,000x = 3,000'], 'Kitabu ni x + 1,000, hivyo jumla ni x + (x + 1,000).']),
    ],
    generate: (i) => {
      const [a, x, b] = [2 + (i % 5), 3 + ((i * 3) % 8), 1 + ((i * 5) % 9)];
      return numeric(x, [`Find x: ${a}x + ${b} = ${a * x + b}.`, `Subtract ${b}: ${a}x = ${a * x}. Divide by ${a}: x = ${x}.`], [`Tafuta x: ${a}x + ${b} = ${a * x + b}.`, `Toa ${b}: ${a}x = ${a * x}. Gawanya kwa ${a}: x = ${x}.`]);
    },
  },
  {
    id: 'quadratic-equations', subject: 'Mathematics',
    keywords: ['quadratic', 'factorise', 'factorize', 'x squared', 'x^2', 'discriminant', 'kwadratiki', 'mlinganyo wa kipeo cha pili'],
    en: {
      name: 'Quadratic equations',
      summary: 'A quadratic equation has a squared letter, like x² + 5x + 6 = 0. It can have two solutions, one, or none, because a square can come from a positive or a negative number.',
      steps: ['Write it as ax² + bx + c = 0.', 'Look for two numbers that multiply to a × c and add up to b.', 'If you find them, split the middle term and factorise.', 'Set each bracket equal to zero and solve.', 'If no such numbers exist, use the formula x = (-b ± √(b² - 4ac)) ÷ 2a.'],
      example: 'A school garden is 3 metres longer than it is wide and covers 40 m². If the width is x, then x(x + 3) = 40, so x² + 3x - 40 = 0. The numbers 8 and -5 multiply to -40 and add to 3, so (x + 8)(x - 5) = 0. A width cannot be negative, so x = 5 metres.',
      check: 'Which two numbers multiply to 12 and add up to 7? Use them to solve x² + 7x + 12 = 0.', hint: 'List the pairs that multiply to 12: 1 and 12, 2 and 6, 3 and 4.',
    },
    sw: {
      name: 'Milinganyo ya kwadratiki',
      summary: 'Mlinganyo wa kwadratiki una herufi yenye kipeo cha pili, kama x² + 5x + 6 = 0. Unaweza kuwa na majibu mawili, moja, au usiwe na jibu, kwa sababu kipeo cha pili hutokana na namba chanya au hasi.',
      steps: ['Uandike kama ax² + bx + c = 0.', 'Tafuta namba mbili ambazo zikizidishwa hutoa a × c na zikijumlishwa hutoa b.', 'Ukizipata, gawanya kipande cha kati na utafute vigawo.', 'Fanya kila mabano kuwa sawa na sifuri na utafute x.', 'Kama hazipo, tumia kanuni x = (-b ± √(b² - 4ac)) ÷ 2a.'],
      example: 'Bustani ya shule ni ndefu kwa mita 3 kuliko upana wake na ina eneo la m² 40. Kama upana ni x, basi x(x + 3) = 40, yaani x² + 3x - 40 = 0. Namba 8 na -5 huzidishwa kupata -40 na hujumlishwa kupata 3, hivyo (x + 8)(x - 5) = 0. Upana hauwezi kuwa hasi, hivyo x = mita 5.',
      check: 'Namba zipi mbili zikizidishwa hutoa 12 na zikijumlishwa hutoa 7? Zitumie kutatua x² + 7x + 12 = 0.', hint: 'Orodhesha jozi zinazotoa 12: 1 na 12, 2 na 6, 3 na 4.',
    },
    questions: [
      choice(2, ['Solve x² - 5x + 6 = 0.', ['x = 1 or x = 6', 'x = -2 or x = -3', 'x = 2 or x = 3', 'x = 5 or x = 6'], '(x - 2)(x - 3) = 0, so x = 2 or x = 3.'],
        ['Tatua x² - 5x + 6 = 0.', ['x = 1 au x = 6', 'x = -2 au x = -3', 'x = 2 au x = 3', 'x = 5 au x = 6'], '(x - 2)(x - 3) = 0, hivyo x = 2 au x = 3.']),
      choice(1, ['Factorise x² + 7x + 12.', ['(x + 2)(x + 6)', '(x + 3)(x + 4)', '(x + 1)(x + 12)', '(x - 3)(x - 4)'], '3 × 4 = 12 and 3 + 4 = 7.'],
        ['Tafuta vigawo vya x² + 7x + 12.', ['(x + 2)(x + 6)', '(x + 3)(x + 4)', '(x + 1)(x + 12)', '(x - 3)(x - 4)'], '3 × 4 = 12 na 3 + 4 = 7.']),
      trueFalse(true, ['x² = 49 has two solutions.', '7² = 49 and (-7)² = 49.'], ['x² = 49 ina majibu mawili.', '7² = 49 na (-7)² = 49.']),
      numeric(1, ['What is the discriminant b² - 4ac of x² + 3x + 2 = 0?', '3² - 4 × 1 × 2 = 9 - 8 = 1.'], ['Nini thamani ya b² - 4ac kwa x² + 3x + 2 = 0?', '3² - 4 × 1 × 2 = 9 - 8 = 1.']),
      choice(3, ['How many real solutions does x² + 4 = 0 have?', ['Two', 'One', 'Four', 'None'], 'x² would have to be -4, and no real number has a negative square.'],
        ['x² + 4 = 0 ina majibu mangapi ya namba halisi?', ['Mawili', 'Moja', 'Manne', 'Hakuna'], 'x² ingekuwa -4, na hakuna namba halisi yenye kipeo cha pili hasi.']),
    ],
    generate: (i) => {
      const [p, q] = [1 + (i % 6), 2 + ((i * 2) % 7)];
      return numeric(Math.max(p, q), [`Find the larger solution of x² - ${p + q}x + ${p * q} = 0.`, `(x - ${p})(x - ${q}) = 0.`], [`Tafuta jibu kubwa zaidi la x² - ${p + q}x + ${p * q} = 0.`, `(x - ${p})(x - ${q}) = 0.`]);
    },
  },
  {
    id: 'pythagoras', subject: 'Mathematics',
    keywords: ['pythagoras', 'right-angled', 'right angled', 'hypotenuse', 'geometry', 'triangle', 'pembetatu', 'jiometri', 'hipotenusi', 'pithagoras'],
    en: {
      name: 'Pythagoras theorem',
      summary: 'In a triangle with a right angle, the square of the longest side equals the squares of the other two sides added together: a² + b² = c². The longest side, c, is always opposite the right angle.',
      steps: ['Check that the triangle has a right angle.', 'Name the side opposite the right angle c.', 'Write a² + b² = c² and put in the lengths you know.', 'Find the missing square by adding or subtracting.', 'Take the square root.'],
      example: 'A ladder leans on a classroom wall in Moshi. Its foot is 3 m from the wall and it reaches 4 m high. Its length c satisfies c² = 3² + 4² = 9 + 16 = 25, so c = 5 m.',
      check: 'A football pitch corner flag path is 6 m along one line and 8 m along the other. How long is the straight path between the ends?', hint: 'Square both lengths, add them, then take the square root.',
    },
    sw: {
      name: 'Kanuni ya Pythagoras',
      summary: 'Katika pembetatu yenye pembe mraba, kipeo cha pili cha upande mrefu zaidi ni sawa na jumla ya vipeo vya pili vya pande nyingine mbili: a² + b² = c². Upande mrefu, c, daima unatazamana na pembe mraba.',
      steps: ['Hakikisha pembetatu ina pembe mraba.', 'Upande unaotazamana na pembe mraba uite c.', 'Andika a² + b² = c² na uweke urefu unaoujua.', 'Tafuta kipeo kinachokosekana kwa kujumlisha au kutoa.', 'Tafuta kipeuo cha pili.'],
      example: 'Ngazi imeegemea ukuta wa darasa Moshi. Mguu wake uko mita 3 kutoka ukutani na inafika mita 4 juu. Urefu wake c: c² = 3² + 4² = 9 + 16 = 25, hivyo c = mita 5.',
      check: 'Njia moja ya kona ya uwanja ni mita 6 na nyingine ni mita 8. Njia ya moja kwa moja kati ya ncha hizo ni mita ngapi?', hint: 'Tafuta vipeo vya pili, jumlisha, kisha tafuta kipeuo cha pili.',
    },
    questions: [
      numeric(13, ['The two shorter sides of a right-angled triangle are 5 cm and 12 cm. Find the longest side in cm.', '25 + 144 = 169 and √169 = 13.'], ['Pande mbili fupi za pembetatu mraba ni sm 5 na sm 12. Tafuta upande mrefu kwa sm.', '25 + 144 = 169 na √169 = 13.']),
      choice(0, ['Which side is the hypotenuse?', ['The side opposite the right angle', 'The shortest side', 'The side at the bottom', 'Any side'], 'The hypotenuse is always opposite the right angle and is the longest side.'],
        ['Hipotenusi ni upande upi?', ['Upande unaotazamana na pembe mraba', 'Upande mfupi zaidi', 'Upande wa chini', 'Upande wowote'], 'Hipotenusi hutazamana na pembe mraba na ndio upande mrefu zaidi.']),
      trueFalse(true, ['A triangle with sides 6, 8 and 10 has a right angle.', '36 + 64 = 100 = 10².'], ['Pembetatu yenye pande 6, 8 na 10 ina pembe mraba.', '36 + 64 = 100 = 10².']),
      choice(2, ['A 10 m wire runs from the top of an 8 m pole to the ground. How far from the pole does it touch the ground?', ['2 m', '4 m', '6 m', '18 m'], '10² - 8² = 100 - 64 = 36 and √36 = 6.'],
        ['Waya wa mita 10 unatoka juu ya nguzo ya mita 8 hadi chini. Unagusa ardhi umbali gani kutoka kwenye nguzo?', ['mita 2', 'mita 4', 'mita 6', 'mita 18'], '10² - 8² = 100 - 64 = 36 na √36 = 6.']),
      trueFalse(false, ['Pythagoras theorem works for every triangle.', 'It works only when the triangle has a right angle.'], ['Kanuni ya Pythagoras hutumika kwa kila pembetatu.', 'Hutumika tu pembetatu ikiwa na pembe mraba.']),
    ],
  },
  {
    id: 'percentages', subject: 'Mathematics',
    keywords: ['percent', 'percentage', 'interest', 'profit', 'loss', 'discount', 'asilimia', 'riba', 'faida', 'hasara', 'punguzo'],
    en: {
      name: 'Percentages and simple interest',
      summary: 'Percent means "out of one hundred". 15% is 15 out of every 100. Simple interest is a percentage of the first amount, added once for every year.',
      steps: ['Write the percentage as a fraction of 100.', 'Multiply it by the amount.', 'For an increase add the result, for a discount subtract it.', 'For simple interest use I = P × R × T ÷ 100, where P is the amount, R the yearly rate and T the years.'],
      example: 'A savings group (VICOBA) lends Juma 200,000 shillings at 10% simple interest a year for 2 years. I = 200,000 × 10 × 2 ÷ 100 = 40,000. He repays 240,000 shillings.',
      check: 'How much interest would Juma pay after 3 years?', hint: 'Only the time changes. Put T = 3 in the formula.',
    },
    sw: {
      name: 'Asilimia na riba rahisi',
      summary: 'Asilimia maana yake ni "katika kila mia". 15% ni 15 katika kila 100. Riba rahisi ni asilimia ya kiasi cha mwanzo, inayoongezwa mara moja kila mwaka.',
      steps: ['Andika asilimia kama sehemu ya 100.', 'Zidisha kwa kiasi ulichopewa.', 'Kwa ongezeko jumlisha, kwa punguzo toa.', 'Kwa riba rahisi tumia I = P × R × T ÷ 100: P ni kiasi, R ni riba ya mwaka, T ni miaka.'],
      example: 'Kikundi cha VICOBA kinamkopesha Juma shilingi 200,000 kwa riba rahisi ya 10% kwa mwaka kwa miaka 2. I = 200,000 × 10 × 2 ÷ 100 = 40,000. Atarudisha shilingi 240,000.',
      check: 'Juma angelipa riba kiasi gani baada ya miaka 3?', hint: 'Muda pekee ndio unaobadilika. Weka T = 3 kwenye kanuni.',
    },
    questions: [
      numeric(45, ['What is 15% of 300?', '15 ÷ 100 × 300 = 45.'], ['15% ya 300 ni ngapi?', '15 ÷ 100 × 300 = 45.']),
      choice(1, ['A shirt costs 20,000 shillings. After a 25% discount the price is:', ['5,000', '15,000', '17,500', '25,000'], '25% of 20,000 is 5,000, and 20,000 - 5,000 = 15,000.'],
        ['Shati ni shilingi 20,000. Baada ya punguzo la 25% bei ni:', ['5,000', '15,000', '17,500', '25,000'], '25% ya 20,000 ni 5,000, na 20,000 - 5,000 = 15,000.']),
      trueFalse(true, ['50% of a number is the same as half of it.', '50 out of 100 is one half.'], ['50% ya namba ni sawa na nusu yake.', '50 katika 100 ni nusu.']),
    ],
    generate: (i) => {
      const [p, r, t] = [[100_000, 200_000, 50_000, 400_000][i % 4]!, [5, 8, 10, 12][(i + 1) % 4]!, 2 + (i % 3)];
      const interest = (p * r * t) / 100;
      const amount = p.toLocaleString('en-US');
      return numeric(interest, [`Find the simple interest in shillings on ${amount} at ${r}% a year for ${t} years.`, `${amount} × ${r} × ${t} ÷ 100 = ${interest.toLocaleString('en-US')}.`], [`Tafuta riba rahisi kwa shilingi ya ${amount} kwa ${r}% kwa mwaka kwa miaka ${t}.`, `${amount} × ${r} × ${t} ÷ 100 = ${interest.toLocaleString('en-US')}.`]);
    },
  },
  {
    id: 'statistics', subject: 'Mathematics',
    keywords: ['statistics', 'mean', 'median', 'mode', 'average', 'takwimu', 'wastani', 'medi', 'modi'],
    en: {
      name: 'Statistics: mean, median and mode',
      summary: 'These are three ways to describe a list of numbers with one number. The mean shares everything equally, the median is the middle value, and the mode is the value that appears most often.',
      steps: ['Mean: add all the values and divide by how many there are.', 'Median: put the values in order and take the middle one. With an even count, take the mean of the two middle values.', 'Mode: find the value that appears most often.'],
      example: 'Rain in five days in Mbeya was 4, 10, 6, 10 and 20 mm. Mean = 50 ÷ 5 = 10 mm. In order: 4, 6, 10, 10, 20, so the median is 10. The mode is 10.',
      check: 'If the last day had 70 mm, which would change more, the mean or the median? Why?', hint: 'One very large value adds a lot to the total but does not move the middle place.',
    },
    sw: {
      name: 'Takwimu: wastani, wastani wa kati na modi',
      summary: 'Hizi ni njia tatu za kueleza orodha ya namba kwa namba moja. Wastani hugawa vyote sawasawa, wastani wa kati ni thamani ya katikati, na modi ni thamani inayojirudia zaidi.',
      steps: ['Wastani: jumlisha thamani zote kisha gawanya kwa idadi yake.', 'Wastani wa kati: panga kwa mfuatano na uchukue ya katikati. Kama idadi ni shufwa, tafuta wastani wa mbili za kati.', 'Modi: tafuta thamani inayojirudia zaidi.'],
      example: 'Mvua ya siku tano Mbeya ilikuwa mm 4, 10, 6, 10 na 20. Wastani = 50 ÷ 5 = mm 10. Kwa mfuatano: 4, 6, 10, 10, 20, hivyo wastani wa kati ni 10. Modi ni 10.',
      check: 'Kama siku ya mwisho ingekuwa mm 70, kipi kingebadilika zaidi, wastani au wastani wa kati? Kwa nini?', hint: 'Thamani moja kubwa huongeza jumla lakini haibadilishi nafasi ya katikati.',
    },
    questions: [
      numeric(7, ['Find the mean of 4, 6, 8 and 10.', '28 ÷ 4 = 7.'], ['Tafuta wastani wa 4, 6, 8 na 10.', '28 ÷ 4 = 7.']),
      numeric(5, ['Find the median of 9, 3, 5, 1 and 7.', 'In order: 1, 3, 5, 7, 9. The middle value is 5.'], ['Tafuta wastani wa kati wa 9, 3, 5, 1 na 7.', 'Kwa mfuatano: 1, 3, 5, 7, 9. Ya katikati ni 5.']),
      choice(1, ['What is the mode of 2, 3, 3, 5, 8?', ['2', '3', '5', '8'], '3 appears most often.'], ['Modi ya 2, 3, 3, 5, 8 ni ipi?', ['2', '3', '5', '8'], '3 inajirudia zaidi.']),
      trueFalse(false, ['A list of numbers always has exactly one mode.', 'Two values can appear equally often, or none may repeat.'], ['Orodha ya namba daima ina modi moja tu.', 'Thamani mbili zinaweza kujirudia sawa, au isiwepo inayojirudia.']),
    ],
  },
];
