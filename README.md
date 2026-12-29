# Poco a poco

Espanjan harjoittelusovellus yhdelle suomenkieliselle oppijalle. Toimii puhelimen selaimessa ja aloitusnäytöllä,
myös ilman verkkoa.

- 652 sanaa 15 aiheesta kääntökortteina: ensin espanja, kääntöpuolella suomi. Erikseen myös suomesta espanjaan
- sanapankki kerää kaikki harjoitellut sanat, ja niitä voi kerrata milloin vain
- ser, estar ja hay: säännöt ja 117 tehtävää
- 75 kysymystä ja vastausta sekä 9 keskustelua kauppaan, hotelliin ja ravintolaan
- jokainen aloittaa alkutestillä (enintään 18 kysymystä), josta sovellus päättelee tason. Taso mukautuu sen jälkeen
  vastauksiin ja omaan arvioon
- kertaus tulee kasvavin välein
- etusivu on 3D-kartta, jota siirretään, lähennetään ja käännetään sormin. Jokainen harjoitus lasittaa laattoja siihen
  kaupunkiin, jossa ollaan, ja valmiista kaupungista matka jatkuu seuraavaan. Kaupunkeja on 21, ja jokaisella on oma
  aiheensa. Kun koko kartta on valmis, harjoittelupaikan voi valita kartalta vapaasti

## Asennus Android-puhelimeen

1. Avaa Chromessa <https://bolar66.github.io/poco-a-poco/>.
2. Valitse **Omat**, sitten **Lisää aloitusnäytölle**. Jos painiketta ei näy, avaa Chromen valikko (kolme pistettä)
   ja valitse **Lisää aloitusnäytölle** tai **Asenna sovellus**.
3. Avaa sovellus kerran wifi-verkossa ja pidä se hetki auki, jotta äänet latautuvat puhelimeen.

Edistyminen on vain puhelimessa. Varmuuskopion voi tallentaa ja palauttaa näkymässä **Omat**.

## Tietoturva ja yksityisyys

- Ei palvelinta, kirjautumista, evästeitä, seurantaa eikä ulkoisia kirjastoja tai osoitteita.
- Tiukka sisältökäytäntö (CSP): selain suorittaa ja lataa vain tämän sovelluksen omia tiedostoja.
- Ladattu ja palautettu tieto tarkistetaan kenttä kentältä, ja teksti näytetään aina pelkkänä tekstinä.
- Osoite on julkinen, joten koodiin ei laiteta henkilötietoja. Hakukoneita pyydetään ohittamaan sivu.

## Kehitys

Sovelluksessa ei ole riippuvuuksia eikä käännösvaihetta. Tarvitaan vain Node.js.

```powershell
npm test
```

```powershell
python -m http.server 8123 --bind 127.0.0.1
```

Aja aina ennen julkaisua. Komento päivittää offline-tiedostojen luettelon ja version:

```powershell
node tools/build-sw.mjs
```

Ääntämisen tuottaminen: [AANET.md](AANET.md). Kaupunkikuvat tekee `tools/build-cities.mjs`, kartan
`tools/build-map.mjs` ja kuvakkeet `tools/build-icons.py`. 3D-kartan piirtää `js/world.js` (WebGL 2), ja maamerkkien
mallit ovat tiedostossa `js/landmarks.js`. Jos laite ei tue WebGL 2:ta, näytetään tasokartta (`js/map.js`).

## Lähteet

Fontit Sansita ja Alegreya Sans: SIL Open Font License 1.1 ([FONTIT-OFL.txt](FONTIT-OFL.txt)). Kartan rajat:
es-atlas 0.6.0 (MIT), © Instituto Geográfico Nacional de España. Ääntäminen: Microsoft Azure Speech.
