# CBM Check v0.6.4 – prototyp

En svensk mobilprototyp med bekräftade uppgifter och varningsvillkor. Varningsknappen går till den prioriterade punkten och kan öppna ett tidigare datum. Första besöket förbereder offline-start. Historiken sparas i IndexedDB i samma webbläsare.

## Utveckling och publicering

Fylla i CBM har fyra separata pass per arbetsdag. Ett senare kryss i serien stänger tidigare gula varningar och lämnar tidigare kontrollstatus orörd. Varningarna för serien börjar tidigast vid införandet den 6 december 2026. Äldre kryss finns kvar i historiken.

Tidsblock för ordinarie dag och fredagsprofil finns i time-blocks.mjs. Uppgifter, veckodagar, flyttregler och varningstider finns i configuration.mjs. Placeringen använder angivet block eller tid för den första varningen samma dag.

Statiska HTML-, CSS- och JavaScript-filer. Inga paket eller byggsteg. Publicera rotkatalogen på GitHub Pages. Service Worker kräver HTTPS eller localhost. Höj cacheversionen när appfilerna ändras. Testa logiken med `node --test`.

Tid och datum tolkas i Europe/Stockholm. Under Testkalender kan du ange ett lokalt undantag för valt datum. Munstycksrengöringens ordinarie schema (16 tillfällen) och fredagsprofil (11 tillfällen) är bekräftade. Versionen använder separata tidsbaserade ID:n, gul varning efter tio minuter och stängning vid detta eller nästa motsvarande kryss utan att tidigare historik ändras. Rengöringens ikraftträdandedatum i configuration.mjs är 2026-12-10 (Europe/Stockholm); äldre datum får inte nya rengöringsvarningar. Ronderingens delpunkter är ännu ej inställda. Testvärden finns under test och används av automatiska tester. Kontrollhistorik och varningsstatus beräknas separat.

Historik – D11 candidate v0.6.1 (unpublished): the initial cleaning activation is stored once per origin/browser profile in the existing IndexedDB store, outside its date index. No schema upgrade. Warnings are excluded for cleaning slots strictly before the first activation minute, and the configured global cleaning date still applies. Earlier rows from the configured schedule remain visible with a no-warning note; no completion is fabricated. A missing marker with existing confirmed cleaning events or invalid marker stops initialization rather than resetting the warning history. Device clock changes do not rewrite the marker. Full site-data loss cannot be detected locally; shared activation policy and real browser persistence remain unverified.

Version 0.6.4: ny lokal databas aktiveras efter första lyckade visningen. En äldre databas utan tillförlitliga startuppgifter pausar endast rengöringen tills användaren bekräftar starttiden. Motstridiga eller ofullständiga uppgifter får inte presenteras som en säker ursprunglig starttid. Befintliga kontrollhändelser bevaras. En fullständig förlust av lokal lagring eller en felaktig klocka vid första offlineaktivering kan inte upptäckas säkert lokalt. Prototypen är avsedd för provning med fiktiva uppgifter; användning i verksamheten kräver företagets godkännande.
