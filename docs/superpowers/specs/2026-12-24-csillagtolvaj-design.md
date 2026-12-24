# Csenő manó karácsonya – terv (jóváhagyva 2026-12-24)

**Cél:** karácsonyi 3D-s mászós-ugrálós játék vegyes korú családnak. Közepes nehézség, sok mentőpont, nincs végleges bukás.

**Megközelítések:** Three.js böngészőben (választott: telepítés nélkül fut) / Unity / Unreal (szebb kép, de telepítés és kész modellek kellenek).

**Menet:** nyitójelenet → lopakodás az ajándékokhoz → a manó meglátja a csillagot → spirális feljutás ledsoron, gömbökön, ágakon → csillag → meglepetés-befejezés.

**Ellenfelek:** diótörő (csap), mézeskalács (járőr, rá lehet ugrani), gonosz gömb (inga), cukorbot (körbesöpör), csengő (felgyorsít mindenkit).

**Szabályok:** 3 élet, süti gyógyít, lámpás a mentőpont, szaloncukor gyűjthető. Zuhanás = 1 élet és vissza a mentőponthoz. 0 élet = teli szívvel vissza a mentőponthoz.

**Fontos döntések (a készítőé):**
- A fán a mozgás hengerpaláston történik (szög + magasság), így nem kell mélységet becsülni.
- A szabályok (`src/sim.js`) nem függnek a megjelenítéstől, ezért egy robot végig tudja játszani a pályát tesztként.
- Minden modell, anyag, hang és zene kódból készül; a zene közkincs.
- Az eredmény egyetlen HTML fájl: `dist/index.html`.

**Nem cél:** mobilos irányítás, többjátékos mód, több pálya.
