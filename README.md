# GymFlow – Dein Trainingsbegleiter 💪

Personal Gym App for training plans and progression tracking.

Eine Progressive Web App (PWA) fürs Krafttraining – komplett offline-fähig,
alle Daten bleiben auf deinem Gerät (localStorage).

**Live:** https://silas2606.github.io/GymFlow/

## Funktionen

- **Workout-Tracking**: Sätze, Wiederholungen und Gewichte erfassen; Vorschläge
  vom letzten Training werden automatisch angezeigt.
- **Trainingspläne**: 5 fertige Vorlagen (Ganzkörper, Push, Pull, Leg Day, Oberkörper)
  plus eigener Plan-Baukasten – Übungen antippen und per Griff (⠿) sortieren.
- **Übungsbibliothek**: 41 Übungen nach Muskelgruppen, eigene Übungen anlegbar.
- **Pausen-Timer**: Startet automatisch nach jedem abgehakten Satz (±15s, Signalton + Vibration).
- **Fortschritt & Statistiken**: Verlauf aller Workouts, Volumen, Diagramm der
  Bestleistung je Übung.

## Auf dem Handy installieren

1. https://silas2606.github.io/GymFlow/ in Chrome öffnen.
2. Menü (⋮) → **„App installieren"** bzw. **„Zum Startbildschirm hinzufügen"**.
3. GymFlow erscheint als App-Icon, startet im Vollbild und funktioniert offline.

## Lokal entwickeln

```
python -m http.server 8741
```

Dann im Browser öffnen: http://localhost:8741

Zum Testen am Handy im Heim-WLAN: IP des PCs herausfinden (`ipconfig` → IPv4-Adresse)
und am Handy `http://<PC-IP>:8741` aufrufen. Ohne HTTPS lässt sich die App dort
zwar nutzen, aber nicht als App installieren – dafür die GitHub-Pages-Adresse verwenden.

## Änderungen veröffentlichen

```
git add -A
git commit -m "Beschreibung der Änderung"
git push
```

GitHub Pages aktualisiert die Seite danach automatisch (dauert ein bis zwei Minuten).

## Technik

Reines HTML/CSS/JavaScript ohne Abhängigkeiten oder Build-Schritt.

| Datei | Zweck |
|---|---|
| `index.html` | Alle Ansichten (Start, Workout, Pläne, Übungen, Fortschritt) |
| `js/app.js` | App-Logik, Speicherung, Timer, Diagramme |
| `js/data.js` | Übungsdatenbank & Plan-Vorlagen |
| `css/style.css` | Design (dunkles Theme, mobile-first) |
| `sw.js` | Service Worker – Offline-Cache (stale-while-revalidate) |
| `manifest.webmanifest` | PWA-Manifest (Name, Icons, Farben) |
| `.nojekyll` | Verhindert Jekyll-Verarbeitung durch GitHub Pages |
