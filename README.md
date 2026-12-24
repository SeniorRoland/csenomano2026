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

Kontrollerrel is irányítható. Két videókártyás laptopon a Windows grafikai beállításainál érdemes a böngészőnek a nagy teljesítményű kártyát megadni.

## Fejlesztés

`npm install`, majd `npm run dev`, `npm test`, `npm run build`. Az elkészült `dist/index.html` önállóan, internet nélkül is futtatható. A pálya: `src/level.js`, a szabályok: `src/sim.js`, a járás: `src/gait.js`.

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
