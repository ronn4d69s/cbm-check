# CBM Check v0.5

En svensk mobilprototyp med bekräftade uppgifter och varningsvillkor. Varningsknappen går till den prioriterade punkten och kan öppna ett tidigare datum. Första besöket förbereder offline-start. Historiken sparas i IndexedDB i samma webbläsare.

## Utveckling och publicering

Fylla i CBM har fyra separata pass per arbetsdag. Ett senare kryss i serien stänger tidigare gula varningar och lämnar tidigare kontrollstatus orörd. Varningarna för serien börjar tidigast vid införandet den 6 december 2026. Äldre kryss finns kvar i historiken.

Tidsblock för ordinarie dag och fredagsprofil finns i time-blocks.mjs. Uppgifter, veckodagar, flyttregler och varningstider finns i configuration.mjs. Placeringen använder angivet block eller tid för den första varningen samma dag.

Statiska HTML-, CSS- och JavaScript-filer. Inga paket eller byggsteg. Publicera rotkatalogen på GitHub Pages. Service Worker kräver HTTPS eller localhost. Höj cacheversionen när appfilerna ändras. Testa logiken med `node --test`.

Tid och datum tolkas i Europe/Stockholm. Under Testkalender kan du ange ett lokalt undantag för valt datum. Tiderna för munstycksrengöringen och ronderingens delpunkter är ännu ej inställda. Testvärden finns under test och används av automatiska tester. Kontrollhistorik och varningsstatus beräknas separat.
