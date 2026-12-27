# Ääntämisen tuottaminen Azurella

Sovelluksen kaikki 1027 espanjankielistä sanaa ja lausetta luetaan etukäteen äänitiedostoiksi. Äänet ovat
Microsoftin Espanjan espanjan HD-ääniä: **Ximena** (nainen) ja **Tristan** (mies). Tämä tehdään kerran.
Sen jälkeen äänet kulkevat sovelluksen mukana, eikä puhelin tarvitse Azurea eikä avainta.

## Mitä se maksaa

HD-äänten hinta on 20,05 € miljoonalta merkiltä (Sweden Central, Azuren hintarajapinta 27.12.2026).
Sovelluksessa on 14 954 merkkiä, joten koko ajo maksaa **noin 0,30 €** ja mahdolliset verot. Maksu tulee vain
käytöstä. Uuden Azure-tilin 200 dollarin kokeilurahat kattavat sen kokonaan.

Ilmaisen F0-tason tuesta HD-äänille ei ole mainintaa Microsoftin sivuilla, joten ohjeessa käytetään tasoa Standard S0.

## 1. Kirjaudu omalla tilillä

Avaa <https://portal.azure.com> ja kirjaudu **henkilökohtaisella** Microsoft-tilillä. Koulun tai työpaikan
tilauksessa resurssin luonti on estetty.

Jos tililläsi ei ole vielä Azure-tilausta, luo se osoitteessa <https://azure.microsoft.com/free>.
Siihen tarvitaan puhelinnumero ja maksukortti. Prepaid-kortti ei kelpaa.

## 2. Luo Speech-resurssi

1. Kirjoita portaalin yläreunan hakukenttään **Speech**, avaa Speech-palvelu ja valitse **Create**.
2. Täytä lomake:

   | Kenttä | Valinta |
   |---|---|
   | Subscription | oma tilauksesi |
   | Resource group | *Create new*, nimeksi esimerkiksi `espanja` |
   | Region | **Sweden Central** |
   | Name | vapaa nimi, esimerkiksi `espanja-aanet-123` |
   | Pricing tier | **Standard S0** |

3. Paina **Review + create**, sitten **Create**. Odota hetki ja paina **Go to resource**.

## 3. Ota avain esiin

Valitse resurssin vasemmasta valikosta **Resource Management** ja sieltä **Keys and Endpoint**. Tarvitset kohdan
**KEY 1**. Kopioi se kentän vieressä olevalla painikkeella.

Avain on kuin salasana. Älä lähetä sitä kenellekään, älä liitä sitä keskusteluun äläkä tallenna sitä tähän kansioon.

## 4. Kuuntele näytteet

Aja projektin kansiossa:

```powershell
node tools/build-audio.mjs --naytteet
```

Skripti kysyy alueen (Enter riittää, jos valitsit Sweden Centralin) ja avaimen. Liitä avain hiiren oikealla
painikkeella tai näppäimillä Ctrl+V. Avain ei näy ruudulla, eikä sitä tallenneta. Kansioon `aaninaytteet` tulee
seitsemän näytettä kummallakin äänellä.

## 5. Tuota kaikki äänet

```powershell
node tools/build-audio.mjs
```

Voit keskeyttää ajon näppäimillä Ctrl+C. Sama komento jatkaa siitä, mihin jäi.

HD-äänet voivat joskus lukea lyhyen sanan oudosti. Skripti tekee epätavallisen pitkät ja lyhyet äänitteet uudelleen
ja luettelee lopuksi ne, jotka kannattaa kuunnella. Yksittäisen tekstin voi tehdä uudelleen näin:

```powershell
node tools/build-audio.mjs --uudestaan "la cerveza"
```

Useamman tekstin voi antaa pystyviivalla erotettuna: `"vale|hola"`.

Viimeistele äänitteet ja päivitä versio. Viimeistely leikkaa turhan hiljaisuuden ja sanan perään jääneet
ylimääräiset äänet sekä tasaa äänenvoimakkuuden. Se tarvitsee ffmpegin.

```powershell
node tools/polish-audio.mjs
```

```powershell
node tools/build-sw.mjs
```

Muut äänet valitaan valinnoilla `--nainen` ja `--mies`, esimerkiksi `--nainen es-ES-ElviraNeural --mies es-ES-AlvaroNeural`.
Ilmaisella F0-tasolla lisää `--tahti 18`, koska se sallii vain 20 pyyntöä minuutissa.

## 6. Siivoa jäljet

Kun äänet ovat valmiina, poista Azuresta koko resurssiryhmä `espanja`. Avain lakkaa silloin toimimasta,
eikä mitään voi enää laskuttaa.
