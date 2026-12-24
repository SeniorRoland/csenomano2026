# Csenő manó karácsonya

Karácsonyi 3D-s mászós-ugrálós játék böngészőre.

**Játssz itt: https://seniorroland.github.io/csenomano2026/**

| Billentyű | Mit csinál |
|---|---|
| A D / ← → | mozgás |
| W S / ↑ ↓ | mászás a ledsoron |
| Szóköz | ugrás (hosszan nyomva magasabbra), jelenet átugrása |
| Egér | körülnézés, görgővel közelítés |
| Esc, M | szünet, némítás |

A menüben két manó közül választhatsz: a göndör vagy a szakállas. A játék megjegyzi a választást.

**Telefonon és tableten:** a bal oldalon húzd az ujjad a mozgáshoz és a mászáshoz, a jobb oldali gomb ugrik. Állva és fektetve is játszható. A Játék gomb teljes képernyőre vált, ahol a böngésző engedi.

**Telepítés:** Androidon, valamint asztali Chrome-ban és Edge-ben a menü Telepítés gombjával; iPhone-on és iPaden a böngésző Megosztás gombja, majd „Főképernyőhöz adás”. Telepítve teljes képernyős, és internet nélkül is működik.

Kontrollerrel is irányítható. Két videókártyás laptopon a Windows grafikai beállításainál érdemes a böngészőnek a nagy teljesítményű kártyát megadni.

## Fejlesztés

`npm install`, majd `npm run dev`, `npm test`, `npm run build`. Az elkészült `dist/index.html` önállóan, internet nélkül is futtatható. A pálya: `src/level.js`, a szabályok: `src/sim.js`, a járás: `src/gait.js`, az érintéses irányítás: `src/touch.js`, a telepítés és az offline működés: `src/app.js`, `src/sw.js`. A kész változat kipróbálása: `npm run build`, majd `npm run preview`.

- **develop**: itt folyik a fejlesztés, minden feltöltésnél lefutnak a tesztek.
- **main**: a kiadott állapot. Új verzióhoz a `develop` beolvad a `main` ágba, és ott `vX.X.X` címkét kap:

```sh
git switch main
git merge --no-ff develop
git tag -a v1.0.1 -m "v1.0.1"
git push origin main v1.0.1
git switch develop
```

A címke hatására a GitHub teszteli, megépíti és publikálja a játékot. A `main` ágon kívüli címkét visszautasítja.
