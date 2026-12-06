# CBM Check v0.2

En svensk mobilprototyp med fiktivt schema. Testa individuella kryss, samlad rondering och veckokontrollen med två oberoende delpunkter. Varningsknappen går till den prioriterade punkten och kan öppna ett tidigare datum. Första besöket förbereder offline-start. Historiken sparas i IndexedDB i samma webbläsare.

## Utveckling och publicering

Statiska HTML-, CSS- och JavaScript-filer. Inga paket eller byggsteg. Publicera rotkatalogen på GitHub Pages. Service Worker kräver HTTPS eller localhost. Höj cacheversionen när appfilerna ändras. Testa logiken med `node --test`.

Tid och datum tolkas i Europe/Stockholm. Testkalendern räknar svenska helgdagar och skiljer ordinarie dagar från fredagsprofil och arbetsfria dagar. Under Testkalender kan du ange ett lokalt undantag för valt datum. Schemat har fiktiva klockslag, exempel för ronderingens underpunkter och separata förekomster för repetitiva uppgifter. Kontrollhistorik och varningsstatus beräknas separat.
