# CBM Check v0.4

En svensk mobilprototyp med fiktivt schema. Testa individuella kryss, samlad rondering och veckokontrollen med två oberoende delpunkter. Varningsknappen går till den prioriterade punkten och kan öppna ett tidigare datum. Första besöket förbereder offline-start. Historiken sparas i IndexedDB i samma webbläsare.

## Utveckling och publicering

Fylla i CBM har fyra separata pass per arbetsdag. Ett senare kryss i serien stänger tidigare gula varningar och lämnar tidigare kontrollstatus orörd. Varningarna för serien börjar tidigast vid införandet den 6 december 2026. Äldre kryss finns kvar i historiken.

Tidsblock för ordinarie dag och fredagsprofil finns i time-blocks.mjs. Under raster leder startpositionen till nästa block. Kvällsblocket har ingen fast sluttid. Uppgifternas placering är preliminär och bygger på fiktiva uppgifts- eller varningstider. UFO Släp och Olja i oljekopparna ligger i block 4 och UFO Plan 1 & 2 i block 6. Placeringen styr inte varningsreglerna.

Statiska HTML-, CSS- och JavaScript-filer. Inga paket eller byggsteg. Publicera rotkatalogen på GitHub Pages. Service Worker kräver HTTPS eller localhost. Höj cacheversionen när appfilerna ändras. Testa logiken med `node --test`.

Tid och datum tolkas i Europe/Stockholm. Testkalendern räknar svenska helgdagar och skiljer ordinarie dagar från fredagsprofil och arbetsfria dagar. Under Testkalender kan du ange ett lokalt undantag för valt datum. Schemat har fiktiva klockslag, exempel för ronderingens underpunkter och separata förekomster för repetitiva uppgifter. Kontrollhistorik och varningsstatus beräknas separat.
