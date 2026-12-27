// Ser, estar ja hay: säännöt, taivutus ja aukkolauseet.

export const PERSONS = [
  { id: 'yo', es: 'yo', fi: 'minä olen' },
  { id: 'tu', es: 'tú', fi: 'sinä olet' },
  { id: 'el', es: 'él, ella, usted', fi: 'hän on, te olette (kohteliaasti)' },
  { id: 'nos', es: 'nosotros, nosotras', fi: 'me olemme' },
  { id: 'vos', es: 'vosotros, vosotras', fi: 'te olette' },
  { id: 'ellos', es: 'ellos, ellas, ustedes', fi: 'he ovat, te olette (kohteliaasti)' },
];

export const FORMS = {
  ser: ['soy', 'eres', 'es', 'somos', 'sois', 'son'],
  estar: ['estoy', 'estás', 'está', 'estamos', 'estáis', 'están'],
};

// Yksi sääntö = yksi pieni oppitunti. Näytetään kerran ennen ensimmäistä harjoitusta,
// ja lyhyt muoto (why) toistuu palautteessa.
export const RULES = {
  'ser-kuka': {
    verb: 'ser', title: 'Kuka tai mikä joku on',
    text: 'Käytä ser-verbiä, kun kerrot nimen, ammatin, kansalaisuuden tai sukulaisuuden.',
    why: 'Henkilö, ammatti ja sukulaisuus: ser.',
    ex: [['Soy Anna.', 'Olen Anna.'], ['Juan es médico.', 'Juan on lääkäri.']],
  },
  'ser-mista': {
    verb: 'ser', title: 'Mistä joku on kotoisin',
    text: 'Alkuperä ilmaistaan sanoilla ser de ja paikka.',
    why: 'Alkuperä: ser de + paikka.',
    ex: [['Soy de Finlandia.', 'Olen Suomesta.'], ['¿De dónde eres?', 'Mistä olet kotoisin?']],
  },
  'ser-piirre': {
    verb: 'ser', title: 'Millainen jokin on',
    text: 'Ser kuvaa ominaisuutta, joka kuuluu asiaan tai ihmiseen: koko, väri, luonne ja ulkonäkö.',
    why: 'Ominaisuus, joka kuuluu asiaan: ser.',
    ex: [['La casa es grande.', 'Talo on iso.'], ['Ana es simpática.', 'Ana on mukava.']],
  },
  'ser-aika': {
    verb: 'ser', title: 'Kellonaika ja päivä',
    text: 'Kellonaika, viikonpäivä ja päivämäärä tarvitsevat ser-verbin. Yhden kohdalla sanotaan es la una, muuten son las dos, son las tres ja niin edelleen.',
    why: 'Kellonaika ja päivä: ser. Es la una, mutta son las dos.',
    ex: [['Hoy es lunes.', 'Tänään on maanantai.'], ['Son las tres.', 'Kello on kolme.']],
  },
  'ser-oma': {
    verb: 'ser', title: 'Kenen ja mistä aineesta',
    text: 'Omistaja ja materiaali ilmaistaan ser-verbillä, usein sanan de kanssa.',
    why: 'Omistaja ja materiaali: ser.',
    ex: [['El libro es de Ana.', 'Kirja on Anan.'], ['La mesa es de madera.', 'Pöytä on puuta.']],
  },
  'ser-hinta': {
    verb: 'ser', title: 'Loppusumma',
    text: 'Kun kysyt tai kerrot, paljonko ostokset tekevät yhteensä, käytä ser-verbiä.',
    why: 'Loppusumma: ¿Cuánto es? Son diez euros.',
    ex: [['¿Cuánto es?', 'Paljonko se tekee?'], ['Son diez euros.', 'Se tekee kymmenen euroa.']],
  },
  'ser-tapahtuma': {
    verb: 'ser', title: 'Missä tapahtuma pidetään',
    text: 'Paikka ilmaistaan yleensä estar-verbillä, mutta tapahtumat ovat poikkeus. Konsertti, juhla ja kokous vaativat ser-verbin.',
    why: 'Tapahtuman paikka on poikkeus: ser.',
    ex: [['La fiesta es en mi casa.', 'Juhlat ovat minun luonani.']],
  },
  'estar-paikka': {
    verb: 'estar', title: 'Missä joku tai jokin on',
    text: 'Tietyn ihmisen, esineen tai paikan sijainti ilmaistaan estar-verbillä. Sillä ei ole väliä, onko sijainti pysyvä: Madrid está en España.',
    why: 'Sijainti: estar.',
    ex: [['El baño está allí.', 'Vessa on tuolla.'], ['Estoy en el hotel.', 'Olen hotellissa.']],
  },
  'estar-olo': {
    verb: 'estar', title: 'Miltä jostakusta tuntuu',
    text: 'Vointi ja mieliala ovat hetkellisiä oloja, ja niihin käytetään estar-verbiä.',
    why: 'Vointi ja mieliala: estar.',
    ex: [['Estoy bien.', 'Voin hyvin.'], ['María está cansada.', 'María on väsynyt.']],
  },
  'estar-tila': {
    verb: 'estar', title: 'Missä kunnossa jokin on juuri nyt',
    text: 'Auki, kiinni, rikki, puhdas, varattu: kun kuvaat tilaa, joka voi muuttua, käytä estar-verbiä.',
    why: 'Tila, joka voi muuttua: estar.',
    ex: [['La tienda está cerrada.', 'Kauppa on kiinni.'], ['El café está frío.', 'Kahvi on kylmää.']],
  },
  'estar-ndo': {
    verb: 'estar', title: 'Mitä on juuri tekemässä',
    text: 'Estar ja verbin ando- tai iendo-muoto kertovat, että tekeminen on kesken: hablar, hablando ja comer, comiendo.',
    why: 'Kesken oleva tekeminen: estar + -ando tai -iendo.',
    ex: [['Estoy comiendo.', 'Olen syömässä.'], ['Está lloviendo.', 'Sataa.']],
  },
  'hay-on': {
    verb: 'hay', title: 'Jossakin on jotakin',
    text: 'Hay kertoo, että jotakin on olemassa. Muoto on aina sama, oli asioita yksi tai monta.',
    why: 'Jossakin on jotakin: hay. Sama muoto yksikössä ja monikossa.',
    ex: [['Hay un banco en la plaza.', 'Aukiolla on pankki.'], ['Hay muchos bares.', 'Baareja on monta.']],
  },
  'hay-kysy': {
    verb: 'hay', title: 'Onko siellä, ei ole',
    text: 'Kysymys syntyy pelkällä äänensävyllä: ¿Hay...? Kieltolause alkaa sanoilla no hay.',
    why: 'Onko olemassa, ei ole olemassa: ¿hay...?, no hay.',
    ex: [['¿Hay wifi?', 'Onko täällä wifi?'], ['No hay problema.', 'Ei ole ongelmaa.']],
  },
  'hay-esta': {
    verb: 'hay', title: 'Hay vai está',
    text: 'Katso, mitä verbin jälkeen tulee. Hay sopii yhteen sanojen un, una, muchos ja lukujen kanssa. Está ja están kuuluvat sanoille el, la, mi ja nimille, siis tietylle asialle.',
    why: 'Un, una ja luvut: hay. El, la, mi ja nimet: estar.',
    ex: [['Hay una farmacia cerca.', 'Lähellä on apteekki.'], ['La farmacia está cerca.', 'Apteekki on lähellä.']],
  },
  'ser-estar': {
    verb: 'ser', title: 'Kun merkitys vaihtuu',
    text: 'Jotkin sanat tarkoittavat eri asiaa verbin mukaan. Es aburrido: hän on tylsä. Está aburrido: hänellä on tylsää. Es listo: hän on fiksu. Está listo: hän on valmis.',
    why: 'Ser kertoo, millainen joku on. Estar kertoo, missä tilassa hän on nyt.',
    ex: [['Es listo.', 'Hän on fiksu.'], ['Está listo.', 'Hän on valmis.']],
  },
  'hay-que': {
    verb: 'hay', title: 'Täytyy tehdä jotakin',
    text: 'Hay que ja verbin perusmuoto tarkoittavat, että jotakin pitää tehdä. Tekijää ei mainita.',
    why: 'Pitää, täytyy: hay que + perusmuoto.',
    ex: [['Hay que reservar.', 'Täytyy varata.'], ['Hay que esperar.', 'Pitää odottaa.']],
  },
};

// [sääntö, taso, lause jossa __ on aukko, oikea muoto, suomennos]
const S = [
  ['ser-kuka', 1, 'Yo __ Anna.', 'soy', 'Minä olen Anna.'],
  ['ser-kuka', 1, 'Ella __ mi hermana.', 'es', 'Hän on siskoni.'],
  ['ser-kuka', 1, 'Juan __ médico.', 'es', 'Juan on lääkäri.'],
  ['ser-kuka', 1, '¿Tú __ estudiante?', 'eres', 'Oletko sinä opiskelija?'],
  ['ser-kuka', 2, 'Nosotros __ amigos.', 'somos', 'Me olemme ystäviä.'],
  ['ser-kuka', 2, 'Ellos __ mis padres.', 'son', 'He ovat vanhempani.'],
  ['ser-kuka', 2, '¿Vosotros __ hermanos?', 'sois', 'Oletteko te sisaruksia?'],
  ['ser-kuka', 3, 'Mis hijos __ estudiantes.', 'son', 'Lapseni ovat opiskelijoita.'],

  ['ser-mista', 1, 'Yo __ de Finlandia.', 'soy', 'Minä olen Suomesta.'],
  ['ser-mista', 1, '¿De dónde __ tú?', 'eres', 'Mistä sinä olet kotoisin?'],
  ['ser-mista', 1, 'Carmen __ de Sevilla.', 'es', 'Carmen on Sevillasta.'],
  ['ser-mista', 2, 'Nosotros __ finlandeses.', 'somos', 'Me olemme suomalaisia.'],
  ['ser-mista', 2, '¿De dónde __ ustedes?', 'son', 'Mistä te olette kotoisin? (kohteliaasti)'],
  ['ser-mista', 3, 'Este vino __ de La Rioja.', 'es', 'Tämä viini on La Riojasta.'],

  ['ser-piirre', 1, 'La casa __ grande.', 'es', 'Talo on iso.'],
  ['ser-piirre', 1, 'El coche __ rojo.', 'es', 'Auto on punainen.'],
  ['ser-piirre', 1, 'Madrid __ una ciudad grande.', 'es', 'Madrid on iso kaupunki.'],
  ['ser-piirre', 2, 'Las calles __ estrechas.', 'son', 'Kadut ovat kapeita.'],
  ['ser-piirre', 2, 'Mi hermano __ alto y simpático.', 'es', 'Veljeni on pitkä ja mukava.'],
  ['ser-piirre', 2, 'Los zapatos __ muy caros.', 'son', 'Kengät ovat hyvin kalliit.'],
  ['ser-piirre', 2, 'El español no __ difícil.', 'es', 'Espanja ei ole vaikeaa.'],
  ['ser-piirre', 3, 'Tus amigos __ muy amables.', 'son', 'Ystäväsi ovat hyvin ystävällisiä.'],
  ['ser-piirre', 3, 'Vosotros __ muy simpáticos.', 'sois', 'Te olette oikein mukavia.'],

  ['ser-aika', 1, 'Hoy __ lunes.', 'es', 'Tänään on maanantai.'],
  ['ser-aika', 1, '¿Qué hora __?', 'es', 'Paljonko kello on?'],
  ['ser-aika', 2, '__ la una.', 'es', 'Kello on yksi.'],
  ['ser-aika', 2, '__ las tres.', 'son', 'Kello on kolme.'],
  ['ser-aika', 2, 'Mañana __ domingo.', 'es', 'Huomenna on sunnuntai.'],
  ['ser-aika', 3, '__ las ocho y media.', 'son', 'Kello on puoli yhdeksän.'],
  ['ser-aika', 3, 'Mi cumpleaños __ en mayo.', 'es', 'Syntymäpäiväni on toukokuussa.'],

  ['ser-oma', 2, 'La maleta __ de Ana.', 'es', 'Matkalaukku on Anan.'],
  ['ser-oma', 2, 'Este libro __ mío.', 'es', 'Tämä kirja on minun.'],
  ['ser-oma', 3, 'La mesa __ de madera.', 'es', 'Pöytä on puuta.'],
  ['ser-oma', 3, 'Estas llaves __ de mi padre.', 'son', 'Nämä avaimet ovat isäni.'],

  ['ser-hinta', 2, '¿Cuánto __ en total?', 'es', 'Paljonko se tekee yhteensä?'],
  ['ser-hinta', 2, '__ diez euros.', 'son', 'Se tekee kymmenen euroa.'],

  ['ser-tapahtuma', 4, 'El concierto __ en la plaza.', 'es', 'Konsertti on aukiolla.'],
  ['ser-tapahtuma', 4, '¿Dónde __ la fiesta?', 'es', 'Missä juhlat ovat?'],
  ['ser-tapahtuma', 4, 'La reunión __ en el hotel.', 'es', 'Kokous on hotellissa.'],

  ['estar-paikka', 1, '¿Dónde __ el baño?', 'está', 'Missä vessa on?'],
  ['estar-paikka', 1, 'Yo __ en el hotel.', 'estoy', 'Minä olen hotellissa.'],
  ['estar-paikka', 1, 'El museo __ en el centro.', 'está', 'Museo on keskustassa.'],
  ['estar-paikka', 1, '¿Dónde __ tú?', 'estás', 'Missä sinä olet?'],
  ['estar-paikka', 1, 'Madrid __ en España.', 'está', 'Madrid on Espanjassa.'],
  ['estar-paikka', 2, 'Nosotros __ en la playa.', 'estamos', 'Me olemme rannalla.'],
  ['estar-paikka', 2, 'Las llaves __ en la mesa.', 'están', 'Avaimet ovat pöydällä.'],
  ['estar-paikka', 2, 'El hotel __ cerca de la estación.', 'está', 'Hotelli on lähellä asemaa.'],
  ['estar-paikka', 2, '¿Dónde __ los niños?', 'están', 'Missä lapset ovat?'],
  ['estar-paikka', 2, '¿Vosotros __ en casa?', 'estáis', 'Oletteko te kotona?'],
  ['estar-paikka', 3, 'La farmacia __ al lado del banco.', 'está', 'Apteekki on pankin vieressä.'],
  ['estar-paikka', 3, 'Mis padres __ en Málaga.', 'están', 'Vanhempani ovat Málagassa.'],

  ['estar-olo', 1, '¿Cómo __ tú?', 'estás', 'Mitä sinulle kuuluu?'],
  ['estar-olo', 1, 'Yo __ muy bien, gracias.', 'estoy', 'Minä voin oikein hyvin, kiitos.'],
  ['estar-olo', 1, 'María __ cansada.', 'está', 'María on väsynyt.'],
  ['estar-olo', 2, 'Pablo __ enfermo hoy.', 'está', 'Pablo on tänään sairas.'],
  ['estar-olo', 2, 'Nosotros __ muy contentos.', 'estamos', 'Me olemme hyvin iloisia.'],
  ['estar-olo', 2, 'Los niños __ cansados.', 'están', 'Lapset ovat väsyneitä.'],
  ['estar-olo', 3, 'Ana __ preocupada por el examen.', 'está', 'Ana on huolissaan kokeesta.'],
  ['estar-olo', 3, '¿Vosotros __ bien?', 'estáis', 'Oletteko te kunnossa?'],

  ['estar-tila', 1, 'La tienda __ cerrada.', 'está', 'Kauppa on kiinni.'],
  ['estar-tila', 1, 'El museo __ abierto.', 'está', 'Museo on auki.'],
  ['estar-tila', 2, 'El café __ frío.', 'está', 'Kahvi on kylmää.'],
  ['estar-tila', 2, 'Las ventanas __ abiertas.', 'están', 'Ikkunat ovat auki.'],
  ['estar-tila', 3, 'El ascensor __ roto.', 'está', 'Hissi on rikki.'],
  ['estar-tila', 3, 'Esta mesa __ ocupada.', 'está', 'Tämä pöytä on varattu.'],
  ['estar-tila', 3, 'Las habitaciones __ limpias.', 'están', 'Huoneet ovat puhtaita.'],

  ['estar-ndo', 3, 'Yo __ comiendo.', 'estoy', 'Minä olen syömässä.'],
  ['estar-ndo', 3, '¿Qué __ haciendo tú?', 'estás', 'Mitä sinä olet tekemässä?'],
  ['estar-ndo', 3, 'Nosotros __ esperando el autobús.', 'estamos', 'Me odotamme bussia.'],
  ['estar-ndo', 3, 'Ahora __ lloviendo.', 'está', 'Nyt sataa.'],
  ['estar-ndo', 4, 'Los niños __ jugando en el parque.', 'están', 'Lapset leikkivät puistossa.'],
  ['estar-ndo', 4, 'Mi madre __ hablando por teléfono.', 'está', 'Äitini puhuu puhelimessa.'],

  ['hay-on', 1, 'En la calle __ un supermercado.', 'hay', 'Kadulla on ruokakauppa.'],
  ['hay-on', 1, 'En la plaza __ muchos bares.', 'hay', 'Aukiolla on monta baaria.'],
  ['hay-on', 1, 'En la mesa __ un libro.', 'hay', 'Pöydällä on kirja.'],
  ['hay-on', 1, 'En mi habitación __ dos camas.', 'hay', 'Huoneessani on kaksi sänkyä.'],
  ['hay-on', 2, 'En este hotel __ una piscina.', 'hay', 'Tässä hotellissa on uima-allas.'],
  ['hay-on', 2, 'En la nevera __ leche y queso.', 'hay', 'Jääkaapissa on maitoa ja juustoa.'],
  ['hay-on', 2, 'En la playa __ mucha gente.', 'hay', 'Rannalla on paljon ihmisiä.'],
  ['hay-on', 3, 'En esta ciudad __ tres museos.', 'hay', 'Tässä kaupungissa on kolme museota.'],

  ['hay-kysy', 1, '¿__ un banco cerca?', 'hay', 'Onko lähellä pankkia?'],
  ['hay-kysy', 1, 'No __ agua caliente.', 'hay', 'Kuumaa vettä ei ole.'],
  ['hay-kysy', 2, '¿__ mesas libres?', 'hay', 'Onko vapaita pöytiä?'],
  ['hay-kysy', 2, 'No __ problema.', 'hay', 'Ei ole ongelmaa.'],
  ['hay-kysy', 2, '¿Qué __ en la bolsa?', 'hay', 'Mitä kassissa on?'],
  ['hay-kysy', 3, '¿Cuántas habitaciones __ en el hotel?', 'hay', 'Kuinka monta huonetta hotellissa on?'],
  ['hay-kysy', 3, 'No __ nadie en la tienda.', 'hay', 'Kaupassa ei ole ketään.'],

  ['hay-esta', 2, '¿Dónde __ una farmacia?', 'hay', 'Mistä löytyisi jokin apteekki?'],
  ['hay-esta', 2, '¿Dónde __ la farmacia?', 'está', 'Missä se apteekki on?'],
  ['hay-esta', 2, 'El perro __ en la calle.', 'está', 'Koira on kadulla.'],
  ['hay-esta', 3, '__ un restaurante al lado del hotel.', 'hay', 'Hotellin vieressä on ravintola.'],
  ['hay-esta', 3, 'El restaurante __ al lado del hotel.', 'está', 'Ravintola on hotellin vieressä.'],
  ['hay-esta', 3, 'En el parque __ una fuente.', 'hay', 'Puistossa on suihkulähde.'],
  ['hay-esta', 3, 'La fuente __ en el parque.', 'está', 'Suihkulähde on puistossa.'],

  ['ser-estar', 4, 'Pedro __ aburrido: no tiene nada que hacer.', 'está', 'Pedrolla on tylsää: hänellä ei ole mitään tekemistä.'],
  ['ser-estar', 4, 'La película __ muy aburrida.', 'es', 'Elokuva on hyvin tylsä.'],
  ['ser-estar', 4, 'Lucía __ muy lista: aprende rápido.', 'es', 'Lucía on hyvin fiksu: hän oppii nopeasti.'],
  ['ser-estar', 4, 'La cena ya __ lista.', 'está', 'Illallinen on jo valmis.'],
  ['ser-estar', 4, 'Las naranjas todavía __ verdes.', 'están', 'Appelsiinit ovat vielä raakoja.'],
  ['ser-estar', 4, 'Mi tío __ malo hoy y no trabaja.', 'está', 'Setäni on tänään kipeä eikä ole töissä.'],
  ['ser-estar', 4, 'Fumar __ malo para la salud.', 'es', 'Tupakointi on pahaksi terveydelle.'],

  ['hay-que', 3, '__ que pagar en la caja.', 'hay', 'Pitää maksaa kassalla.'],
  ['hay-que', 3, '¿__ que reservar mesa?', 'hay', 'Pitääkö pöytä varata?'],
  ['hay-que', 4, '__ que esperar un momento.', 'hay', 'Pitää odottaa hetki.'],
  ['hay-que', 4, 'Para llegar al museo __ que cruzar el puente.', 'hay', 'Museolle päästäkseen pitää ylittää silta.'],
];

const cap = (s) => s[0].toUpperCase() + s.slice(1);

export const SENTENCES = S.map(([rule, level, text, answer, fi]) => {
  const atStart = /^[¿¡]?__/.test(text);
  const shown = atStart ? cap(answer) : answer;
  return {
    id: `v:${text}`, rule, level, text, answer, shown, atStart, fi,
    full: text.replace('__', shown),
    verb: answer === 'hay' ? 'hay' : FORMS.ser.includes(answer) ? 'ser' : 'estar',
  };
});

export const CONJ = Object.entries(FORMS).flatMap(([verb, forms]) =>
  PERSONS.map((p, i) => ({
    id: `c:${verb}:${p.id}`,
    verb, person: p, form: forms[i],
    level: i < 3 ? 1 : 2,
  })),
);
