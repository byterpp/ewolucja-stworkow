# Ewolucja na dwóch nogach

[English](README.md)

**Zagraj:** https://byterpp.github.io/ewolucja-stworkow/

![Bieg pokolenia na stadionie](docs/bieg.jpg)

Ludziki, których nikt nie nauczył chodzić, same uczą się biegać i boksować. W pierwszym pokoleniu wszyscy przewracają się na starcie. Najlepsi mają dzieci, dzieci trochę się różnią, i tak w kółko.

Nikt nie programuje kroku. Komputer zna tylko wynik.

## Co można robić

- **Bieg:** oglądać 16 z 80 osób pokolenia na stadionie, wydmach, schodach, kłodach, lodzie i Księżycu.
- **Walka:** finał pokolenia na ringu. O bólu decyduje prędkość, z jaką naprawdę trafia ręka albo noga.
- **Walczyć samemu** z mistrzem: strzałki to krok, garda i unik, `A` `S` `D` ciosy, `Z` `X` kopnięcia. Na telefonie są przyciski.
- **Przewinąć 10 lub 50 pokoleń** i zobaczyć różnicę.
- **Wyścig przodków** i **mistrz kontra przodek:** dawne pokolenia przeciw obecnemu.
- **Obstawiać** biegi i walki. Żetony są na niby.
- **Złapać kogoś i rzucić** albo wysłać link do niego.

Punkt na wykresie otwiera mistrza danego pokolenia. Spacja to pauza, przeciąganie obraca widok, kółko przybliża. Postęp zapisuje się w przeglądarce.

![Finał na ringu](docs/walka.jpg)

## Uruchomienie

Najprościej [w przeglądarce](https://byterpp.github.io/ewolucja-stworkow/). `npm run build` tworzy `dist/index.html`: jeden plik, który działa bez internetu i bez serwera.

```
npm install
npm run dev      # wersja do pracy nad kodem
npm test
npm run build    # nowy dist/index.html
node narzedzia/pomiar.js stadion 90 1   # nauka biegu: tor, pokolenia, ziarno losowe
node narzedzia/walki.js 20 1            # nauka walki: pokolenia, ziarno losowe
```

## Jak to działa

| Część | Rozwiązanie |
|---|---|
| Ciało | 13 sztywnych części i 12 stawów z ludzkim zakresem ruchu i siłą, 480 kroków fizyki na sekundę (XPBD) |
| Bieg | Rytm dla każdego stawu i zmysł równowagi. Ile z czego, ustala ewolucja. Biegacza nic nie podtrzymuje |
| Nauka | 80 biegaczy uczy się w czterech osobnych szkołach, które co 8 pokoleń wymieniają się najlepszymi. Dzięki temu rzadziej wszyscy utykają na jednym złym pomyśle |
| Walka | Gotowe są rodzaje ciosów. Ewolucja ustala, kiedy którego użyć, postawę, siłę i budowę ciała |
| Wygląd | Skóra narasta na szkielecie i zgina się z nim. Stroje, włosy, tartan, trawa i publiczność są liczone w shaderach, bez żadnych obrazków |
| Ten sam wynik na ekranie i w tle | Ten sam kod i stały krok. Geny mają te same skoki co zapis w linku |

**Uproszczenia:** ruch odbywa się w jednej płaszczyźnie, więc nikt nie przewróci się na bok. Zawodnicy na ringu dostają pomoc w utrzymaniu równowagi i przy wstawaniu, biegacze nie.

Pomiar biegu na stadionie, 12 różnych startów po 60 pokoleń: najlepszy przebiega od 5 do 57 m w 14 sekund, zwykle około 37 m. W pierwszym pokoleniu rekord to zwykle około 1 m.

Licencja MIT. Użyte biblioteki: [three.js](https://threejs.org) (MIT), krój [Archivo](https://fonts.google.com/specimen/Archivo) (OFL).
