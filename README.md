# oskar-agiilne-tracker

Veebirakendus agiilsete story'de haldamiseks Kanban-laual. Story'sid saab lisada, muuta, kustutada, staatust muuta, backlogis lohistades ümber järjestada ning kommentaare ja vastuvõtutingimusi hallata.

## Kasutatud tehnoloogiad

- Node.js
- Express
- Vanilla HTML/CSS/JavaScript
- JSON-failipõhine püsisalvestus
- Node `node:test` REST API kontrolliks
- ekraanipilt tööversioonist: [docs/kanban-board.png](docs/kanban-board.png)

## Kuidas käivitada

1. Paigalda sõltuvused: `npm install`
2. Käivita rakendus: `npm start`
3. Ava brauseris: `http://localhost:3000`
4. API testid: `npm test`

Kui soovid kasutada teist JSON andmefaili, määra keskkonnamuutuja `STORY_DATA_FILE` enne käivitamist.
Windows PowerShellis kasuta vajadusel `npm.cmd test`, kui tavaline `npm test` annab execution policy vea.

## Valmis funktsioonid

- story'de kuvamine kolmes Kanban-veergus
- story lisamine, muutmine ja kustutamine
- story staatuse muutmine
- backlogi story'de lohistamisega ümberjärjestamine
- backlogi järjekorra säilimine pärast lehe uuendamist
- punktide lisamine ja valideerimine
- vähemalt ühe vastuvõtutingimuse lisamine
- kommentaaride lisamine koos ajamärgiga
- kommentaaride kustutamine
- story'de otsing ja filtreerimine
- veergude punktisummad
- storyde liigutamine kõigi veergude vahel lohistades
- story'de haldamine REST API kaudu
- andmete salvestamine JSON-faili
- lihtne detailvaade story'le

## Pooleli jäänud funktsioonid

- storyde otsing
- staatuse või punktide järgi filtreerimine
- kommentaaride kustutamine
- lohistamine kõikide veergude vahel
- punktide summa kuvamine veergude all


## Kõige keerulisemad kohad

- backlogi lohistamise ja püsiva järjekorra sidumine REST API salvestusega
- sisendi valideerimine nii kliendis kui serveris, et vigane punktide sisestus annaks arusaadava veateate
- JSON-faili abil andmete muutmise turvaline säilitamine ilma lisanduva andmebaasita

## REST API

- `GET /api/stories` - tagastab kõik story'd
- `GET /api/stories/:id` - tagastab ühe story
- `POST /api/stories` - loob uue story
- `PUT /api/stories/:id` - uuendab story tervikuna
- `DELETE /api/stories/:id` - kustutab story
- `PATCH /api/stories/:id/status` - muudab story staatust
- `PATCH /api/stories/reorder` - salvestab backlogi uue järjekorra
- `POST /api/stories/:id/comments` - lisab story juurde kommentaari

## Testimiseks kaasa pandud story'd

Rakenduse algandmetes on neli näidisstory'd, mis katavad story loomise, staatuse muutmise, kommentaarid ja backlogi reorder'i.